export type FatigueState = 'ALERT' | 'SLOWING DOWN' | 'HIGH FATIGUE';

export type DriveMode = 'demo' | 'highway' | 'custom';

export type CheckInPhase =
  | 'idle'
  | 'countdown'
  | 'prompting'
  | 'listening'
  | 'evaluating'
  | 'paused';

export interface CheckInRecord {
  id: string;
  timestamp: number;
  /** Reaction time in milliseconds; null indicates silence / missed check-in */
  reactionMs: number | null;
  state: FatigueState;
  prompt: string;
  transcript?: string;
  simulated?: boolean;
}

export interface TrendSummary {
  direction: 'improving' | 'dropping' | 'stable';
  percent: number;
  label: string;
}

export const MODE_INTERVALS_SEC: Record<DriveMode, number> = {
  demo: 15,
  highway: 300,
  custom: 45,
};

export const RESPONSE_TIMEOUT_MS = 6500;

export const CHECK_IN_PROMPTS: readonly string[] = [
  "Quick check-in: say 'awake' to confirm.",
  "Say 'clear' if you're feeling sharp.",
  'Name the color of the vehicle or sign ahead.',
];

export const STATE_THEME: Record<
  FatigueState,
  {
    color: string;
    bgSoft: string;
    borderSoft: string;
    label: string;
  }
> = {
  ALERT: {
    color: '#6ED3CF',
    bgSoft: 'rgba(110, 211, 207, 0.12)',
    borderSoft: 'rgba(110, 211, 207, 0.35)',
    label: 'ALERT',
  },
  'SLOWING DOWN': {
    color: '#FFB454',
    bgSoft: 'rgba(255, 180, 84, 0.12)',
    borderSoft: 'rgba(255, 180, 84, 0.35)',
    label: 'SLOWING DOWN',
  },
  'HIGH FATIGUE': {
    color: '#FF7A6E',
    bgSoft: 'rgba(255, 122, 110, 0.14)',
    borderSoft: 'rgba(255, 122, 110, 0.4)',
    label: 'HIGH FATIGUE',
  },
};

export const STATE_THEME_LIGHT: Record<
  FatigueState,
  {
    color: string;
    bgSoft: string;
    borderSoft: string;
    label: string;
  }
> = {
  ALERT: {
    color: '#0D9488',
    bgSoft: 'rgba(13, 148, 136, 0.10)',
    borderSoft: 'rgba(13, 148, 136, 0.35)',
    label: 'ALERT',
  },
  'SLOWING DOWN': {
    color: '#D97706',
    bgSoft: 'rgba(217, 119, 6, 0.12)',
    borderSoft: 'rgba(217, 119, 6, 0.35)',
    label: 'SLOWING DOWN',
  },
  'HIGH FATIGUE': {
    color: '#DC2626',
    bgSoft: 'rgba(220, 38, 38, 0.10)',
    borderSoft: 'rgba(220, 38, 38, 0.35)',
    label: 'HIGH FATIGUE',
  },
};

export function getStateTheme(state: FatigueState, isLight: boolean) {
  return isLight ? STATE_THEME_LIGHT[state] : STATE_THEME[state];
}

const COLOR_KEYWORDS = [
  'red',
  'blue',
  'green',
  'white',
  'black',
  'silver',
  'grey',
  'gray',
  'yellow',
  'orange',
  'brown',
  'gold',
  'purple',
  'pink',
  'maroon',
  'navy',
  'beige',
] as const;

const COLOR_HOMOPHONES: Record<string, string> = {
  read: 'red',
  blew: 'blue',
  write: 'white',
  right: 'white',
  wait: 'white',
  great: 'grey',
  grown: 'brown',
};

/**
 * Checks SpeechRecognition alternatives for color names or common homophones
 * so single-word color replies ("red", "blue", "white", etc.) are reliably recognized.
 */
export function normalizeVoiceTranscript(
  alternatives: string[],
  isColorPrompt: boolean
): { transcript: string; detectedColor: string | null } {
  const cleaned = alternatives.map((a) => a.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return { transcript: '', detectedColor: null };
  }

  for (const alt of cleaned) {
    const words = alt.toLowerCase().split(/\s+/);
    for (const color of COLOR_KEYWORDS) {
      if (words.includes(color)) {
        return { transcript: alt, detectedColor: color };
      }
    }
  }

  if (isColorPrompt) {
    for (const alt of cleaned) {
      const words = alt.toLowerCase().split(/\s+/);
      for (const word of words) {
        const mapped = COLOR_HOMOPHONES[word];
        if (mapped) {
          return { transcript: mapped, detectedColor: mapped };
        }
      }
    }
  }

  return { transcript: cleaned[0], detectedColor: null };
}

export interface GamifiedStats {
  streak: number;
  bestStreak: number;
  xp: number;
  level: number;
  rankTitle: string;
  levelProgressPct: number;
  focusScore: number;
  lastXpDelta: number | null;
}

const RANK_TITLES = [
  'Night Rookie',
  'Road Sentinel',
  'Highway Pilot',
  'Iron Focus',
  'Midnight Legend',
] as const;

export function computeGamifiedStats(records: CheckInRecord[]): GamifiedStats {
  let streak = 0;
  let bestStreak = 0;
  let xp = 0;
  let lastXpDelta: number | null = null;

  for (const r of records) {
    if (r.state === 'ALERT') {
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
      const bonus = streak >= 3 ? 35 : 25;
      xp += bonus;
      lastXpDelta = bonus;
    } else if (r.state === 'SLOWING DOWN') {
      streak = 0;
      xp += 10;
      lastXpDelta = 10;
    } else {
      streak = 0;
      lastXpDelta = 0;
    }
  }

  const xpPerLevel = 100;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const levelProgressPct = Math.round(((xp % xpPerLevel) / xpPerLevel) * 100);
  const rankTitle =
    RANK_TITLES[Math.min(RANK_TITLES.length - 1, level - 1)];

  // Focus score: 100 baseline, drops on slowing/missed, recovers on alert
  let focusScore = 100;
  for (const r of records) {
    if (r.state === 'ALERT') {
      focusScore = Math.min(100, focusScore + 6);
    } else if (r.state === 'SLOWING DOWN') {
      focusScore = Math.max(35, focusScore - 16);
    } else {
      focusScore = Math.max(15, focusScore - 35);
    }
  }

  return {
    streak,
    bestStreak,
    xp,
    level,
    rankTitle,
    levelProgressPct,
    focusScore,
    lastXpDelta,
  };
}

export function classifyReaction(reactionMs: number | null): FatigueState {
  if (reactionMs === null || reactionMs > 6000) {
    return 'HIGH FATIGUE';
  }
  if (reactionMs >= 3000) {
    return 'SLOWING DOWN';
  }
  return 'ALERT';
}

export function formatReactionSeconds(reactionMs: number | null): string {
  if (reactionMs === null) {
    return 'Missed';
  }
  return `${(reactionMs / 1000).toFixed(1)}s`;
}

export function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  if (clamped < 60) {
    return `${clamped}`;
  }
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function computeAverageReactionMs(records: CheckInRecord[]): number | null {
  const valid = records
    .map((r) => r.reactionMs)
    .filter((ms): ms is number => ms !== null);
  if (valid.length === 0) return null;
  const total = valid.reduce((acc, ms) => acc + ms, 0);
  return Math.round(total / valid.length);
}

/**
 * Computes alertness trend from up to the last 6 check-ins.
 * Missed check-ins are weighted as 7500ms so silence clearly registers as dropping alertness.
 */
export function computeAlertnessTrend(records: CheckInRecord[]): TrendSummary {
  const recent = records.slice(-6);
  if (recent.length < 2) {
    return {
      direction: 'stable',
      percent: 0,
      label: 'Collecting baseline',
    };
  }

  const effectiveMs = (r: CheckInRecord) =>
    r.reactionMs === null ? 7500 : r.reactionMs;

  const splitIndex = Math.floor(recent.length / 2);
  const earlier = recent.slice(0, splitIndex);
  const latest = recent.slice(splitIndex);

  const avgEarlier =
    earlier.reduce((sum, r) => sum + effectiveMs(r), 0) / earlier.length;
  const avgLatest =
    latest.reduce((sum, r) => sum + effectiveMs(r), 0) / latest.length;

  if (avgEarlier <= 0) {
    return { direction: 'stable', percent: 0, label: 'Alertness steady' };
  }

  // Higher reaction time = lower alertness
  const deltaRatio = (avgLatest - avgEarlier) / avgEarlier;
  const percent = Math.min(99, Math.round(Math.abs(deltaRatio) * 100));

  if (percent < 8) {
    return {
      direction: 'stable',
      percent,
      label: 'Alertness steady',
    };
  }

  if (deltaRatio > 0) {
    return {
      direction: 'dropping',
      percent,
      label: `Alertness dropping ${percent}%`,
    };
  }

  return {
    direction: 'improving',
    percent,
    label: `Alertness up ${percent}%`,
  };
}
