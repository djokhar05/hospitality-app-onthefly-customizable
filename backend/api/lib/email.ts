/**
 * Email helper — sends emails via Resend.
 * Templates are stored in the settings collection and can be edited by admin.
 */
import { getDb } from './db';

const WEBSITE_URL = process.env.WEBSITE_URL || 'http://localhost:5173';

/** Branded HTML email wrapper */
export function emailLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f4f1eb;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1eb;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

        <!-- Header -->
        <tr>
          <td style="background:#1a1208;border-radius:12px 12px 0 0;padding:28px 40px;text-align:center;">
            <p style="margin:0;font-size:22px;font-weight:700;color:#c9a86a;letter-spacing:2px;text-transform:uppercase;">{{COMPANY_NAME}}</p>
            <p style="margin:4px 0 0;font-size:12px;color:#a08050;letter-spacing:1px;">{{COMPANY_TAGLINE}}</p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="background:#ffffff;padding:36px 40px;">
            ${bodyHtml}
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#1a1208;border-radius:0 0 12px 12px;padding:20px 40px;text-align:center;">
            <p style="margin:0 0 8px;font-size:12px;color:#a08050;">{{COMPANY_ADDRESS}}</p>
            <p style="margin:0;font-size:12px;color:#6b5030;">
              <a href="${WEBSITE_URL}" style="color:#c9a86a;text-decoration:none;">${WEBSITE_URL.replace('https://', '')}</a>
              &nbsp;·&nbsp;
              <a href="${WEBSITE_URL}/my-tracking.html" style="color:#c9a86a;text-decoration:none;">Track Your Booking</a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** Reusable info row for booking details tables */
export function detailRow(label: string, value: string): string {
  return `<tr>
    <td style="padding:10px 14px;font-size:14px;color:#6b6375;font-weight:600;width:40%;border-bottom:1px solid #f0ece4;">${label}</td>
    <td style="padding:10px 14px;font-size:14px;color:#1a1208;border-bottom:1px solid #f0ece4;">${value}</td>
  </tr>`;
}

const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const EMAIL_FROM = process.env.EMAIL_FROM || 'Your Company <noreply@yourdomain.com>';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@yourcompany.com';

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

export async function sendEmail({ to, subject, html, replyTo }: SendEmailParams): Promise<void> {
  const isLocalDev = process.env.NODE_ENV !== 'production' || process.env.ALLOW_ANY_OTP === 'true';

  if (!RESEND_API_KEY || isLocalDev) {
    console.warn(isLocalDev ? 'Development mode: skipping real email send' : 'RESEND_API_KEY not set — email not sent');
    return;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [to],
      subject,
      html,
      reply_to: replyTo,
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    console.error('Failed to send email:', error);
    throw new Error(`Email send failed: ${error}`);
  }
}

/**
 * Get an email template from settings and render it with variables.
 */
export async function renderTemplate(templateKey: string, variables: Record<string, string>): Promise<{ subject: string; html: string } | null> {
  const db = await getDb();
  const template = await db.collection('settings').findOne({ key: `email_template_${templateKey}` });

  if (!template) return null;

  let subject = template.value?.subject || '';
  let html = template.value?.html || '';

  // Replace variables like {{guestName}} with actual values
  for (const [key, value] of Object.entries(variables)) {
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
    subject = subject.replace(regex, value);
    html = html.replace(regex, value);
  }

  return { subject, html };
}

/**
 * Send a templated email — falls back to default content if template not found.
 */
export async function sendTemplatedEmail(
  to: string,
  templateKey: string,
  variables: Record<string, string>,
  defaultSubject: string,
  defaultHtml: string,
  replyTo?: string,
): Promise<void> {
  const template = await renderTemplate(templateKey, variables);

  const subject = template?.subject || defaultSubject;
  const bodyHtml = template?.html || defaultHtml;

  await sendEmail({
    to,
    subject,
    html: emailLayout(subject, bodyHtml),
    replyTo,
  });
}

/**
 * Send an operational notification to the admin email (info@).
 * Used to alert staff about guest actions that need attention.
 */
export async function notifyInfo(subject: string, bodyHtml: string): Promise<void> {
  await sendEmail({
    to: ADMIN_EMAIL,
    subject: `[App] ${subject}`,
    html: emailLayout(subject, bodyHtml),
  }).catch((err) => console.error('Failed to notify admin:', err));
}