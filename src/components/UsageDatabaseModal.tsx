import {
  getTodayDateKey,
  type DailyUsageRecord,
  type UserAccount,
} from '../lib/userDb';

interface UsageDatabaseModalProps {
  isLight: boolean;
  user: UserAccount | null;
  onOpenAuth: () => void;
  onClose: () => void;
}

export function UsageDatabaseModal({
  isLight,
  user,
  onOpenAuth,
  onClose,
}: UsageDatabaseModalProps) {
  const dailyRecords: DailyUsageRecord[] = user
    ? Object.values(user.dailyUsage).sort((a, b) =>
        b.date.localeCompare(a.date)
      )
    : [];

  const todayKey = getTodayDateKey();
  const maxMinutes = Math.max(1, ...dailyRecords.map((d) => d.driveMinutes));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="My Usage History"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-[420px] max-h-[88dvh] flex flex-col rounded-2xl border p-4 shadow-2xl animate-slide-up ${
          isLight
            ? 'bg-white border-[#E2E4E9] text-[#111827]'
            : 'bg-[#111113] border-[#26262B] text-[#EDEDED]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-2 pb-3 mb-3 border-b shrink-0 ${
            isLight ? 'border-[#E2E4E9]' : 'border-[#26262B]'
          }`}
        >
          <div>
            <h2 className="text-[16px] font-bold">My Usage by Date</h2>
            <p
              className={`text-[11px] ${
                isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/55'
              }`}
            >
              {user
                ? `${user.name} • ${user.totalDrives} drives • ${user.xp} XP`
                : 'Sign in with Google to view your daily drive logs'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 rounded-xl border text-[12px] font-semibold cursor-pointer ${
              isLight
                ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#111827]'
                : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
            }`}
          >
            Close
          </button>
        </div>

        {/* Daily Usage List */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
          {!user ? (
            <div
              className={`rounded-2xl border p-5 text-center flex flex-col items-center gap-3 ${
                isLight
                  ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                  : 'bg-[#1A1A1E] border-[#26262B]'
              }`}
            >
              <p className="text-[13px] opacity-80">
                Sign in with Google to track and view your daily drive minutes,
                reaction averages, and XP by date.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="min-h-[50px] px-5 rounded-xl bg-[#6ED3CF] text-[#0A0A0B] font-bold text-[14px] cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : dailyRecords.length === 0 ? (
            <div
              className={`rounded-2xl border p-5 text-center text-[13px] opacity-75 ${
                isLight
                  ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                  : 'bg-[#1A1A1E] border-[#26262B]'
              }`}
            >
              No check-ins recorded yet for {user.name}. Start a drive or run a
              Demo Control to log today&apos;s usage!
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {dailyRecords.map((day) => {
                const avgSec =
                  day.validReactionCount > 0
                    ? `${(
                        day.totalReactionMs /
                        day.validReactionCount /
                        1000
                      ).toFixed(1)}s`
                    : '—';
                const barPct = Math.max(
                  10,
                  Math.round((day.driveMinutes / maxMinutes) * 100)
                );

                return (
                  <div
                    key={day.date}
                    className={`rounded-xl border p-3 ${
                      isLight
                        ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                        : 'bg-[#1A1A1E] border-[#26262B]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[13px] font-bold font-mono">
                        {day.date === todayKey
                          ? `${day.date} (Today)`
                          : day.date}
                      </span>
                      <span className="text-[12px] font-mono font-semibold text-[#6ED3CF]">
                        {day.driveMinutes} min • +{day.xpEarned} XP
                      </span>
                    </div>

                    <div
                      className={`w-full h-1.5 rounded-full overflow-hidden mb-2 ${
                        isLight ? 'bg-[#E2E4E9]' : 'bg-[#0A0A0B]'
                      }`}
                    >
                      <div
                        className="h-full rounded-full bg-[#6ED3CF]"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1 text-[11px] font-mono opacity-80">
                      <span>Checks: {day.checkIns}</span>
                      <span>Avg: {avgSec}</span>
                      <span className="text-[#FFB454]">
                        Slow: {day.slowCount}
                      </span>
                      <span className="text-[#FF7A6E]">
                        Miss: {day.missedCount}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
