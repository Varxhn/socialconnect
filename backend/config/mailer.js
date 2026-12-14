const nodemailer = require('nodemailer');

let cachedEtherealAccount = null;

function isSmtpConfigured() {
  if (process.env.NODE_ENV === 'test' && process.env.TEST_SMTP !== 'true') {
    return false;
  }
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.SMTP_PASS.trim()
  );
}

async function createTransporter() {
  if (process.env.NODE_ENV === 'test' && process.env.TEST_SMTP !== 'true') {
    return { mode: 'test', transporter: null, from: 'noreply@socialconnect.dev' };
  }

  if (isSmtpConfigured()) {
    const port = Number(process.env.SMTP_PORT) || 587;
    const secure =
      process.env.SMTP_SECURE === 'true' || port === 465;
    const pass = process.env.SMTP_PASS.replace(/\s+/g, '');

    return {
      mode: 'smtp',
      transporter: nodemailer.createTransport({
        host: process.env.SMTP_HOST.trim(),
        port,
        secure,
        auth: {
          user: process.env.SMTP_USER.trim(),
          pass,
        },
      }),
      from: process.env.EMAIL_FROM || `SocialConnect <${process.env.SMTP_USER.trim()}>`,
    };
  }

  if (!cachedEtherealAccount) {
    cachedEtherealAccount = await nodemailer.createTestAccount();
  }

  return {
    mode: 'ethereal',
    transporter: nodemailer.createTransport({
      host: cachedEtherealAccount.smtp.host,
      port: cachedEtherealAccount.smtp.port,
      secure: cachedEtherealAccount.smtp.secure,
      auth: {
        user: cachedEtherealAccount.user,
        pass: cachedEtherealAccount.pass,
      },
    }),
    from: process.env.EMAIL_FROM || `SocialConnect <${cachedEtherealAccount.user}>`,
  };
}

async function sendPasswordResetEmail({ to, fullName, resetToken, resetUrl }) {
  const subject = 'SocialConnect — Your Password Reset Code';
  const text = [
    `Hi ${fullName || 'there'},`,
    '',
    'We received a request to reset your SocialConnect password.',
    `Your 6-digit password reset code (expires in 15 minutes): ${resetToken}`,
    '',
    `Or click this link to reset your password directly: ${resetUrl}`,
    '',
    'If you did not request this, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px;">
      <h2 style="margin: 0 0 12px; color: #ffffff;">Reset your SocialConnect password</h2>
      <p style="margin: 0 0 16px; color: #cbd5e1; line-height: 1.5;">
        Hi ${fullName || 'there'}, enter the 6-digit verification code below to reset your password. This code expires in <strong>15 minutes</strong>.
      </p>
      <div style="padding: 16px 18px; background: #1e293b; border: 1px solid #334155; border-radius: 12px; font-family: monospace; font-size: 28px; font-weight: 800; letter-spacing: 6px; text-align: center; color: #a78bfa; margin-bottom: 18px;">
        ${resetToken}
      </div>
      <a href="${resetUrl}" style="display: inline-block; padding: 12px 22px; background: linear-gradient(135deg, #7c5cff 0%, #ec4899 100%); color: #ffffff; text-decoration: none; font-weight: 700; border-radius: 10px;">
        Reset Password
      </a>
      <p style="margin: 20px 0 0; font-size: 12px; color: #94a3b8;">
        If you didn't request a password reset, you can safely ignore this email.
      </p>
    </div>
  `;

  try {
    const { mode, transporter, from } = await createTransporter();
    if (!transporter) {
      return { delivered: false, mode };
    }

    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
    });

    const previewUrl = mode === 'ethereal' ? nodemailer.getTestMessageUrl(info) : null;
    return {
      delivered: true,
      mode,
      messageId: info.messageId,
      previewUrl,
    };
  } catch (err) {
    if (isSmtpConfigured()) {
      if (err.code === 'EAUTH' || err.responseCode === 535) {
        err.friendlyMessage = `SMTP authentication failed for ${process.env.SMTP_USER}. Verify SMTP_PASS is a Google App Password created for that exact account.`;
      }
      throw err;
    }
    console.warn('Ethereal email preview unavailable:', err.message);
    return { delivered: false, mode: 'dev-fallback' };
  }
}

module.exports = {
  isSmtpConfigured,
  sendPasswordResetEmail,
};
