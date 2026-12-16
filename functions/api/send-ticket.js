const recentEmailRequests = [];
const rateLimitWindowMs = 15 * 60 * 1000;
const maxRequestsPerWindow = 20;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  if (!env.RESEND_API_KEY || !env.TICKETS_FROM_EMAIL) {
    return jsonResponse({ error: "Email delivery is not configured yet." }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Please submit valid booking details." }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ error: "Please submit valid booking details." }, 400);
  }

  if (typeof body.website === "string" && body.website.trim()) {
    return jsonResponse({ ok: true }, 202);
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (name.length < 2 || name.length > 80 || !validEmail || email.length > 254) {
    return jsonResponse({ error: "Enter a valid name and email address." }, 400);
  }

  const now = Date.now();
  while (recentEmailRequests.length && recentEmailRequests[0] <= now - rateLimitWindowMs) {
    recentEmailRequests.shift();
  }
  if (recentEmailRequests.length >= maxRequestsPerWindow) {
    return jsonResponse({ error: "Too many requests. Please try again in a few minutes." }, 429);
  }
  recentEmailRequests.push(now);

  const safeName = name.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

  const text = [
    `Hello ${name},`,
    "",
    "Here are the show details you requested:",
    "Movie: CrazyMovie 2",
    "Date: December 17, 2026",
    "Time: 7:30 PM",
    "Location: KPS Gardens",
    "Payment: LKR 20 at the location",
    "",
    "This email is not a confirmed reservation. Please confirm availability with KPS Gardens."
  ].join("\n");
  const html = `<p>Hello ${safeName},</p>
    <p>Here are the show details you requested:</p>
    <ul>
      <li><strong>Movie:</strong> CrazyMovie 2</li>
      <li><strong>Date:</strong> December 17, 2026</li>
      <li><strong>Time:</strong> 7:30 PM</li>
      <li><strong>Location:</strong> KPS Gardens</li>
      <li><strong>Payment:</strong> LKR 20 at the location</li>
    </ul>
    <p>This email is not a confirmed reservation. Please confirm availability with KPS Gardens.</p>`;

  try {
    const providerResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: env.TICKETS_FROM_EMAIL,
        to: [email],
        subject: "CrazyMovie 2 — show details",
        text,
        html
      })
    });

    if (!providerResponse.ok) {
      console.error("Resend email request failed with status", providerResponse.status);
      return jsonResponse({ error: "The email service couldn’t send your message. Please try again later." }, 502);
    }

    return jsonResponse({ ok: true });
  } catch (error) {
    console.error("Resend email request failed", error.message);
    return jsonResponse({ error: "The email service is temporarily unavailable. Please try again later." }, 502);
  }
}
