/**
 * CMRG HR Attendance — Local backend server.
 *
 * Responsibilities:
 *  - Serve the built frontend (production: `npm run build && npm start`).
 *  - Send real attendance report emails via SMTP (POST /api/send-report).
 *  - Receive offline-first data syncs from the browser (POST /api/sync).
 *  - Persist HR email + auto-report settings (GET/POST /api/settings).
 *  - Automatically dispatch the daily summary to the Head of HR at 09:00.
 *
 * Configure SMTP via environment variables (see .env.example):
 *   SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM
 * 
 * PUBLIC_URL is the public HTTPS origin of this app (e.g. https://cmrg-attendance.onrender.com).
 * When set, the QR code and share links use this URL instead of window.location.origin.
 */

import express from 'express';
import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables from a local .env file when present.
try {
  await import('dotenv/config');
} catch {
  /* dotenv is optional in some environments */
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');

const app = express();
app.use(express.json({ limit: '15mb' }));

const dist = path.join(ROOT, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  // SPA fallback so deep links still load the app.
  app.get(/^\/(?!api).*/, (_req, res) => {
    let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
    if (PUBLIC_URL) {
      html = html.replace(
        '<head>',
        `<head><script>window.__PUBLIC_URL__="${PUBLIC_URL}";</script>`
      );
    }
    res.send(html);
  });
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

// --- Backups: protect attendance history from corruption / accidental loss ---
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

function backupStore() {
  try {
    if (!fs.existsSync(STORE_FILE)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    // Rolling "previous version" copy.
    fs.copyFileSync(STORE_FILE, STORE_FILE + '.bak');
    // One point-in-time snapshot per day (cheap insurance).
    const stamp = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const snap = path.join(BACKUP_DIR, `store-${stamp}.json`);
    if (!fs.existsSync(snap)) fs.copyFileSync(STORE_FILE, snap);
    // Prune snapshots older than 30 days.
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    for (const f of fs.readdirSync(BACKUP_DIR)) {
      const fp = path.join(BACKUP_DIR, f);
      try {
        if (fs.statSync(fp).mtimeMs < cutoff) fs.unlinkSync(fp);
      } catch { /* ignore */ }
    }
  } catch (err) {
    console.error('[CMRG] backup failed:', err.message);
  }
}

function writeJson(file, data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  // Snapshot the current store before overwriting it.
  if (file === STORE_FILE) backupStore();
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// Hourly safety backup even if no sync happens.
setInterval(() => { try { backupStore(); } catch { /* ignore */ } }, 60 * 60 * 1000);

// Keep at most one clock record per staff+type+day (earliest wins), so concurrent
// clocks from different devices can never create duplicate in/out entries.
function dedupeLogs(logs) {
  const best = new Map();
  for (const l of logs || []) {
    if (!l || !l.staff || !l.type || !l.time) continue;
    const day = new Date(l.time).toISOString().slice(0, 10);
    const key = `${l.staff}|${l.type}|${day}`;
    const existing = best.get(key);
    if (!existing || new Date(l.time) < new Date(existing.time)) best.set(key, l);
  }
  return Array.from(best.values());
}

function isExecutive(role) {
  if (!role) return false;
  const r = String(role).toLowerCase();
  return r.includes('executive') || r.includes('director') || r.includes('coo') || r.includes('ceo') || r.includes('head of');
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Build a plain-text + HTML daily summary from synced data (used by the 18:00 dispatcher). */
function buildDailySummary(employees = [], logs = [], day = new Date()) {
  let present = 0;
  let late = 0;
  let absent = 0;
  let clockedOut = 0;
  const lines = [];

  for (const emp of employees) {
    const dayLogs = logs.filter((l) => l.staff === emp.name && isSameDay(new Date(l.time), day));
    const clockIn = dayLogs.find((l) => l.type === 'In');
    const clockOut = dayLogs.find((l) => l.type === 'Out');
    const exempt = isExecutive(emp.role);

    let status = 'Absent';
    if (!clockIn) status = 'Absent';
    else if (clockIn.status === 'Late') status = 'Late';
    else status = 'Present';

    const missingClockOut = !!clockIn && !clockOut && !exempt;
    if (missingClockOut) status = 'Absent';

    if (status === 'Present') present++;
    else if (status === 'Late') late++;
    else absent++;
    if (clockOut) clockedOut++;

    const inT = clockIn ? new Date(clockIn.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';
    const outT = clockOut ? new Date(clockOut.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';
    lines.push(`- ${emp.name} (${emp.role || 'General Staff'}): In ${inT} / Out ${outT} — ${status}`);
  }

  return { present, late, absent, clockedOut, total: employees.length, lines };
}

function getTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

async function sendEmail({ to, subject, text, html }) {
  if (!process.env.SMTP_HOST) {
    throw new Error('SMTP not configured');
  }
  const transporter = getTransporter();
  // Send from the configured account; BCC the account owner so a copy is kept
  // in their Zoho mailbox.
  const from = process.env.MAIL_FROM || process.env.SMTP_USER || to;
  const bcc = process.env.SMTP_USER && String(to).indexOf(process.env.SMTP_USER) === -1
    ? process.env.SMTP_USER
    : undefined;
  await transporter.sendMail({ from, to, bcc, subject, text, html: html || text });
}

// --- API ---

app.post('/api/send-report', async (req, res) => {
  try {
    const { to, subject, text, html } = req.body || {};
    if (!to || !subject) {
      return res.status(400).json({ ok: false, error: 'Missing recipient or subject.' });
    }
    if (!process.env.SMTP_HOST) {
      return res.status(500).json({ ok: false, error: 'SMTP not configured' });
    }
    await sendEmail({ to, subject, text, html });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// --- Reception engine token (rotating, short-lived) ---
// The printed permanent reception QR resolves to a fresh engine token via this endpoint.
// Because the server only runs on the office network, a cloned QR cannot obtain a new
// token from off-site (e.g. someone's home), so reused snapshots stop working.
app.get('/api/reception-token', (_req, res) => {
  const now = new Date();
  const slotMinutes = 10;
  const slot = Math.floor((now.getHours() * 60 + now.getMinutes()) / slotMinutes);
  const token = `CMRG-ENGINE-${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${slot}`;
  const expiresInSeconds = slotMinutes * 60 - ((now.getMinutes() * 60 + now.getSeconds()) % (slotMinutes * 60));
  res.json({ token, expiresInSeconds });
});

// --- Sync (offline-first): server is the source of truth; merge by id/name ---
app.get('/api/sync', (_req, res) => {
  const store = readJson(STORE_FILE, { employees: [], logs: [], updatedAt: null });
  res.json({
    employees: store.employees || [],
    logs: store.logs || [],
    updatedAt: store.updatedAt || null,
  });
});

app.post('/api/sync', (req, res) => {
  try {
    const { employees, logs, settings } = req.body || {};
    const store = readJson(STORE_FILE, { employees: [], logs: [], updatedAt: null });

    // Logs: upsert by unique id (union; incoming wins on conflict).
    if (Array.isArray(logs)) {
      const byId = new Map((store.logs || []).map((l) => [l.id, l]));
      for (const l of logs) {
        if (l && l.id) byId.set(l.id, l);
      }
      store.logs = dedupeLogs(Array.from(byId.values()));
    }

    // Employees: upsert by name (last-write wins).
    if (Array.isArray(employees)) {
      const byName = new Map((store.employees || []).map((e) => [e.name, e]));
      for (const e of employees) {
        if (e && e.name) byName.set(e.name, e);
      }
      store.employees = Array.from(byName.values());
    }

    store.updatedAt = new Date().toISOString();
    writeJson(STORE_FILE, store);

    // Settings: merge with incoming values.
    if (settings && typeof settings === 'object') {
      const cur = readJson(SETTINGS_FILE, {});
      writeJson(SETTINGS_FILE, { ...cur, ...settings });
    }

    res.json({ ok: true, updatedAt: store.updatedAt });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/settings', (_req, res) => {
  res.json(readJson(SETTINGS_FILE, { email: '', autoReport: false }));
});

app.post('/api/settings', (req, res) => {
  try {
    const cur = readJson(SETTINGS_FILE, {});
    writeJson(SETTINGS_FILE, { ...cur, ...(req.body || {}) });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// --- Automated daily dispatch at 18:00 ---
let lastAutoSentKey = '';

async function dispatchDailyIfDue() {
  const settings = readJson(SETTINGS_FILE, { email: '', autoReport: false });
  if (!settings.autoReport || !settings.email) return;

  const now = new Date();
  const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  if (now.getHours() !== 9 || key === lastAutoSentKey) return;
  if (!process.env.SMTP_HOST) return;

  const store = readJson(STORE_FILE, { employees: [], logs: [] });
  const day = new Date();
  const summary = buildDailySummary(store.employees, store.logs, day);
  const dateStr = day.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const subject = `[CMRG HR] Attendance Summary — ${dateStr}`;
  const text =
    `CMRG Daily Attendance Summary (${dateStr})\n\n` +
    `Present: ${summary.present}\nLate: ${summary.late}\nAbsent: ${summary.absent}\nClocked Out: ${summary.clockedOut}\n\n` +
    summary.lines.join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;color:#0f172a">
      <h1 style="margin:0 0 4px">${process.env.APP_NAME || 'CMRG'} — Daily Attendance</h1>
      <p style="color:#64748b;margin-top:0">${dateStr}</p>
      <div style="display:flex;gap:12px;margin:16px 0">
        <div style="background:#ecfdf5;color:#059669;padding:10px 16px;border-radius:10px;font-weight:700">Present: ${summary.present}</div>
        <div style="background:#fffbeb;color:#d97706;padding:10px 16px;border-radius:10px;font-weight:700">Late: ${summary.late}</div>
        <div style="background:#fef2f2;color:#dc2626;padding:10px 16px;border-radius:10px;font-weight:700">Absent: ${summary.absent}</div>
        <div style="background:#f1f5f9;color:#334155;padding:10px 16px;border-radius:10px;font-weight:700">Clocked Out: ${summary.clockedOut}</div>
      </div>
      <pre style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;font-size:13px;white-space:pre-wrap">${summary.lines.join('\n')}</pre>
    </div>`;

  try {
    await sendEmail({ to: settings.email, subject, text, html });
    lastAutoSentKey = key;
    console.log(`[CMRG] Auto daily report dispatched to ${settings.email} (${dateStr})`);
  } catch (err) {
    console.error('[CMRG] Auto dispatch failed:', err.message);
  }
}

setInterval(dispatchDailyIfDue, 60 * 1000);

app.listen(PORT, () => {
  console.log(`[CMRG] Server running on http://localhost:${PORT}`);
  if (!process.env.SMTP_HOST) {
    console.warn('[CMRG] WARNING: SMTP_HOST is not set — email sending will fail until configured.');
  }
});
