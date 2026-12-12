import type { CheckInRecord } from './fatigue';

export interface DailyUsageRecord {
  date: string; // YYYY-MM-DD
  driveMinutes: number;
  checkIns: number;
  alertCount: number;
  slowCount: number;
  missedCount: number;
  totalReactionMs: number;
  validReactionCount: number;
  xpEarned: number;
}

export interface UserAccount {
  uid: string;
  username: string;
  name: string;
  email: string;
  photoInitials: string;
  photoUrl?: string;
  provider: 'google' | 'guest';
  createdAt: string;
  lastActiveAt: string;
  totalDrives: number;
  totalCheckIns: number;
  totalMinutes: number;
  xp: number;
  dailyUsage: Record<string, DailyUsageRecord>;
}

const DB_STORAGE_KEY = 'voicecheck_user_db_v1';
const ACTIVE_UID_KEY = 'voicecheck_active_uid_v1';
const API_BASE = 'http://localhost:4000';

function syncPost(path: string, payload: unknown): void {
  if (typeof fetch !== 'function') return;
  void fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {
    // Offline/APK fallback: local storage remains authoritative
  });
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readDb(): Record<string, UserAccount> {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    return JSON.parse(raw) as Record<string, UserAccount>;
  } catch {
    return {};
  }
}

function writeDb(db: Record<string, UserAccount>): void {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

export function getActiveUser(): UserAccount | null {
  try {
    const uid = localStorage.getItem(ACTIVE_UID_KEY);
    if (!uid) return null;
    const db = readDb();
    return db[uid] ?? null;
  } catch {
    return null;
  }
}

export function getAllUsers(): UserAccount[] {
  const db = readDb();
  return Object.values(db).sort(
    (a, b) =>
      new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime()
  );
}

export function signInWithGoogleProfile(profile?: {
  googleId?: string;
  username?: string;
  name: string;
  email: string;
  picture?: string;
}): UserAccount {
  const db = readDb();
  const cleanEmail = (profile?.email || '')
    .trim()
    .toLowerCase();
  const cleanName = (profile?.name || 'Driver').trim();
  const cleanUsername = (
    profile?.username ||
    cleanEmail.split('@')[0] ||
    'driver'
  )
    .trim()
    .replace(/^@+/, '');

  const existing = Object.values(db).find(
    (u) => u.email.toLowerCase() === cleanEmail
  );
  if (existing) {
    existing.name = cleanName;
    if (profile?.username?.trim()) existing.username = cleanUsername;
    else if (!existing.username) existing.username = cleanUsername;
    if (profile?.picture) existing.photoUrl = profile.picture;
    existing.lastActiveAt = new Date().toISOString();
    db[existing.uid] = existing;
    writeDb(db);
    localStorage.setItem(ACTIVE_UID_KEY, existing.uid);
    syncPost('/api/auth/google', {
      uid: existing.uid,
      username: existing.username,
      name: cleanName,
      email: cleanEmail,
      photoUrl: existing.photoUrl ?? '',
    });
    return existing;
  }

  const initials = cleanName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'U';

  const uid = profile?.googleId
    ? `google-${profile.googleId}`
    : `google-${Date.now()}`;
  const created: UserAccount = {
    uid,
    username: cleanUsername,
    name: cleanName,
    email: cleanEmail,
    photoInitials: initials,
    photoUrl: profile?.picture,
    provider: 'google',
    createdAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
    totalDrives: 0,
    totalCheckIns: 0,
    totalMinutes: 0,
    xp: 0,
    dailyUsage: {},
  };

  db[uid] = created;
  writeDb(db);
  localStorage.setItem(ACTIVE_UID_KEY, uid);
  syncPost('/api/auth/google', {
    uid,
    username: cleanUsername,
    name: cleanName,
    email: cleanEmail,
    photoUrl: profile?.picture ?? '',
  });
  return created;
}

export function updateAccountUsername(newUsername: string): UserAccount | null {
  const active = getActiveUser();
  if (!active) return null;
  const clean = newUsername.trim().replace(/^@+/, '');
  if (!clean) return active;

  const db = readDb();
  const user = db[active.uid];
  if (!user) return null;
  user.username = clean;
  user.lastActiveAt = new Date().toISOString();
  db[user.uid] = user;
  writeDb(db);
  syncPost('/api/auth/google', {
    uid: user.uid,
    username: clean,
    name: user.name,
    email: user.email,
  });
  return user;
}

export function signOutUser(): void {
  try {
    localStorage.removeItem(ACTIVE_UID_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function recordCheckInToUserDb(record: CheckInRecord): UserAccount | null {
  const active = getActiveUser();
  if (!active) return null;

  const db = readDb();
  const user = db[active.uid];
  if (!user) return null;

  const dateKey = getTodayDateKey();
  const day = user.dailyUsage[dateKey] ?? {
    date: dateKey,
    driveMinutes: 0,
    checkIns: 0,
    alertCount: 0,
    slowCount: 0,
    missedCount: 0,
    totalReactionMs: 0,
    validReactionCount: 0,
    xpEarned: 0,
  };

  day.checkIns += 1;
  day.driveMinutes += 1; // Each active check-in cycle adds tracked drive time
  if (record.state === 'ALERT') {
    day.alertCount += 1;
    day.xpEarned += 25;
    user.xp += 25;
  } else if (record.state === 'SLOWING DOWN') {
    day.slowCount += 1;
    day.xpEarned += 10;
    user.xp += 10;
  } else {
    day.missedCount += 1;
  }

  if (record.reactionMs !== null) {
    day.totalReactionMs += record.reactionMs;
    day.validReactionCount += 1;
  }

  user.dailyUsage[dateKey] = day;
  user.totalCheckIns += 1;
  user.totalMinutes += 1;
  user.lastActiveAt = new Date().toISOString();

  db[user.uid] = user;
  writeDb(db);
  syncPost('/api/usage/checkin', {
    uid: user.uid,
    name: user.name,
    email: user.email,
    date: dateKey,
    state: record.state,
    reactionMs: record.reactionMs,
  });
  return user;
}

export function recordDriveStartedInDb(): UserAccount | null {
  const active = getActiveUser();
  if (!active) return null;
  const db = readDb();
  const user = db[active.uid];
  if (!user) return null;

  user.totalDrives += 1;
  user.lastActiveAt = new Date().toISOString();
  db[user.uid] = user;
  writeDb(db);
  syncPost('/api/usage/drive', { uid: user.uid });
  return user;
}
