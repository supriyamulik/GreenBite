import { pathToFileURL } from 'url';
import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

import { buildExpiryEmailHtml, escapeHtml } from './emailTemplates.js';
import { startExpiryScheduler } from './expiryScheduler.js';

dotenv.config();

const app = express();

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : ['http://localhost:5173', 'http://localhost:3000'];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json());

const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
const smtpPort = Number(process.env.SMTP_PORT) || 587;
const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;
const smtpUser = process.env.SMTP_USER?.trim();
const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '');
const isSmtpConfigured = Boolean(smtpUser && smtpPass);

let smtpVerified = false;
let smtpLastError = null;
let cronStatus = { enabled: false, reason: 'Not started' };

const transporter = isSmtpConfigured
  ? nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    })
  : null;

function formatSmtpError(error, fallback) {
  const msg = error?.message || fallback;
  if (msg.includes('534') || msg.includes('535') || msg.includes('Invalid login')) {
    return 'SMTP authentication failed. Update SMTP_USER and SMTP_PASS in backend/api/.env with a valid Gmail App Password, then restart backend/api.';
  }
  return fallback;
}

export async function sendExpiryEmail({ to, items }) {
  if (!transporter) {
    throw new Error('Email service is not configured on the server.');
  }

  const mailOptions = {
    from: {
      name: 'GreenBite Notification',
      address: smtpUser,
    },
    to: to.trim(),
    subject: 'Food Items Expiring Soon - GreenBite Alert',
    html: buildExpiryEmailHtml(items),
  };

  return transporter.sendMail(mailOptions);
}

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    smtpConfigured: isSmtpConfigured,
    smtpVerified,
    smtpError: smtpLastError,
    cronEnabled: cronStatus.enabled,
    cronReason: cronStatus.reason || null,
  });
});

app.post('/api/send-approval-email', async (req, res) => {
  if (!transporter) {
    return res.status(503).json({
      success: false,
      error: 'Email service is not configured on the server.',
    });
  }

  try {
    const { email, ngoName } = req.body ?? {};

    if (!email || typeof email !== 'string' || !ngoName || typeof ngoName !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid required fields: email and ngoName',
      });
    }

    const safeNgoName = escapeHtml(ngoName.trim());

    const mailOptions = {
      from: {
        name: 'GreenBite Admin',
        address: smtpUser,
      },
      to: email.trim(),
      subject: 'NGO Account Approved - GreenBite',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #2c5282;">NGO Account Approved</h2>
          <p>Dear ${safeNgoName},</p>
          <p>Congratulations! Your NGO account has been approved on GreenBite.</p>
          <p>You can now log in to your account and start managing donations.</p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    return res.status(200).json({
      success: true,
      messageId: info.messageId,
    });
  } catch (error) {
    console.error('Approval email sending failed:', error.message);
    return res.status(500).json({
      success: false,
      error: formatSmtpError(error, 'Failed to send approval email'),
    });
  }
});

app.post('/api/send-expiry-notification', async (req, res) => {
  if (!transporter) {
    return res.status(503).json({
      success: false,
      error: 'Email service is not configured on the server.',
    });
  }

  try {
    const { to, items } = req.body ?? {};

    if (!to || typeof to !== 'string' || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid required fields: to and non-empty items array',
      });
    }

    const info = await sendExpiryEmail({ to, items });
    return res.status(200).json({
      success: true,
      messageId: info.messageId,
    });
  } catch (error) {
    console.error('Expiry notification email sending failed:', error.message);
    return res.status(500).json({
      success: false,
      error: formatSmtpError(error, 'Failed to send expiry notification email'),
    });
  }
});

const isMainModule =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  if (transporter) {
    transporter.verify((error) => {
      if (error) {
        smtpVerified = false;
        smtpLastError = error.message;
        console.error('SMTP Connection Error:', error.message);
      } else {
        smtpVerified = true;
        smtpLastError = null;
        console.log('Email service ready');
      }
    });
  } else {
    console.warn('SMTP_USER or SMTP_PASS not configured; email endpoints will return 503.');
  }

  cronStatus = startExpiryScheduler({ isSmtpConfigured, sendExpiryEmail });

  const PORT = Number(process.env.PORT) || 5001;
  app.listen(PORT, () => {
    console.log(`GreenBite Email API running on port ${PORT}`);
  });
}

export { app };
