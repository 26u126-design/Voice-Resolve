import { useState } from 'react';

interface DemoControlsDrawerProps {
  isLight: boolean;
  onTriggerNow: () => void;
  onSimulateFast: () => void;
  onSimulateSlow: () => void;
  onSimulateMissed: () => void;
  onReset: () => void;
}

export function DemoControlsDrawer({
  isLight,
  onTriggerNow,
  onSimulateFast,
  onSimulateSlow,
  onSimulateMissed,
  onReset,
}: DemoControlsDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Non-overlapping docked bar in flex layout */}
      <div
        className={`w-full shrink-0 border-t rounded-t-2xl safe-bottom transition-colors ${
          isLight
            ? 'bg-white border-[#E2E4E9]'
            : 'bg-[#111113] border-[#26262B]'
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          className={`w-full min-h-[56px] px-4 flex items-center justify-between text-left cursor-pointer transition-colors rounded-t-2xl ${
            isLight ? 'active:bg-[#F5F6F8]' : 'active:bg-[#1A1A1E]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{
                backgroundColor: isLight ? '#0D9488' : '#6ED3CF',
                boxShadow: isLight ? '0 0 8px #0D9488' : '0 0 8px #6ED3CF',
              }}
            />
            <span
              className={`text-[13px] font-semibold tracking-wide ${
                isLight ? 'text-[#111827]' : 'text-[#EDEDED]'
              }`}
            >
              Demo Controls for Classroom
            </span>
          </div>
          <div
            className={`flex items-center gap-1.5 text-[11px] font-semibold ${
              isLight ? 'text-[#0D9488]' : 'text-[#6ED3CF]'
            }`}
          >
            <span>Open</span>
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M18 15l-6-6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </button>
      </div>

      {/* Pop-up Bottom Sheet Modal */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Demo Controls for Classroom"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className={`w-full max-w-[430px] max-h-[82dvh] overflow-y-auto rounded-t-3xl border-t border-x px-4 pt-3 safe-bottom shadow-2xl animate-slide-up ${
              isLight
                ? 'bg-white border-[#E2E4E9]'
                : 'bg-[#111113] border-[#26262B]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`w-10 h-1 rounded-full mx-auto mb-2.5 ${
                isLight ? 'bg-[#D1D5DB]' : 'bg-[#26262B]'
              }`}
            />
            <div
              className={`flex items-center justify-between pb-3 mb-3 border-b ${
                isLight ? 'border-[#E2E4E9]' : 'border-[#26262B]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: isLight ? '#0D9488' : '#6ED3CF' }}
                />
                <span
                  className={`text-[14px] font-bold tracking-wide ${
                    isLight ? 'text-[#111827]' : 'text-[#EDEDED]'
                  }`}
                >
                  Demo Controls for Classroom
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={`min-h-[40px] px-3 rounded-xl border text-[12px] font-semibold cursor-pointer ${
                  isLight
                    ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#111827]'
                    : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]/80'
                }`}
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pb-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onTriggerNow();
                }}
                className={`min-h-[56px] w-full rounded-2xl border font-semibold text-[15px] px-4 flex items-center justify-between active:scale-[0.98] transition-all cursor-pointer ${
                  isLight
                    ? 'bg-[#F5F6F8] border-[#0D9488]/40 text-[#111827]'
                    : 'bg-[#1A1A1E] border-[#6ED3CF]/35 text-[#EDEDED]'
                }`}
              >
                <span>Trigger Check-In Now</span>
                <span
                  className={`text-[12px] font-mono ${
                    isLight ? 'text-[#0D9488]' : 'text-[#6ED3CF]'
                  }`}
                >
                  Live Voice
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onSimulateFast();
                  }}
                  className={`min-h-[56px] rounded-2xl border font-semibold text-[14px] px-3.5 flex flex-col items-start justify-center active:scale-[0.98] transition-all cursor-pointer ${
                    isLight
                      ? 'bg-[#F0FDFA] border-[#0D9488]/40 text-[#0D9488]'
                      : 'bg-[#1A1A1E] border-[#6ED3CF]/35 text-[#6ED3CF]'
                  }`}
                >
                  <span>Fast Reply</span>
                  <span className="text-[11px] opacity-80 font-mono">
                    1.4s • Alert
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onSimulateSlow();
                  }}
                  className={`min-h-[56px] rounded-2xl border font-semibold text-[14px] px-3.5 flex flex-col items-start justify-center active:scale-[0.98] transition-all cursor-pointer ${
                    isLight
                      ? 'bg-[#FFFBEB] border-[#D97706]/40 text-[#D97706]'
                      : 'bg-[#1A1A1E] border-[#FFB454]/35 text-[#FFB454]'
                  }`}
                >
                  <span>Slow Reply</span>
                  <span className="text-[11px] opacity-80 font-mono">
                    4.6s • Slowing
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSimulateMissed();
                }}
                className={`min-h-[56px] w-full rounded-2xl border font-semibold text-[15px] px-4 flex items-center justify-between active:scale-[0.98] transition-all cursor-pointer ${
                  isLight
                    ? 'bg-[#FEF2F2] border-[#DC2626]/40 text-[#DC2626]'
                    : 'bg-[#1A1A1E] border-[#FF7A6E]/45 text-[#FF7A6E]'
                }`}
              >
                <span>Simulate No Response (Missed)</span>
                <span className="text-[12px] font-mono opacity-85">&gt;6.0s</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onReset();
                }}
                className={`min-h-[56px] w-full rounded-2xl border font-medium text-[14px] px-4 flex items-center justify-center active:scale-[0.98] transition-all cursor-pointer ${
                  isLight
                    ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#4B5563]'
                    : 'bg-[#0A0A0B] border-[#26262B] text-[#EDEDED]/75'
                }`}
              >
                Reset Session
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
