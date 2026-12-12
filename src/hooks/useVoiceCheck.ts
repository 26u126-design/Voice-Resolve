import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  cancelSpeech,
  playGentleFatigueChime,
  speakCalm,
  stopGentleFatigueChime,
  unlockAudioEngine,
} from '../lib/audio';
import {
  CHECK_IN_PROMPTS,
  MODE_INTERVALS_SEC,
  RESPONSE_TIMEOUT_MS,
  classifyReaction,
  computeAlertnessTrend,
  computeAverageReactionMs,
  normalizeVoiceTranscript,
  type CheckInPhase,
  type CheckInRecord,
  type DriveMode,
  type FatigueState,
  type TrendSummary,
} from '../lib/fatigue';
import {
  recordCheckInToUserDb,
  recordDriveStartedInDb,
} from '../lib/userDb';
import {
  findNearestRestStop,
  getFallbackRestStop,
  type RestStopInfo,
} from '../lib/restStops';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
  length: number;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

async function requestMicPermission(): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    return true;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch {
    return false;
  }
}

function requestLocationPermission(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => resolve(true),
      () => resolve(false),
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  });
}

export type MicPermissionStatus =
  | 'checking'
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported';

export interface UseVoiceCheckReturn {
  mode: DriveMode;
  customSeconds: number;
  phase: CheckInPhase;
  secondsRemaining: number;
  totalIntervalSeconds: number;
  currentState: FatigueState;
  history: CheckInRecord[];
  avgReactionMs: number | null;
  lastCheck: CheckInRecord | null;
  trend: TrendSummary;
  activePrompt: string | null;
  liveReactionMs: number | null;
  liveMicLevel: number;
  showRestStop: boolean;
  nearestRestStop: RestStopInfo;
  loadingRestStop: boolean;
  speechSupported: boolean;
  micPermissionDenied: boolean;
  micStatus: MicPermissionStatus;
  locationStatus: MicPermissionStatus;
  audioUnlocked: boolean;
  requestAllPermissions: () => Promise<boolean>;
  setMode: (nextMode: DriveMode) => void;
  setCustomSeconds: (seconds: number) => void;
  startDrive: () => Promise<void>;
  pauseDrive: () => void;
  resumeDrive: () => Promise<void>;
  endDrive: () => void;
  dismissRestStopAndResume: () => Promise<void>;
  triggerCheckInNow: () => Promise<void>;
  simulateReply: (reactionMs: number | null) => Promise<void>;
  resetSession: () => void;
}

export function useVoiceCheck(): UseVoiceCheckReturn {
  const [mode, setModeState] = useState<DriveMode>('demo');
  const [customSeconds, setCustomSecondsState] = useState<number>(
    MODE_INTERVALS_SEC.custom
  );
  const [phase, setPhase] = useState<CheckInPhase>('idle');
  const [secondsRemaining, setSecondsRemaining] = useState<number>(
    MODE_INTERVALS_SEC.demo
  );
  const [currentState, setCurrentState] = useState<FatigueState>('ALERT');
  const [history, setHistory] = useState<CheckInRecord[]>([]);
  const [activePrompt, setActivePrompt] = useState<string | null>(null);
  const [liveReactionMs, setLiveReactionMs] = useState<number | null>(null);
  const [liveMicLevel, setLiveMicLevel] = useState<number>(0);
  const [showRestStop, setShowRestStop] = useState<boolean>(false);
  const [nearestRestStop, setNearestRestStop] = useState<RestStopInfo>(() =>
    getFallbackRestStop()
  );
  const [loadingRestStop, setLoadingRestStop] = useState<boolean>(false);
  const [micPermissionDenied, setMicPermissionDenied] =
    useState<boolean>(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);

  const speechSupported = useMemo(() => getSpeechRecognitionCtor() !== null, []);
  const [micStatus, setMicStatus] = useState<MicPermissionStatus>(() =>
    getSpeechRecognitionCtor() ? 'checking' : 'unsupported'
  );
  const [locationStatus, setLocationStatus] = useState<MicPermissionStatus>(() =>
    typeof navigator !== 'undefined' && 'geolocation' in navigator
      ? 'checking'
      : 'unsupported'
  );
  const totalIntervalSeconds =
    mode === 'custom' ? customSeconds : MODE_INTERVALS_SEC[mode];

  const promptIndexRef = useRef<number>(0);
  const phaseRef = useRef<CheckInPhase>(phase);
  const modeRef = useRef<DriveMode>(mode);
  const customSecondsRef = useRef<number>(customSeconds);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listenTimerRef = useRef<number | null>(null);
  const checkInLockRef = useRef<boolean>(false);

  phaseRef.current = phase;
  modeRef.current = mode;
  customSecondsRef.current = customSeconds;

  const getActiveIntervalSec = () =>
    modeRef.current === 'custom'
      ? customSecondsRef.current
      : MODE_INTERVALS_SEC[modeRef.current];

  const cleanupActiveCheckIn = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (listenTimerRef.current !== null) {
      window.clearInterval(listenTimerRef.current);
      listenTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    cancelSpeech();
    checkInLockRef.current = false;
    setActivePrompt(null);
    setLiveReactionMs(null);
    setLiveMicLevel(0);
  }, []);

  const applyFatigueOutcome = useCallback(
    async (
      reactionMs: number | null,
      prompt: string,
      options?: {
        transcript?: string;
        detectedColor?: string | null;
        simulated?: boolean;
        signal?: AbortSignal;
      }
    ) => {
      const nextState = classifyReaction(reactionMs);
      const record: CheckInRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        reactionMs,
        state: nextState,
        prompt,
        transcript: options?.transcript,
        simulated: options?.simulated,
      };

      setHistory((prev) => [...prev, record]);
      setCurrentState(nextState);
      recordCheckInToUserDb(record);

      if (nextState === 'ALERT') {
        setShowRestStop(false);
        const ack = options?.detectedColor
          ? `Noted, ${options.detectedColor}.`
          : 'Noted.';
        await speakCalm(ack, { signal: options?.signal });
      } else if (nextState === 'SLOWING DOWN') {
        setShowRestStop(false);
        await speakCalm(
          'Your response is slowing down. Consider taking a break soon.',
          { signal: options?.signal }
        );
      } else {
        setShowRestStop(true);
        setLoadingRestStop(true);
        playGentleFatigueChime();

        const stopPromise = findNearestRestStop().then((info) => {
          setNearestRestStop(info);
          setLoadingRestStop(false);
          return info;
        });

        await speakCalm(
          'High fatigue detected. Finding the nearest rest stop on Google Maps.',
          { signal: options?.signal }
        );

        const stopInfo = await stopPromise;
        if (!options?.signal?.aborted && stopInfo.distanceKm !== null) {
          await speakCalm(
            `Nearest rest stop is ${stopInfo.name}, ${stopInfo.distanceKm} kilometers ahead.`,
            { signal: options?.signal }
          );
        }
      }
    },
    []
  );

  const listenForVoiceResponse = useCallback(
    (
      signal: AbortSignal,
      isColorPrompt: boolean
    ): Promise<{
      reactionMs: number | null;
      transcript?: string;
      detectedColor?: string | null;
    }> => {
      return new Promise((resolve) => {
        if (signal.aborted) {
          resolve({ reactionMs: null });
          return;
        }

        const Ctor = getSpeechRecognitionCtor();
        const startTime = performance.now();
        let settled = false;
        let vadStream: MediaStream | null = null;
        let vadCtx: AudioContext | null = null;
        let vadRaf = 0;
        let srFailedOrUnsupported = !Ctor;
        let srRestarts = 0;

        const stopVad = () => {
          if (vadRaf) {
            window.cancelAnimationFrame(vadRaf);
            vadRaf = 0;
          }
          if (vadStream) {
            vadStream.getTracks().forEach((t) => t.stop());
            vadStream = null;
          }
          if (vadCtx) {
            void vadCtx.close().catch(() => {});
            vadCtx = null;
          }
          setLiveMicLevel(0);
        };

        const finish = (
          reactionMs: number | null,
          transcript?: string,
          detectedColor?: string | null
        ) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          if (listenTimerRef.current !== null) {
            window.clearInterval(listenTimerRef.current);
            listenTimerRef.current = null;
          }
          signal.removeEventListener('abort', onAbort);
          stopVad();
          if (recognitionRef.current) {
            try {
              recognitionRef.current.onresult = null;
              recognitionRef.current.onerror = null;
              recognitionRef.current.onend = null;
              recognitionRef.current.stop();
            } catch {
              // Ignore stop errors
            }
            recognitionRef.current = null;
          }
          resolve({ reactionMs, transcript, detectedColor });
        };

        const onAbort = () => {
          finish(null);
        };
        signal.addEventListener('abort', onAbort, { once: true });

        listenTimerRef.current = window.setInterval(() => {
          setLiveReactionMs(Math.round(performance.now() - startTime));
        }, 100);

        const timeoutId = window.setTimeout(() => {
          finish(null);
        }, RESPONSE_TIMEOUT_MS);

        // Start local Web Audio Mic VAD (gives live meter + catches voice if SpeechRecognition stalls/fails on laptop)
        if (
          typeof navigator !== 'undefined' &&
          navigator.mediaDevices &&
          typeof navigator.mediaDevices.getUserMedia === 'function'
        ) {
          void navigator.mediaDevices
            .getUserMedia({ audio: true })
            .then((stream) => {
              if (settled || signal.aborted) {
                stream.getTracks().forEach((t) => t.stop());
                return;
              }
              vadStream = stream;
              const AudioCtx =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext?: typeof AudioContext })
                  .webkitAudioContext;
              if (!AudioCtx) return;
              vadCtx = new AudioCtx();
              const source = vadCtx.createMediaStreamSource(stream);
              const analyser = vadCtx.createAnalyser();
              analyser.fftSize = 512;
              source.connect(analyser);
              const data = new Uint8Array(analyser.fftSize);
              let voiceFrames = 0;

              const sampleVad = () => {
                if (settled || signal.aborted) return;
                analyser.getByteTimeDomainData(data);
                let sumSq = 0;
                for (let i = 0; i < data.length; i += 1) {
                  const v = (data[i] - 128) / 128;
                  sumSq += v * v;
                }
                const rms = Math.sqrt(sumSq / data.length);
                const level = Math.min(100, Math.round(rms * 420));
                setLiveMicLevel(level);

                // Ignore first 250ms to avoid speaker tail echo; trigger on sustained speech energy
                const elapsed = performance.now() - startTime;
                if (elapsed > 250 && rms > 0.045) {
                  voiceFrames += 1;
                  // If SpeechRecognition already failed/unsupported, trigger fast on 4 frames (~65ms);
                  // otherwise give SpeechRecognition a brief chance to transcribe first (~28 frames / ~450ms)
                  const neededFrames = srFailedOrUnsupported ? 5 : 28;
                  if (voiceFrames >= neededFrames) {
                    finish(Math.round(elapsed), 'Voice detected');
                    return;
                  }
                } else {
                  voiceFrames = Math.max(0, voiceFrames - 1);
                }

                vadRaf = window.requestAnimationFrame(sampleVad);
              };

              vadRaf = window.requestAnimationFrame(sampleVad);
            })
            .catch(() => {
              // Ignore if mic denied; SpeechRecognition handler reports permission state
            });
        }

        if (!Ctor) {
          return;
        }

        const startRecognition = () => {
          if (settled || signal.aborted) return;
          try {
            const recognition = new Ctor();
            recognition.lang = 'en-US';
            recognition.interimResults = true;
            recognition.continuous = true;
            recognition.maxAlternatives = 5;
            recognitionRef.current = recognition;

            recognition.onresult = (event) => {
              for (let i = 0; i < event.results.length; i += 1) {
                const result = event.results[i];
                const alternatives: string[] = [];
                for (let j = 0; j < (result?.length ?? 0); j += 1) {
                  const altText = (
                    result as unknown as Record<number, { transcript?: string }>
                  )[j]?.transcript;
                  if (altText) alternatives.push(altText);
                }
                const normalized = normalizeVoiceTranscript(
                  alternatives,
                  isColorPrompt
                );
                if (normalized.transcript.length > 0) {
                  const elapsed = Math.round(performance.now() - startTime);
                  finish(elapsed, normalized.transcript, normalized.detectedColor);
                  return;
                }
              }
            };

            recognition.onerror = (event) => {
              if (
                event.error === 'not-allowed' ||
                event.error === 'service-not-allowed'
              ) {
                setMicPermissionDenied(true);
                setMicStatus('denied');
                finish(null);
              } else if (event.error === 'aborted') {
                finish(null);
              } else {
                // e.g. 'network' or 'audio-capture' on laptop -> let local Web Audio VAD handle it immediately
                srFailedOrUnsupported = true;
              }
            };

            recognition.onend = () => {
              const remaining = RESPONSE_TIMEOUT_MS - (performance.now() - startTime);
              if (!settled && !signal.aborted && !srFailedOrUnsupported && remaining > 900 && srRestarts < 2) {
                srRestarts += 1;
                window.setTimeout(startRecognition, 120);
              }
            };

            recognition.start();
          } catch {
            srFailedOrUnsupported = true;
          }
        };

        startRecognition();
      });
    },
    []
  );

  const runCheckInCycle = useCallback(async () => {
    if (checkInLockRef.current) return;
    checkInLockRef.current = true;

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const { signal } = controller;

    const prompt =
      CHECK_IN_PROMPTS[promptIndexRef.current % CHECK_IN_PROMPTS.length];
    promptIndexRef.current += 1;

    const initialPhase = phaseRef.current;
    const returnPhase: CheckInPhase =
      initialPhase === 'countdown' ? 'countdown' : initialPhase === 'paused' ? 'paused' : 'idle';

    try {
      setPhase('prompting');
      setActivePrompt(prompt);
      setLiveReactionMs(null);

      await speakCalm(prompt, { signal });
      if (signal.aborted) return;

      setPhase('listening');

      if (!getSpeechRecognitionCtor()) {
        // Unsupported browser: briefly show listening state for 6.2s unless simulated/aborted
        await new Promise<void>((resolve) => {
          const t = window.setTimeout(resolve, RESPONSE_TIMEOUT_MS);
          signal.addEventListener(
            'abort',
            () => {
              window.clearTimeout(t);
              resolve();
            },
            { once: true }
          );
        });
        if (signal.aborted) return;
        setPhase('evaluating');
        await applyFatigueOutcome(null, prompt, { signal });
      } else {
        const isColorPrompt = prompt.toLowerCase().includes('color');
        const result = await listenForVoiceResponse(signal, isColorPrompt);
        if (signal.aborted) return;
        setPhase('evaluating');
        await applyFatigueOutcome(result.reactionMs, prompt, {
          transcript: result.transcript,
          detectedColor: result.detectedColor,
          signal,
        });
      }
    } finally {
      if (!signal.aborted) {
        setActivePrompt(null);
        setLiveReactionMs(null);
        setSecondsRemaining(getActiveIntervalSec());
        setPhase(returnPhase);
      }
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      checkInLockRef.current = false;
    }
  }, [applyFatigueOutcome, listenForVoiceResponse]);

  // Countdown tick effect
  useEffect(() => {
    if (phase !== 'countdown') return;

    const intervalId = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          void runCheckInCycle();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [phase, runCheckInCycle]);

  // Query initial microphone & geolocation permission states in Chrome / installed PWA
  useEffect(() => {
    let cancelled = false;
    let micPerm: PermissionStatus | null = null;
    let geoPerm: PermissionStatus | null = null;

    const checkPermissions = async () => {
      if (!speechSupported) {
        if (!cancelled) setMicStatus('unsupported');
      } else if (
        typeof navigator === 'undefined' ||
        !navigator.permissions ||
        typeof navigator.permissions.query !== 'function'
      ) {
        if (!cancelled) setMicStatus('prompt');
      } else {
        try {
          micPerm = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          if (!cancelled) {
            const syncMic = () => {
              if (cancelled || !micPerm) return;
              if (micPerm.state === 'granted') {
                setMicStatus('granted');
                setMicPermissionDenied(false);
              } else if (micPerm.state === 'denied') {
                setMicStatus('denied');
                setMicPermissionDenied(true);
              } else {
                setMicStatus('prompt');
              }
            };
            syncMic();
            micPerm.onchange = syncMic;
          }
        } catch {
          if (!cancelled) setMicStatus('prompt');
        }
      }

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        if (!cancelled) setLocationStatus('unsupported');
      } else if (
        !navigator.permissions ||
        typeof navigator.permissions.query !== 'function'
      ) {
        if (!cancelled) setLocationStatus('prompt');
      } else {
        try {
          geoPerm = await navigator.permissions.query({
            name: 'geolocation' as PermissionName,
          });
          if (!cancelled) {
            const syncGeo = () => {
              if (cancelled || !geoPerm) return;
              if (geoPerm.state === 'granted') setLocationStatus('granted');
              else if (geoPerm.state === 'denied') setLocationStatus('denied');
              else setLocationStatus('prompt');
            };
            syncGeo();
            geoPerm.onchange = syncGeo;
          }
        } catch {
          if (!cancelled) setLocationStatus('prompt');
        }
      }
    };

    void checkPermissions();

    return () => {
      cancelled = true;
      if (micPerm) micPerm.onchange = null;
      if (geoPerm) geoPerm.onchange = null;
    };
  }, [speechSupported]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupActiveCheckIn();
      stopGentleFatigueChime();
    };
  }, [cleanupActiveCheckIn]);

  const setMode = useCallback((nextMode: DriveMode) => {
    setModeState(nextMode);
    setSecondsRemaining(
      nextMode === 'custom'
        ? customSecondsRef.current
        : MODE_INTERVALS_SEC[nextMode]
    );
  }, []);

  const setCustomSeconds = useCallback((seconds: number) => {
    const clamped = Math.max(5, Math.min(3600, Math.round(seconds)));
    setCustomSecondsState(clamped);
    setModeState('custom');
    setSecondsRemaining(clamped);
  }, []);

  const requestAllPermissions = useCallback(async (): Promise<boolean> => {
    await unlockAudioEngine();
    setAudioUnlocked(true);

    // Speak a brief confirmation inside the user gesture so browser/PWA unlocks voice output
    void speakCalm('Voice Check ready.');

    let micGranted = false;
    if (!getSpeechRecognitionCtor()) {
      setMicStatus('unsupported');
    } else {
      micGranted = await requestMicPermission();
      setMicPermissionDenied(!micGranted);
      setMicStatus(micGranted ? 'granted' : 'denied');
    }

    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      const locGranted = await requestLocationPermission();
      setLocationStatus(locGranted ? 'granted' : 'denied');
    }

    return micGranted;
  }, []);

  const startDrive = useCallback(async () => {
    await unlockAudioEngine();
    setAudioUnlocked(true);
    if (getSpeechRecognitionCtor()) {
      const granted = await requestMicPermission();
      setMicPermissionDenied(!granted);
      setMicStatus(granted ? 'granted' : 'denied');
    }
    setShowRestStop(false);
    setSecondsRemaining(getActiveIntervalSec());
    setPhase('countdown');
    recordDriveStartedInDb();
  }, []);

  const pauseDrive = useCallback(() => {
    cleanupActiveCheckIn();
    stopGentleFatigueChime();
    setPhase('paused');
  }, [cleanupActiveCheckIn]);

  const resumeDrive = useCallback(async () => {
    await unlockAudioEngine();
    stopGentleFatigueChime();
    setPhase('countdown');
  }, []);

  const endDrive = useCallback(() => {
    cleanupActiveCheckIn();
    stopGentleFatigueChime();
    setShowRestStop(false);
    setSecondsRemaining(getActiveIntervalSec());
    setPhase('idle');
  }, [cleanupActiveCheckIn]);

  const dismissRestStopAndResume = useCallback(async () => {
    await unlockAudioEngine();
    cleanupActiveCheckIn();
    stopGentleFatigueChime();
    setShowRestStop(false);
    setCurrentState('ALERT');
    setSecondsRemaining(getActiveIntervalSec());
    setPhase('countdown');
  }, [cleanupActiveCheckIn]);

  const triggerCheckInNow = useCallback(async () => {
    await unlockAudioEngine();
    if (getSpeechRecognitionCtor()) {
      const granted = await requestMicPermission();
      setMicPermissionDenied(!granted);
    }
    stopGentleFatigueChime();
    if (checkInLockRef.current) return;
    setSecondsRemaining(0);
    await runCheckInCycle();
  }, [runCheckInCycle]);

  const simulateReply = useCallback(
    async (reactionMs: number | null) => {
      await unlockAudioEngine();
      const wasActive = phaseRef.current !== 'idle' && phaseRef.current !== 'paused';
      cleanupActiveCheckIn();
      stopGentleFatigueChime();

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const prompt =
        CHECK_IN_PROMPTS[promptIndexRef.current % CHECK_IN_PROMPTS.length];
      promptIndexRef.current += 1;

      setPhase('evaluating');
      await applyFatigueOutcome(reactionMs, prompt, {
        simulated: true,
        transcript: reactionMs === null ? undefined : 'Simulated voice reply',
        signal: controller.signal,
      });

      if (!controller.signal.aborted) {
        setSecondsRemaining(getActiveIntervalSec());
        setPhase(wasActive ? 'countdown' : 'idle');
      }
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    },
    [applyFatigueOutcome, cleanupActiveCheckIn]
  );

  const resetSession = useCallback(() => {
    cleanupActiveCheckIn();
    stopGentleFatigueChime();
    setHistory([]);
    setCurrentState('ALERT');
    setShowRestStop(false);
    setMicPermissionDenied(false);
    setSecondsRemaining(getActiveIntervalSec());
    setPhase('idle');
  }, [cleanupActiveCheckIn]);

  const avgReactionMs = useMemo(
    () => computeAverageReactionMs(history),
    [history]
  );
  const lastCheck = history.length > 0 ? history[history.length - 1] : null;
  const trend = useMemo(() => computeAlertnessTrend(history), [history]);

  return {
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
  };
}
