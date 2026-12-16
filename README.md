# CrazyMovie2

Static movie-show page with a Vercel serverless endpoint for emailing show details through Resend.

## Email setup

1. Create a Resend account and verify a sender domain/address.
2. Deploy this folder to Vercel. The `api/send-ticket.js` endpoint is not served by a static-only server such as Python's `http.server`.
3. In the Vercel project settings, add these environment variables:
   - `RESEND_API_KEY`: the Resend API key (keep it server-side; never put it in `index.html`).
   - `TICKETS_FROM_EMAIL`: a sender address authorized by Resend, such as `CrazyMovie2 <tickets@your-verified-domain.example>`.
4. Redeploy after adding or changing environment variables.

The email sends the screening details to the customer. It does not create or confirm a reservation, and this site does not store bookings. KPS Gardens must confirm availability separately. Add platform-level rate limiting or bot protection before promoting the public endpoint; the endpoint's in-memory limit is only best-effort on serverless hosting.
