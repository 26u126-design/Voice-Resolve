import { useEffect, useState } from 'react';

interface SplashScreenProps {
  isLight: boolean;
  onComplete: () => void;
}

export function SplashScreen({ isLight, onComplete }: SplashScreenProps) {
  const [progress, setProgress] = useState(12);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setProgress(58), 250);
    const t2 = window.setTimeout(() => setProgress(100), 750);
    const t3 = window.setTimeout(() => setFading(true), 1150);
    const t4 = window.setTimeout(onComplete, 1450);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[60] flex flex-col items-center justify-center px-6 transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      } ${isLight ? 'bg-[#F5F6F8] text-[#111827]' : 'bg-[#0A0A0B] text-[#EDEDED]'}`}
    >
      {/* Animated Emblem */}
      <div className="relative flex items-center justify-center w-28 h-28 mb-6">
        <div
          className="absolute inset-0 rounded-full animate-ring-breathe"
          style={{
            boxShadow: isLight
              ? '0 0 40px rgba(13, 148, 136, 0.22)'
              : '0 0 48px rgba(110, 211, 207, 0.25)',
          }}
        />
        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={isLight ? '#E2E4E9' : '#1A1A1E'}
            strokeWidth="6"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={isLight ? '#0D9488' : '#6ED3CF'}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={326.7}
            strokeDashoffset={326.7 * (1 - progress / 100)}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>
        <div className="absolute flex items-end gap-1 h-7">
          <span
            className="w-1.5 h-4 rounded-full animate-wave-1"
            style={{ backgroundColor: isLight ? '#0D9488' : '#6ED3CF' }}
          />
          <span
            className="w-1.5 h-7 rounded-full animate-wave-2"
            style={{ backgroundColor: isLight ? '#0D9488' : '#6ED3CF' }}
          />
          <span
            className="w-1.5 h-5 rounded-full animate-wave-3"
            style={{ backgroundColor: isLight ? '#0D9488' : '#6ED3CF' }}
          />
        </div>
      </div>

      <h1 className="text-[22px] font-bold tracking-[0.22em]">VOICE CHECK</h1>
      <p
        className={`mt-1.5 text-[13px] font-medium ${
          isLight ? 'text-[#4B5563]' : 'text-[#EDEDED]/65'
        }`}
      >
        Driver Fatigue Companion
      </p>

      {/* Progress Bar */}
      <div
        className={`mt-7 w-48 h-1.5 rounded-full overflow-hidden ${
          isLight ? 'bg-[#E2E4E9]' : 'bg-[#1A1A1E]'
        }`}
      >
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${progress}%`,
            backgroundColor: isLight ? '#0D9488' : '#6ED3CF',
          }}
        />
      </div>

      <span
        className={`mt-3 text-[11px] font-medium tracking-wider uppercase ${
          isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/45'
        }`}
      >
        Initializing local voice engine
      </span>
    </div>
  );
}
