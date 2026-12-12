import { useState } from 'react';
import {
  formatReactionSeconds,
  getStateTheme,
  type CheckInRecord,
  type TrendSummary,
} from '../lib/fatigue';

interface ReactionTrendCardProps {
  history: CheckInRecord[];
  avgReactionMs: number | null;
  lastCheck: CheckInRecord | null;
  trend: TrendSummary;
  isLight: boolean;
}

export function ReactionTrendCard({
  history,
  avgReactionMs,
  lastCheck,
  trend,
  isLight,
}: ReactionTrendCardProps) {
  const recentSix = history.slice(-6);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const slots: Array<CheckInRecord | null> = [
    ...Array(Math.max(0, 6 - recentSix.length)).fill(null),
    ...recentSix,
  ];

  const selectedRecord = recentSix.find((r) => r.id === selectedId) ?? null;

  const trendColor =
    trend.direction === 'dropping'
      ? isLight
        ? '#DC2626'
        : '#FF7A6E'
      : trend.direction === 'improving'
        ? isLight
          ? '#0D9488'
          : '#6ED3CF'
        : isLight
          ? '#111827'
          : '#EDEDED';

  return (
    <section
      aria-label="Reaction metrics and trend"
      className={`w-full rounded-2xl border p-3.5 shadow-sm transition-colors ${
        isLight
          ? 'bg-white border-[#E2E4E9]'
          : 'bg-[#1A1A1E]/95 border-[#26262B]'
      }`}
    >
      <div
        className={`grid grid-cols-3 gap-2 pb-3 border-b ${
          isLight ? 'border-[#E2E4E9]' : 'border-[#26262B]'
        }`}
      >
        <div className="flex flex-col">
          <span
            className={`text-[11px] font-medium uppercase tracking-[0.08em] ${
              isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/55'
            }`}
          >
            Avg Reaction
          </span>
          <span
            className={`text-[28px] leading-tight font-semibold tabular-nums mt-0.5 ${
              isLight ? 'text-[#111827]' : 'text-[#EDEDED]'
            }`}
          >
            {avgReactionMs === null ? '—' : formatReactionSeconds(avgReactionMs)}
          </span>
        </div>

        <div className="flex flex-col">
          <span
            className={`text-[11px] font-medium uppercase tracking-[0.08em] ${
              isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/55'
            }`}
          >
            Last Check
          </span>
          <span
            className="text-[28px] leading-tight font-semibold tabular-nums mt-0.5 transition-colors duration-500"
            style={{
              color: lastCheck
                ? getStateTheme(lastCheck.state, isLight).color
                : isLight
                  ? '#111827'
                  : '#EDEDED',
            }}
          >
            {lastCheck ? formatReactionSeconds(lastCheck.reactionMs) : '—'}
          </span>
        </div>

        <div className="flex flex-col items-end text-right">
          <span
            className={`text-[11px] font-medium uppercase tracking-[0.08em] ${
              isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/55'
            }`}
          >
            Check-ins
          </span>
          <span
            className={`text-[28px] leading-tight font-semibold tabular-nums mt-0.5 ${
              isLight ? 'text-[#111827]' : 'text-[#EDEDED]'
            }`}
          >
            {history.length}
          </span>
        </div>
      </div>

      <div className="pt-2.5 flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <span
            className={`text-[11px] font-medium uppercase tracking-[0.08em] ${
              isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/55'
            }`}
          >
            {selectedRecord
              ? `${selectedRecord.state} • ${formatReactionSeconds(selectedRecord.reactionMs)}`
              : 'Last 6 Check-ins'}
          </span>
          <div
            className="inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors duration-500"
            style={{
              color: selectedRecord
                ? getStateTheme(selectedRecord.state, isLight).color
                : trendColor,
            }}
          >
            {!selectedRecord && trend.direction === 'dropping' && (
              <svg
                className="w-3.5 h-3.5 shrink-0"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 5l5 6 5-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {!selectedRecord && trend.direction === 'improving' && (
              <svg
                className="w-3.5 h-3.5 shrink-0"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 11l5-6 5 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {!selectedRecord && trend.direction === 'stable' && (
              <svg
                className="w-3.5 h-3.5 shrink-0 opacity-60"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 8h10" strokeLinecap="round" />
              </svg>
            )}
            <span className="truncate">
              {selectedRecord
                ? selectedRecord.transcript
                  ? `"${selectedRecord.transcript}"`
                  : 'No speech detected'
                : trend.label}
            </span>
          </div>
        </div>

        <div
          className="flex items-end gap-1.5 h-11 shrink-0"
          role="group"
          aria-label="Last 6 reaction time bars"
        >
          {slots.map((record, idx) => {
            if (!record) {
              return (
                <div
                  key={`empty-${idx}`}
                  className={`w-3.5 h-2 rounded-sm ${
                    isLight ? 'bg-[#E2E4E9]' : 'bg-[#26262B]/80'
                  }`}
                />
              );
            }

            const barColor = getStateTheme(record.state, isLight).color;
            const ms = record.reactionMs ?? 7200;
            const heightPct = Math.max(
              26,
              Math.min(100, Math.round((ms / 7200) * 100))
            );
            const isSelected = selectedId === record.id;

            return (
              <button
                key={record.id}
                type="button"
                onClick={() =>
                  setSelectedId((prev) => (prev === record.id ? null : record.id))
                }
                title={formatReactionSeconds(record.reactionMs)}
                className="w-3.5 rounded-sm transition-all duration-300 cursor-pointer focus:outline-none"
                style={{
                  height: `${heightPct}%`,
                  backgroundColor: barColor,
                  opacity: selectedId && !isSelected ? 0.45 : 1,
                  boxShadow: isSelected ? `0 0 10px ${barColor}` : 'none',
                }}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
