let audioCtx: AudioContext | null = null;
let activeChimeStop: (() => void) | null = null;
// Keep a module-level reference so Chrome does not GC the utterance mid-speech
let activeUtterance: SpeechSynthesisUtterance | null = null;

interface NativeAndroidTTS {
  speak: (text: string, utteranceId: string) => void;
  stop: () => void;
}

declare global {
  interface Window {
    AndroidTTS?: NativeAndroidTTS;
    __onNativeTtsDone?: (utteranceId: string) => void;
  }
}

const pendingNativeTts = new Map<string, () => void>();

if (typeof window !== 'undefined') {
  window.__onNativeTtsDone = (utteranceId: string) => {
    const done = pendingNativeTts.get(utteranceId);
    if (done) {
      pendingNativeTts.delete(utteranceId);
      done();
    }
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

/**
 * Unlocks Web Audio & warms up SpeechSynthesis voices on user gesture (START DRIVE).
 */
export async function unlockAudioEngine(): Promise<void> {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    try {
      window.speechSynthesis.resume();
    } catch {
      // Ignore resume errors
    }
  }
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Ignore if browser blocks outside gesture
    }
  }
}

/**
 * Gentle Web Audio chime for High Fatigue:
 * Sine wave sweeping 440Hz -> 880Hz with a 3-second linear fade-in
 * from 0 to 0.15 gain, followed by a smooth 1.2s release. No sudden spike.
 */
export function playGentleFatigueChime(): void {
  stopGentleFatigueChime();

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume();
  }

  const now = ctx.currentTime;
  const fadeInDuration = 3.0;
  const holdDuration = 0.6;
  const fadeOutDuration = 1.2;
  const totalDuration = fadeInDuration + holdDuration + fadeOutDuration;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(440, now);
  osc.frequency.linearRampToValueAtTime(880, now + fadeInDuration);

  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.15, now + fadeInDuration);
  gain.gain.setValueAtTime(0.15, now + fadeInDuration + holdDuration);
  gain.gain.linearRampToValueAtTime(0.0001, now + totalDuration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + totalDuration + 0.05);

  let stopped = false;
  activeChimeStop = () => {
    if (stopped) return;
    stopped = true;
    try {
      const stopAt = ctx.currentTime;
      gain.gain.cancelScheduledValues(stopAt);
      gain.gain.setValueAtTime(gain.gain.value, stopAt);
      gain.gain.linearRampToValueAtTime(0.0001, stopAt + 0.15);
      osc.stop(stopAt + 0.18);
    } catch {
      // Oscillator may already be stopped
    }
  };

  osc.onended = () => {
    stopped = true;
    osc.disconnect();
    gain.disconnect();
    if (activeChimeStop) {
      activeChimeStop = null;
    }
  };
}

export function stopGentleFatigueChime(): void {
  if (activeChimeStop) {
    activeChimeStop();
    activeChimeStop = null;
  }
}

function selectCalmVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  const englishVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith('en')
  );
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  // Prefer local voices first so TTS works reliably offline/without cloud voice stalls
  const localPool = pool.filter((v) => v.localService);
  const searchPool = localPool.length > 0 ? localPool : pool;

  const preferredNames = [
    'samantha',
    'daniel',
    'natural',
    'aria',
    'guy',
    'zira',
    'david',
    'google us english',
  ];
  for (const name of preferredNames) {
    const match = searchPool.find((v) => v.name.toLowerCase().includes(name));
    if (match) return match;
  }

  return searchPool[0] ?? null;
}

export function cancelSpeech(): void {
  activeUtterance = null;
  if (typeof window !== 'undefined' && window.AndroidTTS) {
    try {
      window.AndroidTTS.stop();
    } catch {
      // Ignore native TTS stop errors
    }
  }
  for (const [, done] of pendingNativeTts) {
    done();
  }
  pendingNativeTts.clear();
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speechSynthesis cancel errors
  }
}

/**
 * Speaks a prompt or feedback using native Android TTS when running in the APK,
 * or Web SpeechSynthesis when running in Chrome/desktop browsers.
 */
export function speakCalm(
  text: string,
  options?: { signal?: AbortSignal }
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || options?.signal?.aborted) {
      resolve();
      return;
    }

    // Native Android APK path (Android WebView does not reliably output Web SpeechSynthesis)
    if (window.AndroidTTS) {
      cancelSpeech();
      const utteranceId = `utt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let settled = false;

      const finish = () => {
        if (settled) return;
        settled = true;
        pendingNativeTts.delete(utteranceId);
        window.clearTimeout(fallbackTimer);
        options?.signal?.removeEventListener('abort', onAbort);
        resolve();
      };

      const onAbort = () => {
        cancelSpeech();
        finish();
      };

      options?.signal?.addEventListener('abort', onAbort, { once: true });
      const estimatedMs = Math.max(3000, text.length * 95 + 2000);
      const fallbackTimer = window.setTimeout(finish, estimatedMs);

      pendingNativeTts.set(utteranceId, finish);
      try {
        window.AndroidTTS.speak(text, utteranceId);
      } catch {
        finish();
      }
      return;
    }

    if (!('speechSynthesis' in window)) {
      resolve();
      return;
    }

    cancelSpeech();

    const utterance = new SpeechSynthesisUtterance(text);
    activeUtterance = utterance;

    const voice = selectCalmVoice();
    if (voice) {
      utterance.voice = voice;
    }
    utterance.lang = voice?.lang || 'en-US';
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      window.clearTimeout(fallbackTimer);
      options?.signal?.removeEventListener('abort', onAbort);
      resolve();
    };

    const onAbort = () => {
      cancelSpeech();
      finish();
    };

    options?.signal?.addEventListener('abort', onAbort, { once: true });

    const estimatedMs = Math.max(3200, text.length * 90 + 2000);
    const fallbackTimer = window.setTimeout(finish, estimatedMs);

    utterance.onend = finish;
    utterance.onerror = finish;

    // Wake AudioContext briefly and wait 180ms after cancel() so Chrome never clips the first 1-2 words
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }

    const speakTimer = window.setTimeout(() => {
      if (settled || options?.signal?.aborted) return;
      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }
    }, 180);

    options?.signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(speakTimer);
      },
      { once: true }
    );
  });
}
