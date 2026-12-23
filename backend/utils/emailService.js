// ── EMAIL SERVICE (Brevo) ────────────────────────────────────────────────────

const getConfig = () => ({
  siteUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  apiKey: process.env.BREVO_API_KEY || '',
  fromName: process.env.EMAIL_FROM_NAME || 'SummitSphere',
  fromEmail: process.env.EMAIL_FROM_ADDRESS || process.env.EMAIL_USER || '',
});

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sendEmail = async ({ to, subject, html }) => {
  const { apiKey, fromName, fromEmail } = getConfig();
  if (!apiKey || !fromEmail) {
    return null;
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || JSON.stringify(data));
  return data;
};

const emailLayout = (body) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background:#f2ede4;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f2ede4;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr>
          <td style="background:#1a3a2a;padding:28px 36px;border-radius:16px 16px 0 0;">
            <table width="100%" cellpadding="0" cellspacing="0"><tr>
              <td><span style="font-family:Georgia,serif;font-style:italic;font-weight:900;font-size:22px;color:#fff;letter-spacing:-0.03em;">Summit<span style="color:#52b788;">Sphere</span></span></td>
              <td align="right"><span style="font-size:10px;font-weight:700;letter-spacing:0.2em;text-transform:uppercase;color:rgba(255,255,255,0.4);">HIMALAYAN TRAILS</span></td>
            </tr></table>
          </td>
        </tr>
        <tr><td style="background:#ffffff;padding:36px;border-radius:0 0 16px 16px;">${body}</td></tr>
        <tr>
          <td style="padding:20px 0;text-align:center;">
            <p style="font-size:11px;color:#b5a48e;margin:0;">
              SummitSphere · India's Trekking Community<br/>
              <span style="color:#d0c9be;">You're receiving this because you're a member of SummitSphere.</span>
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const sendWelcomeEmail = async (userEmail, userName) => {
  const { siteUrl } = getConfig();
  const safeName = escapeHtml(userName);
  try {
    await sendEmail({
      to: userEmail,
      subject: 'Welcome to SummitSphere',
      html: emailLayout(`
        <h2 style="font-family:Georgia,serif;font-style:italic;font-weight:900;font-size:26px;color:#1a1208;margin:0 0 8px;">Welcome, ${safeName}!</h2>
        <p style="font-size:14px;color:#8c7b65;margin:0 0 24px;">Your account is ready. Start exploring India's finest treks.</p>
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
          ${['Explore 72 mapped treks across India', 'Plan trips with expense splits and packing checklists', 'Save trail guides offline or export PDFs', 'Write reviews and share trail photos'].map((f) => `
          <tr><td style="padding:8px 0;border-bottom:1px solid #ede8df;">
            <span style="font-size:16px;margin-right:10px;">✓</span>
            <span style="font-size:14px;color:#4a3f2f;font-weight:600;">${f}</span>
          </td></tr>`).join('')}
        </table>
        <a href="${escapeHtml(siteUrl)}" style="display:inline-block;padding:13px 28px;background:#2d6a4f;color:white;border-radius:10px;font-weight:700;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;text-decoration:none;">Explore Treks →</a>
      `),
    });
  } catch (err) {
    console.error('Welcome email failed:', err.message);
  }
};

const sendTrekCreatedEmail = async (recipientEmail, trekName) => {
  const { siteUrl } = getConfig();
  const safeTrek = escapeHtml(trekName);
  try {
    await sendEmail({
      to: recipientEmail,
      subject: `New Trek Submitted — ${trekName}`,
      html: emailLayout(`
        <h2 style="font-family:Georgia,serif;font-style:italic;font-weight:900;font-size:24px;color:#1a1208;margin:0 0 8px;">New Trek Submitted</h2>
        <p style="font-size:14px;color:#8c7b65;margin:0 0 20px;"><strong style="color:#1a1208;">${safeTrek}</strong> has been submitted and is waiting in the admin moderation queue.</p>
        <a href="${escapeHtml(siteUrl)}/admin" style="display:inline-block;padding:12px 24px;background:#2d6a4f;color:white;border-radius:10px;font-weight:700;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;text-decoration:none;">Review in Dashboard →</a>
      `),
    });
  } catch (err) {
    console.error('Trek created email failed:', err.message);
  }
};

const sendResetEmail = async (userEmail, userName, resetUrl) => {
  const safeName = escapeHtml(userName);
  try {
    await sendEmail({
      to: userEmail,
      subject: 'Reset Your SummitSphere Password',
      html: emailLayout(`
        <h2 style="font-family:Georgia,serif;font-style:italic;font-weight:900;font-size:24px;color:#1a1208;margin:0 0 8px;">Password Reset</h2>
        <p style="font-size:14px;color:#8c7b65;margin:0 0 24px;">Hi ${safeName}, click below to reset your password. This link expires in 60 minutes.</p>
        <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:13px 28px;background:#c0392b;color:white;border-radius:10px;font-weight:700;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;text-decoration:none;margin-bottom:20px;">Reset Password →</a>
        <p style="font-size:12px;color:#b5a48e;margin:16px 0 0;">If you didn't request this, ignore this email.</p>
      `),
    });
  } catch (err) {
    console.error('Reset email failed:', err.message);
  }
};

module.exports = { sendWelcomeEmail, sendTrekCreatedEmail, sendResetEmail };
