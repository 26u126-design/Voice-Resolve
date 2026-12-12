import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'voicecheck.db');
const ADMIN_HTML_PATH = path.join(__dirname, 'admin.html');
const PORT = Number(process.env.PORT || 4000);

const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    uid TEXT PRIMARY KEY,
    username TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    photo_initials TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'google',
    total_drives INTEGER NOT NULL DEFAULT 0,
    total_check_ins INTEGER NOT NULL DEFAULT 0,
    total_minutes INTEGER NOT NULL DEFAULT 0,
    xp INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    last_active_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS daily_usage (
    id TEXT PRIMARY KEY,
    uid TEXT NOT NULL,
    date TEXT NOT NULL,
    drive_minutes INTEGER NOT NULL DEFAULT 0,
    check_ins INTEGER NOT NULL DEFAULT 0,
    alert_count INTEGER NOT NULL DEFAULT 0,
    slow_count INTEGER NOT NULL DEFAULT 0,
    missed_count INTEGER NOT NULL DEFAULT 0,
    total_reaction_ms INTEGER NOT NULL DEFAULT 0,
    valid_reaction_count INTEGER NOT NULL DEFAULT 0,
    xp_earned INTEGER NOT NULL DEFAULT 0,
    UNIQUE(uid, date),
    FOREIGN KEY(uid) REFERENCES users(uid)
  );
`);

try {
  db.exec("ALTER TABLE users ADD COLUMN username TEXT NOT NULL DEFAULT '';");
} catch {
  // Column already exists
}

function getDateOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sqlEscape(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);

  try {
    if (req.method === 'GET' && url.pathname === '/') {
      const html = fs.readFileSync(ADMIN_HTML_PATH, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/google') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || 'Driver').trim();
      const username = String(body.username || email.split('@')[0] || 'driver')
        .trim()
        .replace(/^@+/, '');
      if (!email) {
        sendJson(res, 400, { error: 'Email is required' });
        return;
      }
      const now = new Date().toISOString();
      const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (existing) {
        db.prepare('UPDATE users SET name = ?, username = ?, last_active_at = ? WHERE uid = ?').run(
          name,
          username || existing.username,
          now,
          existing.uid
        );
        const updated = db.prepare('SELECT * FROM users WHERE uid = ?').get(existing.uid);
        sendJson(res, 200, { user: updated });
        return;
      }
      const initials =
        name
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() || '')
          .join('') || 'U';
      const uid = String(body.uid || `google-${Date.now()}`);
      db.prepare(`
        INSERT INTO users (uid, username, name, email, photo_initials, provider, created_at, last_active_at)
        VALUES (?, ?, ?, ?, ?, 'google', ?, ?)
      `).run(uid, username, name, email, initials, now, now);
      const created = db.prepare('SELECT * FROM users WHERE uid = ?').get(uid);
      sendJson(res, 201, { user: created });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/usage/drive') {
      const body = await readBody(req);
      const uid = String(body.uid || '');
      if (!uid) {
        sendJson(res, 400, { error: 'uid required' });
        return;
      }
      db.prepare('UPDATE users SET total_drives = total_drives + 1, last_active_at = ? WHERE uid = ?').run(
        new Date().toISOString(),
        uid
      );
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/usage/checkin') {
      const body = await readBody(req);
      let uid = String(body.uid || '');
      const email = String(body.email || '').trim().toLowerCase();
      const date = String(body.date || getDateOffset(0));
      const state = String(body.state || 'ALERT');
      const reactionMs = body.reactionMs === null || body.reactionMs === undefined ? null : Number(body.reactionMs);
      if (!uid && !email) {
        sendJson(res, 400, { error: 'uid required' });
        return;
      }

      // Resolve by email if uid differs between client and server
      let userRow = uid ? db.prepare('SELECT uid FROM users WHERE uid = ?').get(uid) : null;
      if (!userRow && email) {
        userRow = db.prepare('SELECT uid FROM users WHERE email = ?').get(email);
      }
      if (!userRow) {
        const now = new Date().toISOString();
        const safeName = String(body.name || 'Driver').trim();
        const safeEmail = email || `${uid}@driver.local`;
        const initials = safeName.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'U';
        uid = uid || `google-${Date.now()}`;
        db.prepare(`
          INSERT OR IGNORE INTO users (uid, name, email, photo_initials, provider, created_at, last_active_at)
          VALUES (?, ?, ?, ?, 'google', ?, ?)
        `).run(uid, safeName, safeEmail, initials, now, now);
      } else {
        uid = userRow.uid;
      }

      const alertInc = state === 'ALERT' ? 1 : 0;
      const slowInc = state === 'SLOWING DOWN' ? 1 : 0;
      const missedInc = state === 'HIGH FATIGUE' ? 1 : 0;
      const xpInc = state === 'ALERT' ? 25 : state === 'SLOWING DOWN' ? 10 : 0;
      const msInc = reactionMs !== null && Number.isFinite(reactionMs) ? Math.round(reactionMs) : 0;
      const validInc = reactionMs !== null && Number.isFinite(reactionMs) ? 1 : 0;
      const rowId = `${uid}_${date}`;

      db.prepare(`
        INSERT INTO daily_usage (id, uid, date, drive_minutes, check_ins, alert_count, slow_count, missed_count, total_reaction_ms, valid_reaction_count, xp_earned)
        VALUES (?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(uid, date) DO UPDATE SET
          drive_minutes = drive_minutes + 1,
          check_ins = check_ins + 1,
          alert_count = alert_count + excluded.alert_count,
          slow_count = slow_count + excluded.slow_count,
          missed_count = missed_count + excluded.missed_count,
          total_reaction_ms = total_reaction_ms + excluded.total_reaction_ms,
          valid_reaction_count = valid_reaction_count + excluded.valid_reaction_count,
          xp_earned = xp_earned + excluded.xp_earned
      `).run(rowId, uid, date, alertInc, slowInc, missedInc, msInc, validInc, xpInc);

      db.prepare(`
        UPDATE users
        SET total_check_ins = total_check_ins + 1,
            total_minutes = total_minutes + 1,
            xp = xp + ?,
            last_active_at = ?
        WHERE uid = ?
      `).run(xpInc, new Date().toISOString(), uid);

      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/tables') {
      const users = db.prepare('SELECT * FROM users ORDER BY last_active_at DESC').all();
      const dailyUsage = db
        .prepare(`
          SELECT d.*, u.name AS user_name, u.email AS user_email
          FROM daily_usage d
          LEFT JOIN users u ON d.uid = u.uid
          ORDER BY d.date DESC, d.xp_earned DESC
        `)
        .all();
      sendJson(res, 200, { users, dailyUsage });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/query') {
      const body = await readBody(req);
      const sql = String(body.sql || '').trim();
      if (!sql) {
        sendJson(res, 400, { error: 'SQL query cannot be empty' });
        return;
      }
      const upper = sql.toUpperCase();
      if (!upper.startsWith('SELECT') && !upper.startsWith('PRAGMA') && !upper.startsWith('EXPLAIN')) {
        sendJson(res, 400, { error: 'Only read-only SELECT / PRAGMA / EXPLAIN queries are allowed in the Studio.' });
        return;
      }
      const rows = db.prepare(sql).all();
      sendJson(res, 200, { rows, count: rows.length });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/export.sql') {
      const users = db.prepare('SELECT * FROM users').all();
      const daily = db.prepare('SELECT * FROM daily_usage').all();
      const lines = [
        '-- Voice Check SQL Export (PostgreSQL / SQLite / Oracle compatible)',
        'CREATE TABLE IF NOT EXISTS users (',
        '  uid VARCHAR(128) PRIMARY KEY,',
        '  name VARCHAR(255) NOT NULL,',
        '  email VARCHAR(255) UNIQUE NOT NULL,',
        '  total_drives INT NOT NULL,',
        '  total_check_ins INT NOT NULL,',
        '  total_minutes INT NOT NULL,',
        '  xp INT NOT NULL,',
        '  last_active_at VARCHAR(64) NOT NULL',
        ');',
        '',
        ...users.map(
          (u) =>
            `INSERT INTO users (uid, name, email, total_drives, total_check_ins, total_minutes, xp, last_active_at) VALUES (${sqlEscape(u.uid)}, ${sqlEscape(u.name)}, ${sqlEscape(u.email)}, ${u.total_drives}, ${u.total_check_ins}, ${u.total_minutes}, ${u.xp}, ${sqlEscape(u.last_active_at)});`
        ),
        '',
        'CREATE TABLE IF NOT EXISTS daily_usage (',
        '  id VARCHAR(160) PRIMARY KEY,',
        '  uid VARCHAR(128) NOT NULL,',
        '  date VARCHAR(16) NOT NULL,',
        '  drive_minutes INT NOT NULL,',
        '  check_ins INT NOT NULL,',
        '  alert_count INT NOT NULL,',
        '  slow_count INT NOT NULL,',
        '  missed_count INT NOT NULL,',
        '  xp_earned INT NOT NULL',
        ');',
        '',
        ...daily.map(
          (d) =>
            `INSERT INTO daily_usage (id, uid, date, drive_minutes, check_ins, alert_count, slow_count, missed_count, xp_earned) VALUES (${sqlEscape(d.id)}, ${sqlEscape(d.uid)}, ${sqlEscape(d.date)}, ${d.drive_minutes}, ${d.check_ins}, ${d.alert_count}, ${d.slow_count}, ${d.missed_count}, ${d.xp_earned});`
        ),
      ];
      res.writeHead(200, {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': 'attachment; filename="voicecheck-export.sql"',
      });
      res.end(lines.join('\n'));
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : 'Server error' });
  }
});

server.listen(PORT, () => {
  console.log(`Voice Check SQLite DB & Admin Studio running at http://localhost:${PORT}`);
});
