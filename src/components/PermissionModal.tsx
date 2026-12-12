import { useState } from 'react';
import type { MicPermissionStatus } from '../hooks/useVoiceCheck';

interface PermissionModalProps {
  isLight: boolean;
  micStatus: MicPermissionStatus;
  locationStatus: MicPermissionStatus;
  audioUnlocked: boolean;
  onAllowAll: () => Promise<boolean>;
  onDismiss: () => void;
}

export function PermissionModal({
  isLight,
  micStatus,
  locationStatus,
  audioUnlocked,
  onAllowAll,
  onDismiss,
}: PermissionModalProps) {
  const [requesting, setRequesting] = useState(false);

  const handleEnable = async () => {
    setRequesting(true);
    try {
      const granted = await onAllowAll();
      if (granted) {
        onDismiss();
      }
    } finally {
      setRequesting(false);
    }
  };

  const isDenied = micStatus === 'denied';
  const isUnsupported = micStatus === 'unsupported';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="perm-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
    >
      <div
        className={`w-full max-w-[398px] max-h-[88dvh] overflow-y-auto rounded-2xl border p-5 shadow-2xl animate-slide-up ${
          isLight
            ? 'bg-white border-[#E2E4E9] text-[#111827]'
            : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
        }`}
      >
        <div className="flex items-center gap-2.5 mb-2">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: isLight ? '#0D9488' : '#6ED3CF' }}
          />
          <span
            className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
              isLight ? 'text-[#0D9488]' : 'text-[#6ED3CF]'
            }`}
          >
            Voice Setup Required
          </span>
        </div>

        <h2 id="perm-title" className="text-[20px] font-bold leading-snug">
          Enable Hands-Free Voice Check
        </h2>
        <p
          className={`text-[13px] mt-1.5 leading-relaxed ${
            isLight ? 'text-[#4B5563]' : 'text-[#EDEDED]/70'
          }`}
        >
          To detect fatigue hands-free in Chrome or the Android app, Voice Check
          needs permission to hear your voice and speak prompts aloud.
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
              isLight
                ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                : 'bg-[#111113] border-[#26262B]'
            }`}
          >
            <div className="flex flex-col">
              <span className="text-[13px] font-semibold">
                Microphone Access
              </span>
              <span
                className={`text-[11px] ${
                  isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/55'
                }`}
              >
                Hear &ldquo;awake&rdquo;, &ldquo;clear&rdquo;, or vehicle color
              </span>
            </div>
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{
                color:
                  micStatus === 'granted'
                    ? isLight
                      ? '#0D9488'
                      : '#6ED3CF'
                    : isDenied || isUnsupported
                      ? isLight
                        ? '#DC2626'
                        : '#FF7A6E'
                      : isLight
                        ? '#D97706'
                        : '#FFB454',
                backgroundColor:
                  micStatus === 'granted'
                    ? 'rgba(13, 148, 136, 0.14)'
                    : isDenied || isUnsupported
                      ? 'rgba(220, 38, 38, 0.12)'
                      : 'rgba(217, 119, 6, 0.14)',
              }}
            >
              {micStatus === 'granted'
                ? 'Allowed'
                : isDenied
                  ? 'Blocked'
                  : isUnsupported
                    ? 'Unsupported'
                    : 'Needed'}
            </span>
          </div>

          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
              isLight
                ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                : 'bg-[#111113] border-[#26262B]'
            }`}
          >
            <div className="flex flex-col">
              <span className="text-[13px] font-semibold">
                Speaker &amp; Voice Prompts
              </span>
              <span
                className={`text-[11px] ${
                  isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/55'
                }`}
              >
                Speak check-ins &amp; gentle fatigue chime
              </span>
            </div>
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{
                color: audioUnlocked
                  ? isLight
                    ? '#0D9488'
                    : '#6ED3CF'
                  : isLight
                    ? '#D97706'
                    : '#FFB454',
                backgroundColor: audioUnlocked
                  ? 'rgba(13, 148, 136, 0.14)'
                  : 'rgba(217, 119, 6, 0.14)',
              }}
            >
              {audioUnlocked ? 'Ready' : 'Tap to Unlock'}
            </span>
          </div>

          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
              isLight
                ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                : 'bg-[#111113] border-[#26262B]'
            }`}
          >
            <div className="flex flex-col">
              <span className="text-[13px] font-semibold">
                Location (GPS) for Rest Stops
              </span>
              <span
                className={`text-[11px] ${
                  isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/55'
                }`}
              >
                Find nearest rest area on Google Maps
              </span>
            </div>
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{
                color:
                  locationStatus === 'granted'
                    ? isLight
                      ? '#0D9488'
                      : '#6ED3CF'
                    : locationStatus === 'denied' || locationStatus === 'unsupported'
                      ? isLight
                        ? '#DC2626'
                        : '#FF7A6E'
                      : isLight
                        ? '#D97706'
                        : '#FFB454',
                backgroundColor:
                  locationStatus === 'granted'
                    ? 'rgba(13, 148, 136, 0.14)'
                    : locationStatus === 'denied' || locationStatus === 'unsupported'
                      ? 'rgba(220, 38, 38, 0.12)'
                      : 'rgba(217, 119, 6, 0.14)',
              }}
            >
              {locationStatus === 'granted'
                ? 'Allowed'
                : locationStatus === 'denied'
                  ? 'Blocked'
                  : locationStatus === 'unsupported'
                    ? 'Unavailable'
                    : 'Needed'}
            </span>
          </div>
        </div>

        {isDenied && (
          <p className="mt-3 text-[12px] text-[#FF7A6E] bg-[#FF7A6E]/10 border border-[#FF7A6E]/30 rounded-xl px-3 py-2 leading-relaxed">
            Microphone is currently blocked. Allow Microphone in Chrome site
            settings or Android App Permissions, then tap Retry below.
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {!isUnsupported && (
            <button
              type="button"
              disabled={requesting}
              onClick={() => void handleEnable()}
              className={`min-h-[56px] w-full rounded-xl font-bold text-[15px] px-4 flex items-center justify-center gap-2 active:scale-[0.99] transition-transform cursor-pointer disabled:opacity-60 ${
                isLight
                  ? 'bg-[#0D9488] text-white'
                  : 'bg-[#6ED3CF] text-[#0A0A0B]'
              }`}
            >
              <span>
                {requesting
                  ? 'Requesting Permissions...'
                  : isDenied
                    ? 'Retry Microphone & GPS'
                    : 'Allow All Permissions'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onDismiss}
            className={`min-h-[56px] w-full rounded-xl border font-medium text-[14px] px-4 flex items-center justify-center active:scale-[0.99] transition-all cursor-pointer ${
              isLight
                ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#4B5563]'
                : 'bg-[#111113] border-[#26262B] text-[#EDEDED]/80'
            }`}
          >
            {isUnsupported || isDenied
              ? 'Continue with Demo Controls'
              : 'Skip for Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
