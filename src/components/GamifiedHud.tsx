import type { GamifiedStats } from '../lib/fatigue';

interface GamifiedHudProps {
  stats: GamifiedStats;
  isLight: boolean;
  christmasMode?: boolean;
  username?: string;
}

export function GamifiedHud({
  stats,
  isLight,
  christmasMode = false,
  username,
}: GamifiedHudProps) {
  const accent = isLight ? '#0D9488' : '#6ED3CF';
  const streakActive = stats.streak > 0;
  const streakColor =
    stats.streak >= 3
      ? isLight
        ? '#D97706'
        : '#FFB454'
      : accent;

  return (
    <div
      className={`w-full rounded-2xl border px-3.5 py-2.5 flex flex-col gap-2 transition-all duration-300 ${
        christmasMode
          ? isLight
            ? 'bg-white/95 border-[#10B981]/35 shadow-sm'
            : 'bg-[#111113]/95 border-[#FBBF24]/30 shadow-[0_0_20px_rgba(251,191,36,0.06)]'
          : isLight
            ? 'bg-white border-[#E2E4E9]'
            : 'bg-[#111113]/95 border-[#26262B]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        {/* Rank & Level */}
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="px-2 py-0.5 rounded-lg text-[11px] font-bold font-mono shrink-0"
            style={{
              backgroundColor: isLight
                ? 'rgba(13, 148, 136, 0.12)'
                : 'rgba(110, 211, 207, 0.14)',
              color: accent,
            }}
          >
            {christmasMode ? `🎄 LVL ${stats.level}` : `LVL ${stats.level}`}
          </span>
          <span
            className={`text-[12px] font-semibold truncate ${
              isLight ? 'text-[#111827]' : 'text-[#EDEDED]'
            }`}
          >
            {username ? `@${username} • ${stats.rankTitle}` : stats.rankTitle}
          </span>
        </div>

        {/* Streak & Focus Badges */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold flex items-center gap-1 transition-all ${
              isLight ? 'bg-[#F5F6F8] border-[#E2E4E9]' : 'bg-[#1A1A1E] border-[#26262B]'
            }`}
            style={{ color: streakActive ? streakColor : undefined }}
          >
            <span aria-hidden="true">{stats.streak >= 3 ? '🔥' : '⚡'}</span>
            <span className="font-mono tabular-nums">{stats.streak}x</span>
          </div>

          <div
            className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold font-mono tabular-nums ${
              isLight
                ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#111827]'
                : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
            }`}
            title="Focus Score"
          >
            {stats.focusScore}%
          </div>
        </div>
      </div>

      {/* XP Progress Bar */}
      <div className="flex items-center gap-2.5">
        <div
          className={`flex-1 h-1.5 rounded-full overflow-hidden ${
            isLight ? 'bg-[#E2E4E9]' : 'bg-[#1A1A1E]'
          }`}
        >
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${Math.max(4, stats.levelProgressPct)}%`,
              backgroundColor: accent,
            }}
          />
        </div>
        <span
          className={`text-[10px] font-mono font-semibold tabular-nums shrink-0 ${
            isLight ? 'text-[#4B5563]' : 'text-[#EDEDED]/65'
          }`}
        >
          {stats.xp} XP
          {stats.lastXpDelta !== null && stats.lastXpDelta > 0
            ? ` (+${stats.lastXpDelta})`
            : ''}
        </span>
      </div>
    </div>
  );
}
