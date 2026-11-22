"use client";

export type SpeechRate = 0.75 | 0.9 | 1.0;

let sequenceToken = 0;

function pickBestEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const enUs = voices.filter((v) => v.lang.toLowerCase().startsWith("en-us"));
  const enAny = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = enUs.length > 0 ? enUs : enAny;
  if (pool.length === 0) return null;

  // 자연스러운 원어민 음성 우선순위 (iOS/macOS Enhanced·Samantha·Ava, Chrome Google US English, Edge Natural)
  const preferredMatchers = [
    (v: SpeechSynthesisVoice) => /samantha/i.test(v.name) && /enhanced|premium/i.test(v.name),
    (v: SpeechSynthesisVoice) => /ava|allison|nicky|zoe/i.test(v.name) && /enhanced|premium/i.test(v.name),
    (v: SpeechSynthesisVoice) => /google us english/i.test(v.name),
    (v: SpeechSynthesisVoice) => /natural|neural/i.test(v.name) && v.lang.toLowerCase().startsWith("en-us"),
    (v: SpeechSynthesisVoice) => /samantha/i.test(v.name),
    (v: SpeechSynthesisVoice) => /alex|ava|allison|nicky/i.test(v.name),
    (v: SpeechSynthesisVoice) => v.localService && v.lang.toLowerCase() === "en-us",
  ];

  for (const match of preferredMatchers) {
    const found = pool.find(match);
    if (found) return found;
  }
  return pool[0];
}

export function isTtsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopEnglishSpeech(): void {
  sequenceToken += 1;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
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
  if (!isTtsSupported() || !text.trim()) {
    options?.onError?.();
    return;
  }

  stopEnglishSpeech();
  const token = sequenceToken;
  const repeat = Math.max(1, options?.repeat ?? 1);
  const rate = options?.rate ?? 0.9;

  const runOnce = (remaining: number) => {
    if (token !== sequenceToken) return;
    try {
      const utterance = new SpeechSynthesisUtterance(text.trim());
      utterance.lang = "en-US";
      utterance.rate = rate;
      utterance.pitch = 1.0;

      const voice = pickBestEnglishVoice();
      if (voice) utterance.voice = voice;

      utterance.onstart = () => {
        if (token === sequenceToken && remaining === repeat) {
          options?.onStart?.();
        }
      };

      utterance.onend = () => {
        if (token !== sequenceToken) return;
        if (remaining > 1) {
          setTimeout(() => runOnce(remaining - 1), 650);
        } else {
          options?.onEnd?.();
        }
      };

      utterance.onerror = () => {
        if (token === sequenceToken) {
          options?.onError?.();
        }
      };

      // iOS Safari/PWA에서 paused 상태가 남아있는 경우 복구
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      options?.onError?.();
    }
  };

  // cancel 직후 iOS Safari 안정화를 위해 미세 딜레이
  setTimeout(() => runOnce(repeat), 40);
}

export function speakEnglishSequence(
  lines: string[],
  options?: {
    rate?: SpeechRate;
    onLineStart?: (index: number) => void;
    onComplete?: () => void;
  }
): void {
  if (!isTtsSupported() || lines.length === 0) {
    options?.onComplete?.();
    return;
  }

  stopEnglishSpeech();
  const token = sequenceToken;
  const rate = options?.rate ?? 0.9;

  const playAt = (idx: number) => {
    if (token !== sequenceToken) return;
    if (idx >= lines.length) {
      options?.onComplete?.();
      return;
    }

    const text = lines[idx]?.trim();
    if (!text) {
      playAt(idx + 1);
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = rate;
      utterance.pitch = 1.0;

      const voice = pickBestEnglishVoice();
      if (voice) utterance.voice = voice;

      utterance.onstart = () => {
        if (token === sequenceToken) {
          options?.onLineStart?.(idx);
        }
      };

      utterance.onend = () => {
        if (token !== sequenceToken) return;
        setTimeout(() => playAt(idx + 1), 550);
      };

      utterance.onerror = () => {
        if (token === sequenceToken) {
          options?.onComplete?.();
        }
      };

      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      options?.onComplete?.();
    }
  };

  setTimeout(() => playAt(0), 50);
}

// ==================== 음성 인식 (Web Speech API) ====================

interface BrowserSpeechRecognitionEvent {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function createEnglishRecognition(callbacks: {
  onResult: (transcript: string) => void;
  onEnd: () => void;
  onError: () => void;
}): BrowserSpeechRecognition | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = "en-US";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (ev) => {
    const text = ev?.results?.[0]?.[0]?.transcript?.trim() || "";
    if (text) callbacks.onResult(text);
  };
  rec.onerror = () => callbacks.onError();
  rec.onend = () => callbacks.onEnd();
  return rec;
}

