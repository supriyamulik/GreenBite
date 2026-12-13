import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';

// Ensure deterministic unconfigured SMTP state even if .env exists locally
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
process.env.FIREBASE_DATABASE_URL = '';

const { app } = await import('../server.js');
const { buildExpiryEmailHtml } = await import('../emailTemplates.js');
const {
  getExpiringItems,
  isTimeMatch,
  processUserExpiryNotifications,
} = await import('../expiryScheduler.js');

function requestJson(server, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            }
          : {},
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('Express API endpoints respond accurately', async () => {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const health = await requestJson(server, 'GET', '/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');
    assert.equal(health.body.smtpConfigured, false);

    const approval = await requestJson(server, 'POST', '/api/send-approval-email', {
      email: 'ngo@example.com',
      ngoName: 'Helping Hands',
    });
    assert.equal(approval.status, 503);
    assert.equal(approval.body.success, false);

    const expiry = await requestJson(server, 'POST', '/api/send-expiry-notification', {
      to: 'user@example.com',
      items: [{ name: 'Milk', expiryDate: '2026-12-20', daysLeft: 2 }],
    });
    assert.equal(expiry.status, 503);
    assert.equal(expiry.body.success, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Expiry email template escapes HTML characters', () => {
  const html = buildExpiryEmailHtml([
    { name: '<script>alert(1)</script>', expiryDate: '2026-12-20', daysLeft: 3 },
  ]);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>'));
});

test('Expiry scheduler respects user preferences and prevents duplicates', async () => {
  const now = new Date(2026, 11, 13, 9, 0, 0);
  const todayKey = '2026-12-13';
  const sentEmails = [];
  const marked = [];
  const sentCache = new Set();

  assert.equal(isTimeMatch({ hour: '09', minute: '00', period: 'AM' }, now), true);
  assert.equal(isTimeMatch({ hour: '08', minute: '30', period: 'PM' }, now), false);

  const expiring = getExpiringItems(
    {
      a: { name: 'Milk', expiryDate: '2026-12-15', alertEnabled: true },
      b: { name: 'Pasta', expiryDate: '2027-01-20', alertEnabled: true },
      c: { name: 'Yogurt', expiryDate: '2026-12-14', alertEnabled: false },
    },
    now
  );
  assert.equal(expiring.length, 1);
  assert.equal(expiring[0].name, 'Milk');

  const usersData = {
    u1: {
      email: 'u1@example.com',
      preferences: {
        notifications: true,
        notificationTime: { hour: '09', minute: '00', period: 'AM' },
      },
      foodItems: { i1: { name: 'Milk', expiryDate: '2026-12-15', alertEnabled: true } },
    },
    u2: {
      email: 'u2@example.com',
      preferences: {
        notifications: false,
        notificationTime: { hour: '09', minute: '00', period: 'AM' },
      },
      foodItems: { i2: { name: 'Eggs', expiryDate: '2026-12-15', alertEnabled: true } },
    },
    u3: {
      email: 'u3@example.com',
      preferences: {
        notifications: true,
        notificationTime: { hour: '09', minute: '00', period: 'AM' },
        lastExpiryEmailDate: todayKey,
      },
      foodItems: { i3: { name: 'Bread', expiryDate: '2026-12-15', alertEnabled: true } },
    },
  };

  const firstRun = await processUserExpiryNotifications({
    usersData,
    todayKey,
    now,
    sentCache,
    sendEmail: async (payload) => sentEmails.push(payload),
    markSent: async (uid, key) => marked.push({ uid, key }),
  });

  assert.equal(firstRun.sent, 1);
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, 'u1@example.com');
  assert.deepEqual(marked, [{ uid: 'u1', key: todayKey }]);

  // Second run on the same day must not send a duplicate to u1
  const secondRun = await processUserExpiryNotifications({
    usersData,
    todayKey,
    now,
    sentCache,
    sendEmail: async (payload) => sentEmails.push(payload),
    markSent: async (uid, key) => marked.push({ uid, key }),
  });
  assert.equal(secondRun.sent, 0);
  assert.equal(sentEmails.length, 1);
});
