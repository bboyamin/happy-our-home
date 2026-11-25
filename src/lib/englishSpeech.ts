"use client";

export type SpeechRate = 0.75 | 0.9 | 1.0;

let playToken = 0;
let sharedAudio: HTMLAudioElement | null = null;
let sequenceTimer: ReturnType<typeof setTimeout> | null = null;

function getSharedAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudio) {
    const audio = new Audio();
    audio.preload = "auto";
    // iOS Safari/PWA에서 무음 스위치 ON 상태에서도 미디어 채널로 재생되도록 HTMLAudioElement 사용
    audio.setAttribute("playsinline", "true");
    sharedAudio = audio;
  }
  return sharedAudio;
}

function buildTtsUrl(text: string): string {
  return `/api/english/tts?text=${encodeURIComponent(text.trim())}`;
}

function fallbackSpeechSynthesis(text: string, rate: SpeechRate, onDone: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onDone();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = rate;
    u.onend = onDone;
    u.onerror = onDone;
    window.speechSynthesis.speak(u);
  } catch {
    onDone();
  }
}

export function isTtsSupported(): boolean {
  return typeof window !== "undefined";
}

export function stopEnglishSpeech(): void {
  playToken += 1;
  if (sequenceTimer) {
    clearTimeout(sequenceTimer);
    sequenceTimer = null;
  }
  if (sharedAudio) {
    try {
      sharedAudio.onended = null;
      sharedAudio.onerror = null;
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function playTextSync(
  text: string,
  rate: SpeechRate,
  token: number,
  onEnded: () => void
) {
  const audio = getSharedAudio();
  if (!audio) {
    onEnded();
    return;
  }

  let finished = false;
  let failedOnce = false;
  const done = () => {
    if (finished || token !== playToken) return;
    finished = true;
    onEnded();
  };

  const handleFail = () => {
    if (finished || failedOnce || token !== playToken) return;
    failedOnce = true;
    fallbackSpeechSynthesis(text, rate, done);
  };

  audio.onended = done;
  audio.onerror = handleFail;
  audio.src = buildTtsUrl(text);
  audio.playbackRate = rate;
  audio.defaultPlaybackRate = rate;

  // 사용자 탭 핸들러 내에서 동기적으로 play() 호출 -> iOS 무음 모드 및 자동재생 정책 완벽 통과
  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(handleFail);
  }
}

export function speakEnglish(
  text: string,
  options?: {
    rate?: SpeechRate;
    repeat?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): void {
  const clean = text.trim();
  if (!clean || typeof window === "undefined") {
    options?.onError?.();
    return;
  }

  stopEnglishSpeech();
  const token = playToken;
  const repeat = Math.max(1, options?.repeat ?? 1);
  const rate = options?.rate ?? 0.9;

  options?.onStart?.();

  const run = (remaining: number) => {
    if (token !== playToken) return;
    playTextSync(clean, rate, token, () => {
      if (token !== playToken) return;
      if (remaining > 1) {
        sequenceTimer = setTimeout(() => run(remaining - 1), 600);
      } else {
        options?.onEnd?.();
      }
    });
  };

  run(repeat);
}

export function speakEnglishSequence(
  lines: string[],
  options?: {
    rate?: SpeechRate;
    onLineStart?: (index: number) => void;
    onComplete?: () => void;
  }
): void {
  if (typeof window === "undefined" || lines.length === 0) {
    options?.onComplete?.();
    return;
  }

  stopEnglishSpeech();
  const token = playToken;
  const rate = options?.rate ?? 0.9;

  const playAt = (idx: number) => {
    if (token !== playToken) return;
    if (idx >= lines.length) {
      options?.onComplete?.();
      return;
    }

    const line = lines[idx]?.trim();
    if (!line) {
      playAt(idx + 1);
      return;
    }

    options?.onLineStart?.(idx);
    playTextSync(line, rate, token, () => {
      if (token !== playToken) return;
      if (idx + 1 < lines.length) {
        sequenceTimer = setTimeout(() => playAt(idx + 1), 500);
      } else {
        options?.onComplete?.();
      }
    });
  };

  playAt(0);
}
