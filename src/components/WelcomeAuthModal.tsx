import { useState } from 'react';
import {
  isGoogleOAuthConfigured,
  signInWithRealGoogleOAuth,
} from '../lib/googleOAuth';

interface WelcomeAuthModalProps {
  isLight: boolean;
  onContinueGoogle: (profile: {
    googleId?: string;
    username?: string;
    name: string;
    email: string;
    picture?: string;
  }) => void;
  onStayLocal: () => void;
}

export function WelcomeAuthModal({
  isLight,
  onContinueGoogle,
  onStayLocal,
}: WelcomeAuthModalProps) {
  const [showGoogleForm, setShowGoogleForm] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const oauthReady = isGoogleOAuthConfigured();

  const handleGoogleClick = async () => {
    setError('');
    if (oauthReady) {
      setLoadingGoogle(true);
      try {
        const profile = await signInWithRealGoogleOAuth();
        onContinueGoogle({
          ...profile,
          username: username.trim() || undefined,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Google Sign-In failed.'
        );
      } finally {
        setLoadingGoogle(false);
      }
      return;
    }
    setShowGoogleForm(true);
  };

  const handleGoogleSubmit = () => {
    const trimmedEmail = email.trim();
    const trimmedName = name.trim();
    if (!trimmedName || !trimmedEmail.includes('@')) {
      setError('Enter your name and a valid Google email to continue.');
      return;
    }
    onContinueGoogle({
      username: username.trim() || undefined,
      name: trimmedName,
      email: trimmedEmail,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose how to use Voice Check"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-4"
    >
      <div
        className={`w-full max-w-[400px] max-h-[90dvh] overflow-y-auto rounded-3xl border p-5 shadow-2xl animate-slide-up ${
          isLight
            ? 'bg-white border-[#E2E4E9] text-[#111827]'
            : 'bg-[#111113] border-[#26262B] text-[#EDEDED]'
        }`}
      >
        <div className="flex items-center gap-2 mb-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#6ED3CF]" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6ED3CF]">
            Welcome to Voice Check
          </span>
        </div>

        <h2 className="text-[22px] font-bold leading-snug">
          Choose Your Mode
        </h2>
        <p
          className={`text-[13px] mt-1 leading-relaxed ${
            isLight ? 'text-[#4B5563]' : 'text-[#EDEDED]/70'
          }`}
        >
          Sign in with Google to unlock all features and save daily drive logs,
          or stay local for a one-time session.
        </p>

        {!showGoogleForm ? (
          <div className="mt-4 flex flex-col gap-3">
            {/* Google Option (Full Access) */}
            <div
              className={`rounded-2xl border p-3.5 ${
                isLight
                  ? 'bg-[#F0FDFA] border-[#0D9488]/40'
                  : 'bg-[#1A1A1E] border-[#6ED3CF]/40'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[14px] font-bold">Continue with Google</span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#6ED3CF]/20 text-[#6ED3CF]">
                  Full Access
                </span>
              </div>
              <ul
                className={`text-[12px] space-y-1 mb-3 ${
                  isLight ? 'text-[#374151]' : 'text-[#EDEDED]/75'
                }`}
              >
                <li>• Daily usage tracking by date &amp; cloud DB sync</li>
                <li>• Custom check-in timer &amp; Light/Dark themes</li>
                <li>• Driver Ranks, Focus Score &amp; XP Streaks</li>
              </ul>
              <button
                type="button"
                disabled={loadingGoogle}
                onClick={() => void handleGoogleClick()}
                className={`min-h-[52px] w-full rounded-xl font-bold text-[14px] flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.99] transition-transform disabled:opacity-60 ${
                  isLight
                    ? 'bg-[#111827] text-white'
                    : 'bg-white text-[#0A0A0B]'
                }`}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
                </svg>
                <span>
                  {loadingGoogle
                    ? 'Connecting to Google...'
                    : 'Continue with Google'}
                </span>
              </button>
              {error && (
                <div className="mt-2 flex flex-col gap-1">
                  <p className="text-[12px] text-[#FF7A6E]">{error}</p>
                  <button
                    type="button"
                    onClick={() => setShowGoogleForm(true)}
                    className="text-[11px] font-semibold text-[#6ED3CF] underline text-left cursor-pointer"
                  >
                    Popup blocked? Use email sign-in fallback
                  </button>
                </div>
              )}
            </div>

            {/* Stay Local Option (One-Time Only) */}
            <button
              type="button"
              onClick={onStayLocal}
              className={`min-h-[56px] w-full rounded-2xl border px-4 py-3 text-left flex flex-col gap-0.5 cursor-pointer active:scale-[0.99] transition-all ${
                isLight
                  ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#111827]'
                  : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[14px] font-semibold">
                  Stay Local (One-Time Session)
                </span>
                <span className="text-[11px] opacity-60">Basic</span>
              </div>
              <span className="text-[11px] opacity-65">
                Data clears on close • Core safety check-ins only
              </span>
            </button>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider opacity-70">
              <span>Username (Optional)</span>
              <input
                type="text"
                placeholder="e.g. nighthawk_99"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                }}
                className={`h-11 rounded-xl border px-3 text-[14px] font-normal focus:outline-none ${
                  isLight
                    ? 'bg-[#F5F6F8] border-[#D1D5DB] text-[#111827]'
                    : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
                }`}
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider opacity-70">
              <span>Your Name</span>
              <input
                type="text"
                placeholder="e.g. Mukunth S.K"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                className={`h-11 rounded-xl border px-3 text-[14px] font-normal focus:outline-none ${
                  isLight
                    ? 'bg-[#F5F6F8] border-[#D1D5DB] text-[#111827]'
                    : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
                }`}
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider opacity-70">
              <span>Google Email</span>
              <input
                type="email"
                placeholder="e.g. yourname@gmail.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                className={`h-11 rounded-xl border px-3 text-[14px] font-normal focus:outline-none ${
                  isLight
                    ? 'bg-[#F5F6F8] border-[#D1D5DB] text-[#111827]'
                    : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
                }`}
              />
            </label>

            {error && <p className="text-[12px] text-[#FF7A6E]">{error}</p>}

            <button
              type="button"
              onClick={handleGoogleSubmit}
              className={`min-h-[52px] w-full rounded-xl font-bold text-[14px] cursor-pointer ${
                isLight
                  ? 'bg-[#0D9488] text-white'
                  : 'bg-[#6ED3CF] text-[#0A0A0B]'
              }`}
            >
              Sign In &amp; Unlock All Features
            </button>

            <button
              type="button"
              onClick={() => setShowGoogleForm(false)}
              className="text-[12px] opacity-65 py-1 cursor-pointer"
            >
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
