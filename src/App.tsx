import { useEffect, useState } from 'react';
import { CountdownRing } from './components/CountdownRing';
import { DemoControlsDrawer } from './components/DemoControlsDrawer';
import { GamifiedHud } from './components/GamifiedHud';
import { GoogleAuthModal } from './components/GoogleAuthModal';
import { ParticleField } from './components/ParticleField';
import { PermissionModal } from './components/PermissionModal';
import { ReactionTrendCard } from './components/ReactionTrendCard';
import { RestStopCard } from './components/RestStopCard';
import { SplashScreen } from './components/SplashScreen';
import { UsageDatabaseModal } from './components/UsageDatabaseModal';
import { WelcomeAuthModal } from './components/WelcomeAuthModal';
import { useVoiceCheck } from './hooks/useVoiceCheck';
import { computeGamifiedStats, getStateTheme } from './lib/fatigue';
import {
  getActiveUser,
  signInWithGoogleProfile,
  signOutUser,
  updateAccountUsername,
  type UserAccount,
} from './lib/userDb';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const {
    mode,
    customSeconds,
    phase,
    secondsRemaining,
    totalIntervalSeconds,
    currentState,
    history,
    avgReactionMs,
    lastCheck,
    trend,
    activePrompt,
    liveReactionMs,
    liveMicLevel,
    showRestStop,
    nearestRestStop,
    loadingRestStop,
    speechSupported,
    micPermissionDenied,
    micStatus,
    locationStatus,
    audioUnlocked,
    requestAllPermissions,
    setMode,
    setCustomSeconds,
    startDrive,
    pauseDrive,
    resumeDrive,
    endDrive,
    dismissRestStopAndResume,
    triggerCheckInNow,
    simulateReply,
    resetSession,
  } = useVoiceCheck();

  const [showSplash, setShowSplash] = useState(true);
  const [isLight, setIsLight] = useState<boolean>(() => {
    try {
      return localStorage.getItem('voicecheck_theme') === 'light';
    } catch {
      return false;
    }
  });
  const [christmasMode, setChristmasMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('voicecheck_christmas') !== 'false';
    } catch {
      return true;
    }
  });
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [hasDismissedSetup, setHasDismissedSetup] = useState(false);
  const [activeUser, setActiveUser] = useState<UserAccount | null>(() =>
    getActiveUser()
  );
  const [authMode, setAuthMode] = useState<'google' | 'local' | null>(() =>
    getActiveUser() ? 'google' : null
  );
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showUsageModal, setShowUsageModal] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const isGoogleUser = authMode === 'google' && activeUser !== null;

  // Keep activeUser synced when history updates
  useEffect(() => {
    const u = getActiveUser();
    setActiveUser(u);
    if (u) setAuthMode('google');
  }, [history.length, phase]);

  const toggleTheme = () => {
    if (!isGoogleUser) {
      setShowAuthModal(true);
      return;
    }
    setIsLight((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('voicecheck_theme', next ? 'light' : 'dark');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const toggleChristmasMode = () => {
    setChristmasMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('voicecheck_christmas', next ? 'true' : 'false');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  // Show permission setup popup after splash screen and auth mode choice
  useEffect(() => {
    if (showSplash || authMode === null || hasDismissedSetup) return;
    if (micStatus === 'checking' || locationStatus === 'checking') return;
    if (micStatus !== 'granted' || locationStatus !== 'granted' || !audioUnlocked) {
      setShowPermissionModal(true);
    }
  }, [showSplash, authMode, micStatus, locationStatus, audioUnlocked, hasDismissedSetup]);

  const handleDismissModal = () => {
    setHasDismissedSetup(true);
    setShowPermissionModal(false);
  };

  const isIdle = phase === 'idle';
  const isPaused = phase === 'paused';
  const theme = getStateTheme(currentState, isLight);
  const gamifiedStats = computeGamifiedStats(history);

  return (
    <div
      className={`relative h-[100dvh] w-full flex justify-center overflow-hidden transition-colors duration-300 ${
        isLight
          ? 'bg-[#F5F6F8] text-[#111827]'
          : 'bg-[#0A0A0B] text-[#EDEDED]'
      }`}
    >
      {/* Antigravity-inspired interactive particle & snowfall field */}
      <ParticleField
        currentState={currentState}
        isLight={isLight}
        isActiveDrive={!isIdle && !isPaused}
        christmasMode={christmasMode}
      />

      {/* Subtle immersive cockpit & optional Christmas aurora glow */}
      <div
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background: christmasMode
            ? `radial-gradient(circle at 20% 12%, rgba(239,68,68,0.12) 0%, transparent 45%), radial-gradient(circle at 82% 16%, rgba(16,185,129,0.14) 0%, transparent 45%), radial-gradient(circle at 50% 38%, ${theme.bgSoft} 0%, transparent 62%)`
            : isLight
              ? `radial-gradient(circle at 50% 36%, ${theme.bgSoft} 0%, rgba(245,246,248,0) 62%)`
              : `radial-gradient(circle at 50% 36%, ${theme.bgSoft} 0%, rgba(10,10,11,0) 62%)`,
        }}
      />

      {/* Centered mobile shell: scrollable cockpit + non-overlapping bottom dock */}
      <div className="relative z-10 w-full max-w-[430px] h-full flex flex-col">
        <main className="flex-1 min-h-0 overflow-y-auto px-4 safe-top pb-3 flex flex-col justify-between gap-3">
          {/* Top Bar + Mode Switcher */}
          <header className="flex flex-col gap-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[14px] font-bold tracking-[0.18em] shrink-0">
                  VOICE CHECK
                </span>
                {installPrompt && (
                  <button
                    type="button"
                    onClick={() => void handleInstallApp()}
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold uppercase tracking-wider cursor-pointer transition-colors shrink-0 ${
                      isLight
                        ? 'bg-[#0D9488]/10 border-[#0D9488]/35 text-[#0D9488]'
                        : 'bg-[#6ED3CF]/15 border-[#6ED3CF]/40 text-[#6ED3CF]'
                    }`}
                  >
                    Install
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={toggleChristmasMode}
                  aria-label={christmasMode ? 'Turn off Christmas mood' : 'Turn on Christmas mood'}
                  title={christmasMode ? 'Christmas Mood: ON (Tap to turn off)' : 'Christmas Mood: OFF'}
                  className={`h-8 px-2 rounded-full border text-[12px] flex items-center justify-center cursor-pointer transition-all active:scale-95 ${
                    christmasMode
                      ? 'bg-[#10B981]/15 border-[#10B981]/45 text-[#34D399]'
                      : isLight
                        ? 'bg-white border-[#E2E4E9] text-[#6B7280]'
                        : 'bg-[#111113] border-[#26262B] text-[#EDEDED]/55'
                  }`}
                >
                  <span aria-hidden="true">{christmasMode ? '🎄' : '❄️'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    isGoogleUser ? setShowUsageModal(true) : setShowAuthModal(true)
                  }
                  aria-label="Daily usage history"
                  title={isGoogleUser ? 'My Usage by Date' : 'Sign in with Google for Usage History'}
                  className={`h-8 px-2 rounded-full border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-white border-[#E2E4E9] text-[#111827]'
                      : 'bg-[#111113] border-[#26262B] text-[#EDEDED]'
                  }`}
                >
                  <span>{isGoogleUser ? 'History' : '🔒 History'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  aria-label={activeUser ? `Account: ${activeUser.name}` : 'Google Sign-In'}
                  title={activeUser ? activeUser.name : 'Sign in with Google'}
                  className={`h-8 px-2 rounded-full border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    activeUser
                      ? isLight
                        ? 'bg-[#0D9488]/10 border-[#0D9488]/35 text-[#0D9488]'
                        : 'bg-[#6ED3CF]/15 border-[#6ED3CF]/40 text-[#6ED3CF]'
                      : isLight
                        ? 'bg-white border-[#E2E4E9] text-[#374151]'
                        : 'bg-[#111113] border-[#26262B] text-[#EDEDED]/85'
                  }`}
                >
                  <span>
                    {activeUser
                      ? activeUser.username
                        ? `@${activeUser.username}`
                        : activeUser.photoInitials
                      : 'Guest'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPermissionModal(true)}
                  aria-label="Voice and mic settings"
                  title="Voice & Mic Setup"
                  className={`h-8 w-8 rounded-full border text-[11px] font-medium flex items-center justify-center cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-white border-[#E2E4E9] text-[#374151]'
                      : 'bg-[#111113] border-[#26262B] text-[#EDEDED]/80'
                  }`}
                >
                  <svg
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: isLight ? '#0D9488' : '#6ED3CF' }}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
                  title={isLight ? 'Dark Mode' : 'Light Mode'}
                  className={`h-8 w-8 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-white border-[#E2E4E9] text-[#111827]'
                      : 'bg-[#111113] border-[#26262B] text-[#EDEDED]'
                  }`}
                >
                  {isLight ? (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="5" />
                      <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Gamified Driver Focus & XP HUD (Full Access with Google) */}
            {isGoogleUser ? (
              <GamifiedHud
                stats={gamifiedStats}
                isLight={isLight}
                christmasMode={christmasMode}
                username={activeUser?.username}
              />
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="w-full rounded-2xl border border-[#26262B] bg-[#111113]/90 px-3.5 py-2.5 flex items-center justify-between text-left cursor-pointer hover:border-[#6ED3CF]/40 transition-colors"
              >
                <div className="flex flex-col">
                  <span className="text-[12px] font-semibold text-[#EDEDED]">
                    One-Time Local Session
                  </span>
                  <span className="text-[11px] text-[#EDEDED]/55">
                    Sign in with Google to unlock XP, Custom Timer &amp; Daily Logs
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[#6ED3CF] shrink-0">
                  Unlock
                </span>
              </button>
            )}

            {/* Mode Toggle: Demo 15s | Highway 5m | Custom */}
            <div
              role="group"
              aria-label="Drive mode"
              className={`grid grid-cols-3 gap-1.5 p-1 rounded-2xl border ${
                isLight
                  ? 'bg-[#EAECEF] border-[#E2E4E9]'
                  : 'bg-[#111113] border-[#26262B]'
              }`}
            >
              <button
                type="button"
                onClick={() => setMode('demo')}
                className={`min-h-[56px] rounded-xl px-1.5 text-[12px] font-semibold transition-all cursor-pointer flex flex-col items-center justify-center ${
                  mode === 'demo'
                    ? isLight
                      ? 'bg-white text-[#111827] border border-[#D1D5DB] shadow-xs'
                      : 'bg-[#1A1A1E] text-[#EDEDED] border border-[#26262B] shadow-sm'
                    : isLight
                      ? 'text-[#6B7280] border border-transparent'
                      : 'text-[#EDEDED]/55 border border-transparent'
                }`}
              >
                <span>Demo</span>
                <span
                  className="text-[11px] font-mono"
                  style={{ color: isLight ? '#0D9488' : '#6ED3CF' }}
                >
                  15s
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMode('highway')}
                className={`min-h-[56px] rounded-xl px-1.5 text-[12px] font-semibold transition-all cursor-pointer flex flex-col items-center justify-center ${
                  mode === 'highway'
                    ? isLight
                      ? 'bg-white text-[#111827] border border-[#D1D5DB] shadow-xs'
                      : 'bg-[#1A1A1E] text-[#EDEDED] border border-[#26262B] shadow-sm'
                    : isLight
                      ? 'text-[#6B7280] border border-transparent'
                      : 'text-[#EDEDED]/55 border border-transparent'
                }`}
              >
                <span>Highway</span>
                <span
                  className="text-[11px] font-mono"
                  style={{ color: isLight ? '#0D9488' : '#6ED3CF' }}
                >
                  5 min
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isGoogleUser) {
                    setShowAuthModal(true);
                    return;
                  }
                  setMode('custom');
                }}
                className={`min-h-[56px] rounded-xl px-1.5 text-[12px] font-semibold transition-all cursor-pointer flex flex-col items-center justify-center ${
                  mode === 'custom'
                    ? isLight
                      ? 'bg-white text-[#111827] border border-[#D1D5DB] shadow-xs'
                      : 'bg-[#1A1A1E] text-[#EDEDED] border border-[#26262B] shadow-sm'
                    : isLight
                      ? 'text-[#6B7280] border border-transparent'
                      : 'text-[#EDEDED]/55 border border-transparent'
                }`}
              >
                <span>{isGoogleUser ? 'Custom' : '🔒 Custom'}</span>
                <span
                  className="text-[11px] font-mono"
                  style={{ color: isLight ? '#0D9488' : '#6ED3CF' }}
                >
                  {isGoogleUser ? `${customSeconds}s` : 'Google'}
                </span>
              </button>
            </div>

            {/* Custom Interval Setter when Custom Mode is active */}
            {mode === 'custom' && (
              <div
                className={`rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 ${
                  isLight
                    ? 'bg-white border-[#E2E4E9]'
                    : 'bg-[#111113] border-[#26262B]'
                }`}
              >
                <span className="text-[11px] font-semibold uppercase tracking-wider opacity-70 shrink-0">
                  Set Sec
                </span>
                <div className="flex items-center gap-1.5">
                  {[20, 45, 90, 180].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCustomSeconds(preset)}
                      className={`h-8 px-2 rounded-lg text-[11px] font-mono font-semibold border cursor-pointer ${
                        customSeconds === preset
                          ? isLight
                            ? 'bg-[#0D9488] text-white border-transparent'
                            : 'bg-[#6ED3CF] text-[#0A0A0B] border-transparent'
                          : isLight
                            ? 'bg-[#F5F6F8] border-[#E2E4E9] text-[#374151]'
                            : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]/75'
                      }`}
                    >
                      {preset >= 60 ? `${preset / 60}m` : `${preset}s`}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={5}
                    max={3600}
                    aria-label="Custom check-in seconds"
                    value={customSeconds}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val) && val > 0) {
                        setCustomSeconds(val);
                      }
                    }}
                    className={`w-16 h-8 rounded-lg border px-2 text-center font-mono text-[12px] font-bold focus:outline-none ${
                      isLight
                        ? 'bg-[#F5F6F8] border-[#D1D5DB] text-[#111827]'
                        : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
                    }`}
                  />
                </div>
              </div>
            )}

            {(!speechSupported || micPermissionDenied) && (
              <button
                type="button"
                onClick={() => setShowPermissionModal(true)}
                className={`px-3 py-1.5 rounded-xl border text-[12px] text-center font-medium cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-[#FFFBEB] border-[#D97706]/40 text-[#B45309]'
                    : 'bg-[#1A1A1E] border-[#FFB454]/35 text-[#FFB454]'
                }`}
              >
                {micPermissionDenied
                  ? 'Mic permission needed — Tap to allow or use Demo Controls.'
                  : 'Voice not supported — Demo Controls active.'}
              </button>
            )}
          </header>

          {/* Center: Countdown Ring & Alertness State */}
          <section className="flex-1 flex items-center justify-center shrink-0 py-1">
            <CountdownRing
              secondsRemaining={secondsRemaining}
              totalSeconds={totalIntervalSeconds}
              currentState={currentState}
              phase={phase}
              activePrompt={activePrompt}
              liveReactionMs={liveReactionMs}
              liveMicLevel={liveMicLevel}
              lastCheck={lastCheck}
              isLight={isLight}
              onRingTap={() => void triggerCheckInNow()}
            />
          </section>

          {/* Bottom Stack: Trend Card + Rest Stop / Drive Action Buttons */}
          <section className="flex flex-col gap-2.5 shrink-0">
            {showRestStop ? (
              <RestStopCard
                isLight={isLight}
                restStop={nearestRestStop}
                loading={loadingRestStop}
                onResume={() => void dismissRestStopAndResume()}
              />
            ) : (
              <ReactionTrendCard
                history={history}
                avgReactionMs={avgReactionMs}
                lastCheck={lastCheck}
                trend={trend}
                isLight={isLight}
              />
            )}

            {isIdle ? (
              <button
                type="button"
                onClick={() => void startDrive()}
                className={`min-h-[56px] w-full rounded-2xl font-bold text-[16px] tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.99] transition-transform cursor-pointer shadow-lg ${
                  isLight
                    ? 'bg-[#0D9488] text-white shadow-[#0D9488]/20'
                    : 'bg-[#6ED3CF] text-[#0A0A0B] shadow-[#6ED3CF]/10'
                }`}
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <polygon points="6 4 20 12 6 20 6 4" />
                </svg>
                <span>START DRIVE</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {isPaused ? (
                  <button
                    type="button"
                    onClick={() => void resumeDrive()}
                    className={`min-h-[56px] rounded-2xl font-bold text-[15px] tracking-wide flex items-center justify-center gap-2 active:scale-[0.99] transition-transform cursor-pointer ${
                      isLight
                        ? 'bg-[#0D9488] text-white'
                        : 'bg-[#6ED3CF] text-[#0A0A0B]'
                    }`}
                  >
                    <span>RESUME</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={pauseDrive}
                    className={`min-h-[56px] rounded-2xl border font-semibold text-[15px] tracking-wide flex items-center justify-center gap-2 active:scale-[0.99] transition-all cursor-pointer ${
                      isLight
                        ? 'bg-white border-[#D1D5DB] text-[#111827]'
                        : 'bg-[#1A1A1E] border-[#26262B] text-[#EDEDED]'
                    }`}
                  >
                    <span>PAUSE</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={endDrive}
                  className={`min-h-[56px] rounded-2xl border font-semibold text-[15px] tracking-wide flex items-center justify-center gap-2 active:scale-[0.99] transition-all cursor-pointer ${
                    isLight
                      ? 'bg-white border-[#DC2626]/35 text-[#DC2626]'
                      : 'bg-[#111113] border-[#26262B] text-[#FF7A6E]'
                  }`}
                >
                  <span>END DRIVE</span>
                </button>
              </div>
            )}
          </section>
        </main>

        {/* Non-overlapping Docked Demo Controls Bar */}
        <DemoControlsDrawer
          isLight={isLight}
          onTriggerNow={() => void triggerCheckInNow()}
          onSimulateFast={() => void simulateReply(1400)}
          onSimulateSlow={() => void simulateReply(4600)}
          onSimulateMissed={() => void simulateReply(null)}
          onReset={resetSession}
        />
      </div>

      {showSplash && (
        <SplashScreen
          isLight={isLight}
          onComplete={() => setShowSplash(false)}
        />
      )}

      {!showSplash && authMode === null && (
        <WelcomeAuthModal
          isLight={isLight}
          onContinueGoogle={(profile) => {
            const signed = signInWithGoogleProfile(profile);
            setActiveUser(signed);
            setAuthMode('google');
          }}
          onStayLocal={() => {
            signOutUser();
            setActiveUser(null);
            setIsLight(false);
            setAuthMode('local');
          }}
        />
      )}

      {showPermissionModal && !showSplash && authMode !== null && (
        <PermissionModal
          isLight={isLight}
          micStatus={micStatus}
          locationStatus={locationStatus}
          audioUnlocked={audioUnlocked}
          onAllowAll={requestAllPermissions}
          onDismiss={handleDismissModal}
        />
      )}

      {showAuthModal && (
        <GoogleAuthModal
          isLight={isLight}
          user={activeUser}
          onSignIn={(profile) => {
            const signed = signInWithGoogleProfile(profile);
            setActiveUser(signed);
            setAuthMode('google');
          }}
          onUpdateUsername={(newName) => {
            const updated = updateAccountUsername(newName);
            if (updated) setActiveUser(updated);
          }}
          onSignOut={() => {
            signOutUser();
            setActiveUser(null);
            setIsLight(false);
            if (mode === 'custom') setMode('demo');
            setAuthMode('local');
          }}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {showUsageModal && (
        <UsageDatabaseModal
          isLight={isLight}
          user={activeUser}
          onOpenAuth={() => setShowAuthModal(true)}
          onClose={() => setShowUsageModal(false)}
        />
      )}
    </div>
  );
}

export default App;
