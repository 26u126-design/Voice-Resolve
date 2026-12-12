import {
  formatCountdown,
  formatReactionSeconds,
  getStateTheme,
  type CheckInPhase,
  type CheckInRecord,
  type FatigueState,
} from '../lib/fatigue';

interface CountdownRingProps {
  secondsRemaining: number;
  totalSeconds: number;
  currentState: FatigueState;
  phase: CheckInPhase;
  activePrompt: string | null;
  liveReactionMs: number | null;
  liveMicLevel?: number;
  lastCheck: CheckInRecord | null;
  isLight: boolean;
  onRingTap?: () => void;
}

const DIAL_TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

export function CountdownRing({
  secondsRemaining,
  totalSeconds,
  currentState,
  phase,
  activePrompt,
  liveReactionMs,
  liveMicLevel = 0,
  lastCheck,
  isLight,
  onRingTap,
}: CountdownRingProps) {
  const theme = getStateTheme(currentState, isLight);
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const progress =
    totalSeconds > 0
      ? Math.max(0, Math.min(1, secondsRemaining / totalSeconds))
      : 0;
  const strokeDashoffset = circumference * (1 - progress);

  const isListening = phase === 'listening';
  const isPrompting = phase === 'prompting';
  const isActiveCheck = isListening || isPrompting || phase === 'evaluating';

  return (
    <div className="relative w-full flex flex-col items-center justify-center">
      <button
        type="button"
        onClick={onRingTap}
        aria-label="Trigger voice check-in"
        className="group relative flex items-center justify-center w-[clamp(176px,26dvh,236px)] h-[clamp(176px,26dvh,236px)] shrink-0 rounded-full focus:outline-none cursor-pointer active:scale-[0.98] transition-transform"
      >
        <div
          className="absolute inset-2 rounded-full pointer-events-none transition-all duration-500 animate-ring-breathe"
          style={{
            boxShadow: `0 0 52px ${theme.bgSoft}, inset 0 0 32px ${theme.bgSoft}`,
          }}
        />

        <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240" aria-hidden="true">
          <defs>
            <linearGradient id="ringGlow" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={theme.color} stopOpacity="1" />
              <stop offset="100%" stopColor={theme.color} stopOpacity="0.6" />
            </linearGradient>
          </defs>

          <g className={isLight ? 'opacity-45' : 'opacity-35'}>
            {DIAL_TICKS.map((deg) => (
              <line
                key={deg}
                x1="120"
                y1="7"
                x2="120"
                y2={deg % 30 === 0 ? '14' : '11'}
                stroke={
                  deg % 30 === 0
                    ? theme.color
                    : isLight
                      ? '#6B7280'
                      : '#EDEDED'
                }
                strokeWidth={deg % 30 === 0 ? '1.6' : '1'}
                strokeLinecap="round"
                transform={`rotate(${deg} 120 120)`}
              />
            ))}
          </g>

          <circle
            cx="120"
            cy="120"
            r={radius}
            fill="none"
            stroke={isLight ? '#E2E4E9' : '#1A1A1E'}
            strokeWidth="8"
          />
          <circle
            cx="120"
            cy="120"
            r={radius}
            fill="none"
            stroke={isLight ? '#D1D5DB' : '#26262B'}
            strokeWidth="1"
          />
          <circle
            cx="120"
            cy="120"
            r={radius}
            fill="none"
            stroke="url(#ringGlow)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-[stroke-dashoffset,stroke] duration-500 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span
              className="w-2 h-2 rounded-full transition-colors duration-500"
              style={{
                backgroundColor: theme.color,
                boxShadow: `0 0 8px ${theme.color}`,
              }}
            />
            <span
              className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${
                isLight ? 'text-[#4B5563]' : 'text-[#EDEDED]/75'
              }`}
            >
              {phase === 'idle' && 'Standby'}
              {phase === 'countdown' && 'Next Check-In'}
              {phase === 'prompting' && 'Speaking'}
              {phase === 'listening' && 'Listening'}
              {phase === 'evaluating' && 'Analyzing'}
              {phase === 'paused' && 'Paused'}
            </span>
          </div>

          {isListening ? (
            <div className="flex flex-col items-center my-0.5">
              <div className="flex items-end gap-1.5 h-9 mb-1">
                {[0.6, 1.0, 0.8, 0.55].map((mult, idx) => {
                  const pct = Math.max(25, Math.min(100, Math.round(liveMicLevel * mult + 22)));
                  return (
                    <span
                      key={idx}
                      className="w-1.5 rounded-full transition-all duration-75"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: theme.color,
                      }}
                    />
                  );
                })}
              </div>
              <span
                className={`font-mono text-[26px] font-semibold tabular-nums ${
                  isLight ? 'text-[#111827]' : 'text-[#EDEDED]'
                }`}
              >
                {((liveReactionMs ?? 0) / 1000).toFixed(1)}s
              </span>
            </div>
          ) : (
            <div
              className={`font-mono leading-none font-semibold tracking-tight tabular-nums transition-opacity duration-300 ${
                isLight ? 'text-[#111827]' : 'text-[#EDEDED]'
              }`}
              style={{
                fontSize:
                  secondsRemaining >= 60
                    ? 'clamp(40px, 7dvh, 56px)'
                    : 'clamp(52px, 9.5dvh, 88px)',
              }}
            >
              {formatCountdown(secondsRemaining)}
            </div>
          )}

          {!isActiveCheck && (
            <span
              className={`text-[10px] font-medium tracking-[0.12em] uppercase mt-1 ${
                isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/45'
              }`}
            >
              {secondsRemaining >= 60 ? 'min : sec' : 'tap ring to check'}
            </span>
          )}
        </div>
      </button>

      <div className="mt-2 flex flex-col items-center text-center w-full px-1">
        <div
          className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full border transition-colors duration-500 mb-1"
          style={{
            backgroundColor: theme.bgSoft,
            borderColor: theme.borderSoft,
          }}
        >
          <span
            className="w-2 h-2 rounded-full transition-colors duration-500"
            style={{ backgroundColor: theme.color }}
          />
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors duration-500"
            style={{ color: theme.color }}
          >
            Alertness State
          </span>
        </div>

        <h1
          className="font-bold leading-[1.04] tracking-tight whitespace-nowrap transition-colors duration-500"
          style={{
            color: theme.color,
            fontSize: 'clamp(28px, 8.2vw, 46px)',
          }}
        >
          {theme.label}
        </h1>

        <p
          className={`mt-1 text-[12px] leading-snug max-w-[340px] truncate ${
            isLight ? 'text-[#4B5563]' : 'text-[#EDEDED]/75'
          }`}
        >
          {activePrompt
            ? activePrompt
            : lastCheck?.transcript && lastCheck.transcript !== 'Simulated voice reply'
              ? `Heard "${lastCheck.transcript}" • ${formatReactionSeconds(lastCheck.reactionMs)}`
              : phase === 'idle'
                ? 'Tap Start Drive to begin hands-free monitoring'
                : 'Hands-free voice monitoring active'}
        </p>
      </div>
    </div>
  );
}
