import { useState } from 'react';
import type { RestStopInfo } from '../lib/restStops';

interface RestStopCardProps {
  isLight: boolean;
  restStop: RestStopInfo;
  loading: boolean;
  onResume: () => void;
}

export function RestStopCard({
  isLight,
  restStop,
  loading,
  onResume,
}: RestStopCardProps) {
  const [showMap, setShowMap] = useState(true);

  const headline = loading
    ? 'Locating nearest rest area...'
    : restStop.distanceKm !== null
      ? `${restStop.name} — ${restStop.distanceKm} km ahead`
      : restStop.name;

  return (
    <div
      role="alert"
      className={`w-full rounded-2xl border p-3.5 shadow-xl animate-slide-up ${
        isLight
          ? 'bg-white border-[#DC2626]/45'
          : 'bg-[#1A1A1E] border-[#FF7A6E]/50'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isLight ? 'bg-[#DC2626]' : 'bg-[#FF7A6E]'
              }`}
            />
            <span
              className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${
                isLight ? 'text-[#DC2626]' : 'text-[#FF7A6E]'
              }`}
            >
              {restStop.isLiveGps ? 'GPS • Google Maps' : 'Rest Recommended'}
            </span>
          </div>
          <h2
            className={`text-[16px] font-semibold mt-1 leading-snug ${
              isLight ? 'text-[#111827]' : 'text-[#EDEDED]'
            }`}
          >
            {headline}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowMap((prev) => !prev)}
          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold shrink-0 cursor-pointer ${
            isLight
              ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#374151]'
              : 'bg-[#111113] border-[#26262B] text-[#EDEDED]/80'
          }`}
        >
          {showMap ? 'Hide Map' : 'Show Map'}
        </button>
      </div>

      {showMap && (
        <div
          className={`w-full h-36 rounded-xl overflow-hidden border mb-2.5 ${
            isLight ? 'border-[#E2E4E9]' : 'border-[#26262B]'
          }`}
        >
          <iframe
            title="Nearest Rest Stop on Google Maps"
            src={restStop.mapsEmbedUrl}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <a
          href={restStop.mapsNavUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`min-h-[56px] rounded-xl font-semibold text-[14px] px-3 flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer no-underline ${
            isLight
              ? 'bg-[#DC2626] text-white'
              : 'bg-[#FF7A6E] text-[#0A0A0B]'
          }`}
        >
          <svg
            className="w-4 h-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <polygon points="3 11 22 2 13 21 11 13 3 11" />
          </svg>
          <span>Navigate</span>
        </a>

        <button
          type="button"
          onClick={onResume}
          className={`min-h-[56px] rounded-xl border font-semibold text-[13px] sm:text-[14px] px-2.5 whitespace-nowrap flex items-center justify-center active:scale-[0.98] transition-transform cursor-pointer ${
            isLight
              ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#111827] hover:border-[#9CA3AF]'
              : 'bg-[#111113] border-[#26262B] text-[#EDEDED] hover:border-[#EDEDED]/30'
          }`}
        >
          I&apos;m Okay • Resume
        </button>
      </div>
    </div>
  );
}
