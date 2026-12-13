import fs from 'fs';
import admin from 'firebase-admin';
import cron from 'node-cron';

/**
 * Formats a Date into local YYYY-MM-DD for duplicate-send tracking.
 */
export function formatDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a notificationTime object ({ hour, minute, period }) into 24-hour { hour24, minute }.
 */
export function parseNotificationTime(notificationTime) {
  const rawHour = parseInt(notificationTime?.hour ?? '09', 10);
  const minute = parseInt(notificationTime?.minute ?? '00', 10);
  const period = String(notificationTime?.period || 'AM').toUpperCase();

  let hour24 = Number.isFinite(rawHour) ? rawHour : 9;
  if (period === 'PM' && hour24 !== 12) hour24 += 12;
  if (period === 'AM' && hour24 === 12) hour24 = 0;

  return {
    hour24,
    minute: Number.isFinite(minute) ? minute : 0,
  };
}

/**
 * Returns true if the current time matches the user's configured notification time (hour & minute).
 */
export function isTimeMatch(notificationTime, now = new Date()) {
  const { hour24, minute } = parseNotificationTime(notificationTime);
  return now.getHours() === hour24 && now.getMinutes() === minute;
}

/**
 * Computes whole calendar days remaining until expiryDate.
 */
export function getDaysUntilExpiry(expiryDate, referenceDate = new Date()) {
  if (!expiryDate) return null;
  let parsed = null;

  if (expiryDate instanceof Date) {
    parsed = expiryDate;
  } else {
    const str = String(expiryDate).trim();
    const ymd = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (ymd) {
      parsed = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
    } else {
      const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (dmy) {
        parsed = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      }
    }
  }

  if (!parsed || Number.isNaN(parsed.getTime())) return null;

  const startToday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const startTarget = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  return Math.round((startTarget - startToday) / 86400000);
}

/**
 * Filters a user's foodItems map for alert-enabled items expiring within 0..7 days.
 */
export function getExpiringItems(foodItemsMap, referenceDate = new Date()) {
  if (!foodItemsMap || typeof foodItemsMap !== 'object') return [];

  const expiring = [];
  for (const item of Object.values(foodItemsMap)) {
    if (!item || item.alertEnabled === false) continue;
    const daysLeft = getDaysUntilExpiry(item.expiryDate, referenceDate);
    if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) {
      expiring.push({
        name: item.name || 'Unnamed item',
        expiryDate: String(item.expiryDate || ''),
        daysLeft,
      });
    }
  }
  return expiring;
}

/**
 * Checks all users and sends expiry notifications to eligible users without duplicates.
 */
export async function processUserExpiryNotifications({
  usersData,
  todayKey = formatDateKey(),
  now = new Date(),
  sendEmail,
  markSent,
  sentCache = new Set(),
}) {
  if (!usersData || typeof usersData !== 'object') {
    return { checked: 0, sent: 0, skipped: 0 };
  }

  let checked = 0;
  let sent = 0;
  let skipped = 0;

  for (const [uid, userRecord] of Object.entries(usersData)) {
    checked += 1;
    const prefs = userRecord?.preferences || {};
    const email = userRecord?.email;

    if (!email || prefs.notifications !== true) {
      skipped += 1;
      continue;
    }

    if (!isTimeMatch(prefs.notificationTime, now)) {
      skipped += 1;
      continue;
    }

    const cacheKey = `${uid}:${todayKey}`;
    if (prefs.lastExpiryEmailDate === todayKey || sentCache.has(cacheKey)) {
      skipped += 1;
      continue;
    }

    const expiringItems = getExpiringItems(userRecord?.foodItems, now);
    if (expiringItems.length === 0) {
      skipped += 1;
      continue;
    }

    await sendEmail({ to: email, items: expiringItems });
    sentCache.add(cacheKey);
    if (markSent) {
      await markSent(uid, todayKey);
    }
    sent += 1;
  }

  return { checked, sent, skipped };
}

/**
 * Initializes Firebase Admin SDK from environment variables if configured.
 */
export function initFirebaseAdmin() {
  const databaseURL = process.env.FIREBASE_DATABASE_URL?.trim();
  if (!databaseURL) {
    return null;
  }

  let credentialObject = null;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
    credentialObject = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  } else if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim()) {
    const filePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH.trim();
    if (fs.existsSync(filePath)) {
      credentialObject = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } else if (
    process.env.FIREBASE_PROJECT_ID?.trim() &&
    process.env.FIREBASE_CLIENT_EMAIL?.trim() &&
    process.env.FIREBASE_PRIVATE_KEY?.trim()
  ) {
    credentialObject = {
      projectId: process.env.FIREBASE_PROJECT_ID.trim(),
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL.trim(),
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  }

  if (!credentialObject) {
    return null;
  }

  if (admin.apps.length === 0) {
    admin.initializeApp({
      credential: admin.credential.cert(credentialObject),
      databaseURL,
    });
  }

  return admin.database();
}

/**
 * Starts the node-cron scheduler that checks user expiry preferences every minute.
 */
export function startExpiryScheduler({ isSmtpConfigured, sendExpiryEmail }) {
  if (!isSmtpConfigured) {
    console.warn('Expiry cron disabled: SMTP credentials not configured.');
    return { enabled: false, reason: 'SMTP not configured' };
  }

  let db = null;
  try {
    db = initFirebaseAdmin();
  } catch (error) {
    console.error('Failed to initialize Firebase Admin:', error.message);
    return { enabled: false, reason: error.message };
  }

  if (!db) {
    console.warn(
      'Expiry cron paused: Firebase Admin credentials (FIREBASE_DATABASE_URL + service account) not configured.'
    );
    return { enabled: false, reason: 'Firebase Admin not configured' };
  }

  const sentCache = new Set();

  const task = cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const todayKey = formatDateKey(now);
      const snapshot = await db.ref('users').once('value');
      const usersData = snapshot.val();

      await processUserExpiryNotifications({
        usersData,
        todayKey,
        now,
        sentCache,
        sendEmail: sendExpiryEmail,
        markSent: async (uid, dateKey) => {
          await db.ref(`users/${uid}/preferences`).update({ lastExpiryEmailDate: dateKey });
        },
      });
    } catch (error) {
      console.error('Expiry cron job error:', error.message);
    }
  });

  console.log('Server-side expiry notification cron job started (every minute).');
  return { enabled: true, task, stop: () => task.stop() };
}
