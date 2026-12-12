import { useState } from 'react';
import {
  isGoogleOAuthConfigured,
  signInWithRealGoogleOAuth,
} from '../lib/googleOAuth';
import type { UserAccount } from '../lib/userDb';

interface GoogleAuthModalProps {
  isLight: boolean;
  user: UserAccount | null;
  onSignIn: (profile?: {
    googleId?: string;
    username?: string;
    name: string;
    email: string;
    picture?: string;
  }) => void;
  onUpdateUsername: (username: string) => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function GoogleAuthModal({
  isLight,
  user,
  onSignIn,
  onUpdateUsername,
  onSignOut,
  onClose,
}: GoogleAuthModalProps) {
  const [username, setUsername] = useState(user?.username ?? '');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [error, setError] = useState('');
  const oauthReady = isGoogleOAuthConfigured();

  const handleRealOAuth = async () => {
    setError('');
    setLoadingGoogle(true);
    try {
      const profile = await signInWithRealGoogleOAuth();
      onSignIn(profile);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setLoadingGoogle(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Google Account"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-[398px] max-h-[88dvh] overflow-y-auto rounded-2xl border p-5 shadow-2xl animate-slide-up ${
          isLight
            ? 'bg-white border-[#E2E4E9] text-[#111827]'
            : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span className="text-[15px] font-bold">
              {user ? 'Google Account Connected' : 'Sign in with Google'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1 rounded-lg text-[12px] font-semibold border cursor-pointer ${
              isLight
                ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#4B5563]'
                : 'bg-[#111113] border-[#26262B] text-[#EDEDED]/75'
            }`}
          >
            Close
          </button>
        </div>

        {user ? (
          <div className="flex flex-col gap-3">
            <div
              className={`rounded-xl border p-3.5 flex items-center gap-3 ${
                isLight
                  ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                  : 'bg-[#111113] border-[#26262B]'
              }`}
            >
              <div className="w-11 h-11 rounded-full bg-[#6ED3CF]/20 border border-[#6ED3CF]/40 text-[#6ED3CF] font-bold flex items-center justify-center shrink-0">
                {user.photoInitials}
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-bold truncate">{user.name}</div>
                {user.username && (
                  <div className="text-[12px] font-mono text-[#6ED3CF] truncate">
                    @{user.username}
                  </div>
                )}
                <div
                  className={`text-[12px] truncate ${
                    isLight ? 'text-[#6B7280]' : 'text-[#EDEDED]/60'
                  }`}
                >
                  {user.email}
                </div>
              </div>
            </div>

            {/* Edit Username */}
            <div className="flex items-end gap-2">
              <label className="flex-1 flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider opacity-70">
                <span>Driver Username</span>
                <input
                  type="text"
                  placeholder="e.g. nighthawk_99"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={`h-11 rounded-xl border px-3 text-[14px] font-normal focus:outline-none ${
                    isLight
                      ? 'bg-[#F5F6F8] border-[#D1D5DB] text-[#111827]'
                      : 'bg-[#111113] border-[#26262B] text-[#EDEDED]'
                  }`}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!username.trim()) return;
                  onUpdateUsername(username);
                  setSavedNotice(true);
                }}
                className="h-11 px-4 rounded-xl bg-[#6ED3CF] text-[#0A0A0B] font-bold text-[13px] cursor-pointer shrink-0"
              >
                {savedNotice ? 'Saved' : 'Save'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div
                className={`rounded-xl border p-2.5 ${
                  isLight
                    ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                    : 'bg-[#111113] border-[#26262B]'
                }`}
              >
                <div className="text-[18px] font-bold font-mono">{user.totalDrives}</div>
                <div className="text-[10px] uppercase opacity-60">Drives</div>
              </div>
              <div
                className={`rounded-xl border p-2.5 ${
                  isLight
                    ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                    : 'bg-[#111113] border-[#26262B]'
                }`}
              >
                <div className="text-[18px] font-bold font-mono">{user.totalCheckIns}</div>
                <div className="text-[10px] uppercase opacity-60">Checks</div>
              </div>
              <div
                className={`rounded-xl border p-2.5 ${
                  isLight
                    ? 'bg-[#F5F6F8] border-[#E2E4E9]'
                    : 'bg-[#111113] border-[#26262B]'
                }`}
              >
                <div className="text-[18px] font-bold font-mono">{user.xp}</div>
                <div className="text-[10px] uppercase opacity-60">Total XP</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="min-h-[56px] w-full rounded-xl border border-[#FF7A6E]/40 text-[#FF7A6E] font-semibold text-[14px] cursor-pointer active:scale-[0.99] transition-transform"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p
              className={`text-[12px] leading-relaxed ${
                isLight ? 'text-[#4B5563]' : 'text-[#EDEDED]/70'
              }`}
            >
              Sync your daily drive minutes, reaction-time history, and XP to your
              driver profile in the user database.
            </p>

            {oauthReady ? (
              <>
                {error && <p className="text-[12px] text-[#FF7A6E]">{error}</p>}
                <button
                  type="button"
                  disabled={loadingGoogle}
                  onClick={() => void handleRealOAuth()}
                  className={`min-h-[56px] w-full rounded-xl font-bold text-[15px] flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.99] transition-transform disabled:opacity-60 ${
                    isLight
                      ? 'bg-[#111827] text-white'
                      : 'bg-white text-[#0A0A0B]'
                  }`}
                >
                  <span>
                    {loadingGoogle
                      ? 'Connecting to Google...'
                      : 'Continue with Google'}
                  </span>
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider opacity-70">
                    <span>Username (Optional)</span>
                    <input
                      type="text"
                      placeholder="e.g. nighthawk_99"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className={`h-11 rounded-xl border px-3 text-[14px] font-normal focus:outline-none ${
                        isLight
                          ? 'bg-[#F5F6F8] border-[#D1D5DB] text-[#111827]'
                          : 'bg-[#111113] border-[#26262B] text-[#EDEDED]'
                      }`}
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider opacity-70">
                    <span>Driver Name</span>
                    <input
                      type="text"
                      placeholder="e.g. Mukunth S.K"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={`h-11 rounded-xl border px-3 text-[14px] font-normal focus:outline-none ${
                        isLight
                          ? 'bg-[#F5F6F8] border-[#D1D5DB] text-[#111827]'
                          : 'bg-[#111113] border-[#26262B] text-[#EDEDED]'
                      }`}
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider opacity-70">
                    <span>Google Email</span>
                    <input
                      type="email"
                      placeholder="e.g. yourname@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`h-11 rounded-xl border px-3 text-[14px] font-normal focus:outline-none ${
                        isLight
                          ? 'bg-[#F5F6F8] border-[#D1D5DB] text-[#111827]'
                          : 'bg-[#111113] border-[#26262B] text-[#EDEDED]'
                      }`}
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!name.trim() || !email.includes('@')) return;
                    onSignIn({
                      username: username.trim() || undefined,
                      name,
                      email,
                    });
                    onClose();
                  }}
                  className={`min-h-[56px] w-full rounded-xl font-bold text-[15px] flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.99] transition-transform ${
                    isLight
                      ? 'bg-[#111827] text-white'
                      : 'bg-white text-[#0A0A0B]'
                  }`}
                >
                  <span>Continue with Google</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
