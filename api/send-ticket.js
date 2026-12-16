const recentEmailRequests = [];
const rateLimitWindowMs = 15 * 60 * 1000;
const maxRequestsPerWindow = 20;

module.exports = async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method not allowed." });
  }

  const { RESEND_API_KEY, TICKETS_FROM_EMAIL } = process.env;
  if (!RESEND_API_KEY || !TICKETS_FROM_EMAIL) {
    return response.status(503).json({ error: "Email delivery is not configured yet." });
  }

  const body = request.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return response.status(400).json({ error: "Please submit valid booking details." });
  }

  if (typeof body.website === "string" && body.website.trim()) {
    return response.status(202).json({ ok: true });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (name.length < 2 || name.length > 80 || !validEmail || email.length > 254) {
    return response.status(400).json({ error: "Enter a valid name and email address." });
  }

  const now = Date.now();
  while (recentEmailRequests.length && recentEmailRequests[0] <= now - rateLimitWindowMs) {
    recentEmailRequests.shift();
  }
  if (recentEmailRequests.length >= maxRequestsPerWindow) {
    return response.status(429).json({ error: "Too many requests. Please try again in a few minutes." });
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
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: TICKETS_FROM_EMAIL,
        to: [email],
        subject: "CrazyMovie 2 — show details",
        text,
        html
      })
    });

    if (!providerResponse.ok) {
      console.error("Resend email request failed with status", providerResponse.status);
      return response.status(502).json({ error: "The email service couldn’t send your message. Please try again later." });
    }

    return response.status(200).json({ ok: true });
  } catch (error) {
    console.error("Resend email request failed", error.message);
    return response.status(502).json({ error: "The email service is temporarily unavailable. Please try again later." });
  }
};
