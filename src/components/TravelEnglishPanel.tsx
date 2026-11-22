"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Eye,
  Headphones,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Plane,
  Play,
  Repeat,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  createEnglishRecognition,
  isSpeechRecognitionSupported,
  isTtsSupported,
  speakEnglish,
  speakEnglishSequence,
  SpeechRate,
  stopEnglishSpeech,
} from "@/lib/englishSpeech";
import type { TravelEnglishLesson } from "@/app/api/english/lesson/route";

interface TravelEnglishPanelProps {
  memberId: string;
}

type EnglishLevel = "왕초보" | "여행 실전";
type LessonStep = "shadowing" | "speaking" | "roleplay";

interface SavedPhrase {
  en: string;
  ko: string;
  pronunciation?: string;
}

interface RoleplayTurn {
  id: string;
  role: "staff" | "me";
  en: string;
  ko?: string;
  feedback?: {
    isNatural: boolean;
    betterEn: string;
    pronunciation: string;
    tipKo: string;
  };
}

const TRAVEL_TOPICS = [
  { id: "공항 · 입국심사", emoji: "✈️", desc: "수하물 · 환승 · 입국 심사 질문" },
  { id: "호텔 체크인 · 요청", emoji: "🏨", desc: "얼리 체크인 · 룸 변경 · 어메니티" },
  { id: "식당 · 카페 주문", emoji: "🍽️", desc: "자리 안내 · 메뉴 추천 · 계산하기" },
  { id: "쇼핑 · 사이즈 · 환불", emoji: "🛍️", desc: "시착 요청 · 면세 · 할인 · 교환" },
  { id: "길 묻기 · 교통", emoji: "🚇", desc: "지하철 · 택시 · 관광지 찾아가기" },
  { id: "긴급상황 · 병원 · 분실", emoji: "🆘", desc: "약국 증상 설명 · 분실물 신고" },
];

const RATES: { value: SpeechRate; label: string }[] = [
  { value: 0.75, label: "0.75x 느리게" },
  { value: 0.9, label: "0.9x 학습" },
  { value: 1.0, label: "1.0x 원어민" },
];

function getSavedKey(memberId: string) {
  return `happy_home_en_saved_${memberId}`;
}

function getSeenTitleKey(memberId: string) {
  return `happy_home_en_titles_${memberId}`;
}

function loadSavedPhrases(memberId: string): SavedPhrase[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getSavedKey(memberId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistSavedPhrases(memberId: string, list: SavedPhrase[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(getSavedKey(memberId), JSON.stringify(list.slice(0, 40)));
  } catch {
    // ignore
  }
}

function loadSeenTitles(memberId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getSeenTitleKey(memberId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSeenTitle(memberId: string, title: string) {
  if (typeof window === "undefined") return;
  try {
    const prev = loadSeenTitles(memberId);
    const next = Array.from(new Set([...prev, title])).slice(-15);
    localStorage.setItem(getSeenTitleKey(memberId), JSON.stringify(next));
  } catch {
    // ignore
  }
}

export default function TravelEnglishPanel({ memberId }: TravelEnglishPanelProps) {
  const [level, setLevel] = useState<EnglishLevel>("왕초보");
  const [selectedTopic, setSelectedTopic] = useState<string>(TRAVEL_TOPICS[2].id);
  const [customTopic, setCustomTopic] = useState("");
  const [rate, setRate] = useState<SpeechRate>(0.9);
  const [showPronunciation, setShowPronunciation] = useState(true);

  const [lesson, setLesson] = useState<TravelEnglishLesson | null>(null);
  const [step, setStep] = useState<LessonStep>("shadowing");
  const [loadingLesson, setLoadingLesson] = useState(false);
  const [lessonError, setLessonError] = useState<string | null>(null);

  // TTS 재생 상태
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [sequenceIndex, setSequenceIndex] = useState<number | null>(null);
  const [ttsReady, setTtsReady] = useState(false);
  const [sttSupported, setSttSupported] = useState(false);

  // Step 2 (Active Recall) 상태
  const [revealedDrills, setRevealedDrills] = useState<Record<number, boolean>>({});
  const [drillSpoken, setDrillSpoken] = useState<Record<number, string>>({});
  const [recordingTarget, setRecordingTarget] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  // Step 3 (AI Roleplay) 상태
  const [rpTurns, setRpTurns] = useState<RoleplayTurn[]>([]);
  const [rpSuggestions, setRpSuggestions] = useState<{ en: string; ko: string }[]>([]);
  const [rpInput, setRpInput] = useState("");
  const [rpLoading, setRpLoading] = useState(false);
  const [rpError, setRpError] = useState<string | null>(null);
  const [rpComplete, setRpComplete] = useState(false);
  const [autoSpeakRp, setAutoSpeakRp] = useState(true);
  const rpEndRef = useRef<HTMLDivElement | null>(null);

  // 저장한 표현장
  const [savedPhrases, setSavedPhrases] = useState<SavedPhrase[]>(() =>
    loadSavedPhrases(memberId)
  );
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);

  useEffect(() => {
    setTtsReady(isTtsSupported());
    setSttSupported(isSpeechRecognitionSupported());

    // 브라우저 음성 목록 미리 로드 (iOS Safari / Chrome 대응)
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
      const handleVoices = () => window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = handleVoices;
    }

    return () => {
      stopEnglishSpeech();
      recognitionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    setSavedPhrases(loadSavedPhrases(memberId));
  }, [memberId]);

  useEffect(() => {
    if (step === "roleplay") {
      rpEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [rpTurns, rpLoading, step]);

  const handleStopAllAudio = () => {
    stopEnglishSpeech();
    setSpeakingId(null);
    setSequenceIndex(null);
  };

  const handleSpeak = (id: string, text: string, repeat = 1) => {
    if (speakingId === id) {
      handleStopAllAudio();
      return;
    }
    setSequenceIndex(null);
    speakEnglish(text, {
      rate,
      repeat,
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId((cur) => (cur === id ? null : cur)),
      onError: () => setSpeakingId((cur) => (cur === id ? null : cur)),
    });
  };

  const handlePlayAllDialogue = () => {
    if (!lesson) return;
    if (sequenceIndex !== null) {
      handleStopAllAudio();
      return;
    }
    setSpeakingId(null);
    speakEnglishSequence(
      lesson.dialogue.map((d) => d.en),
      {
        rate,
        onLineStart: (idx) => setSequenceIndex(idx),
        onComplete: () => setSequenceIndex(null),
      }
    );
  };

  const toggleSavePhrase = (phrase: SavedPhrase) => {
    const exists = savedPhrases.some((p) => p.en === phrase.en);
    const next = exists
      ? savedPhrases.filter((p) => p.en !== phrase.en)
      : [phrase, ...savedPhrases];
    setSavedPhrases(next);
    persistSavedPhrases(memberId, next);
  };

  const startLesson = async (topicOverride?: string) => {
    const topicToUse = (topicOverride ?? (customTopic.trim() || selectedTopic)).trim();
    if (!topicToUse) return;

    handleStopAllAudio();
    setLoadingLesson(true);
    setLessonError(null);

    try {
      const res = await fetch("/api/english/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topicToUse,
          level,
          excludeTitles: loadSeenTitles(memberId),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.lesson) {
        throw new Error(data.error || "레슨을 불러오지 못했어요.");
      }

      const nextLesson: TravelEnglishLesson = data.lesson;
      setLesson(nextLesson);
      saveSeenTitle(memberId, nextLesson.title);
      setStep("shadowing");
      setRevealedDrills({});
      setDrillSpoken({});
      setRpTurns([
        {
          id: "rp-open",
          role: "staff",
          en: nextLesson.roleplayOpening.en,
          ko: nextLesson.roleplayOpening.ko,
        },
      ]);
      setRpSuggestions(nextLesson.roleplayOpening.suggestedReplies || []);
      setRpInput("");
      setRpError(null);
      setRpComplete(false);
    } catch (e) {
      setLessonError(
        e instanceof Error ? e.message : "잠시 연결이 지연되었어요. 다시 시도해 주세요."
      );
    } finally {
      setLoadingLesson(false);
    }
  };

  const startVoiceInput = (targetKey: string, onText: (text: string) => void) => {
    if (recordingTarget === targetKey) {
      recognitionRef.current?.stop();
      setRecordingTarget(null);
      return;
    }
    handleStopAllAudio();
    recognitionRef.current?.stop();

    const rec = createEnglishRecognition({
      onResult: (transcript) => {
        onText(transcript);
      },
      onEnd: () => {
        setRecordingTarget(null);
      },
      onError: () => {
        setRecordingTarget(null);
      },
    });

    if (!rec) return;
    recognitionRef.current = rec;
    setRecordingTarget(targetKey);
    try {
      rec.start();
    } catch {
      setRecordingTarget(null);
    }
  };

  const sendRoleplayMessage = async (textOverride?: string) => {
    if (!lesson || rpLoading) return;
    const msg = (textOverride ?? rpInput).trim();
    if (!msg) return;

    handleStopAllAudio();
    setRpError(null);
    setRpInput("");

    const userTurnId = `me-${Date.now()}`;
    const historySnapshot = rpTurns.map((t) => ({ role: t.role, text: t.en }));

    setRpTurns((prev) => [...prev, { id: userTurnId, role: "me", en: msg }]);
    setRpLoading(true);

    try {
      const res = await fetch("/api/english/roleplay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: lesson.topic,
          level: lesson.level,
          staffRole: lesson.staffRole,
          situation: lesson.situation,
          history: historySnapshot,
          userMessage: msg,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.reply) {
        throw new Error(data.error || "응답을 불러오지 못했어요.");
      }

      const reply = data.reply;
      const staffTurnId = `staff-${Date.now()}`;

      setRpTurns((prev) => [
        ...prev.map((t) => (t.id === userTurnId ? { ...t, feedback: reply.feedback } : t)),
        {
          id: staffTurnId,
          role: "staff",
          en: reply.staffReplyEn,
          ko: reply.staffReplyKo,
        },
      ]);
      setRpSuggestions(reply.suggestedReplies || []);
      setRpComplete(Boolean(reply.isConversationComplete));

      if (autoSpeakRp && ttsReady && reply.staffReplyEn) {
        handleSpeak(staffTurnId, reply.staffReplyEn, 1);
      }
    } catch (e) {
      setRpError(e instanceof Error ? e.message : "잠시 연결이 원활하지 않아요. 다시 보내보세요.");
    } finally {
      setRpLoading(false);
    }
  };

  // ==================== 로딩 화면 ====================
  if (loadingLesson) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-center space-y-3">
        <Loader2 className="w-9 h-9 animate-spin text-[#5B8C64]" />
        <p className="font-bold text-base text-[#4A3B2C]">
          실전 여행 영어 레슨을 만들고 있어요 ✈️
        </p>
        <p className="text-xs text-[#8F7C68] leading-relaxed">
          현지에서 바로 쓰는 대화 · 만능 패턴 · 롤플레이를 준비 중이에요...
        </p>
      </div>
    );
  }

  // ==================== 로비 화면 (주제 선택 & 저장 표현장) ====================
  if (!lesson) {
    return (
      <div className="space-y-4">
        {/* 상단 안내 카드 */}
        <div className="doodle-card p-4 bg-gradient-to-br from-[#FFFDF8] to-[#F3F8F2] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#35633C] bg-[#DCECD9] px-2.5 py-1 rounded-full">
              <Plane className="w-3.5 h-3.5" />
              해외여행 실전 회화 3단계
            </span>
            {savedPhrases.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSavedDrawer((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FBF0C4] text-[#7D5B1C] active:scale-95"
              >
                <Bookmark className="w-3 h-3 fill-current" />
                내 표현장 ({savedPhrases.length})
              </button>
            )}
          </div>
          <p className="text-xs text-[#5C4B3B] leading-relaxed">
            <strong>① 원어민 쉐도잉 듣기 → ② 영어로 말해보기 → ③ 실전 롤플레이</strong> 순서로
            해외에서 바로 입이 트이는 영어 회화를 연습해 보세요!
          </p>
        </div>

        {/* 내 표현장 (접고 펼치기) */}
        {showSavedDrawer && savedPhrases.length > 0 && (
          <div className="doodle-card p-3.5 space-y-2.5 bg-[#FFFDF8]">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#7D5B1C]">⭐ 저장한 여행 표현</p>
              <button
                type="button"
                onClick={() => setShowSavedDrawer(false)}
                className="text-[11px] text-[#8F7C68]"
              >
                접기
              </button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
              {savedPhrases.map((p, idx) => {
                const pid = `saved-${idx}`;
                const active = speakingId === pid;
                return (
                  <div
                    key={p.en}
                    className="p-2.5 rounded-xl bg-[#FAF6F0] border border-[#EAE0D0] flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-bold text-[#3B2E22] leading-snug">{p.en}</p>
                      {p.pronunciation && (
                        <p className="text-[11px] text-[#5B8C64]">{p.pronunciation}</p>
                      )}
                      <p className="text-[11px] text-[#7C6A58]">{p.ko}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {ttsReady && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(pid, p.en)}
                          className={`p-1.5 rounded-lg border ${
                            active
                              ? "bg-[#5B8C64] text-white border-[#5B8C64]"
                              : "bg-white text-[#4A3B2C] border-[#E2D4C0]"
                          }`}
                          aria-label="원어민 발음 듣기"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSavePhrase(p)}
                        className="p-1.5 rounded-lg bg-white border border-[#E2D4C0] text-[#B86352]"
                        aria-label="삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 난이도 & 음성 속도 */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#7C6A58] px-1">난이도 선택</p>
          <div className="grid grid-cols-2 gap-2">
            {(["왕초보", "여행 실전"] as EnglishLevel[]).map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLevel(lv)}
                className={`py-2.5 px-3 rounded-2xl border-2 text-left transition-all ${
                  level === lv
                    ? "bg-[#FDF1EE] border-[#D97B66]"
                    : "bg-[#FFFDF9] border-[#E5D9C8]"
                }`}
              >
                <p className="font-bold text-sm text-[#4A3B2C]">
                  {lv === "왕초보" ? "🌱 여행 왕초보" : "✈️ 여행 실전"}
                </p>
                <p className="text-[11px] text-[#8F7C68] mt-0.5">
                  {lv === "왕초보" ? "짧고 쉬운 핵심 문장" : "자연스러운 원어민 표현"}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* 원어민 음성 속도 */}
        {ttsReady && (
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-bold text-[#7C6A58] inline-flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-[#5B8C64]" />
              원어민 음성 속도
            </span>
            <div className="flex items-center gap-1">
              {RATES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRate(r.value)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                    rate === r.value
                      ? "bg-[#4A3B2C] text-white border-[#4A3B2C]"
                      : "bg-[#FFFDF9] text-[#6E5C49] border-[#E2D4C0]"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 여행 상황 선택 */}
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-[#7C6A58] px-1">연습할 여행 상황 선택</p>
          <div className="grid grid-cols-1 gap-2">
            {TRAVEL_TOPICS.map((t) => {
              const active = !customTopic.trim() && selectedTopic === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTopic(t.id);
                    setCustomTopic("");
                  }}
                  className={`flex items-center justify-between px-4 py-3 rounded-2xl border-2 text-left transition-all active:scale-[0.99] ${
                    active
                      ? "bg-[#F1F8F0] border-[#5B8C64]"
                      : "bg-[#FFFDF9] border-[#E5D9C8]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xl shrink-0">{t.emoji}</span>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#4A3B2C]">{t.id}</p>
                      <p className="text-[11px] text-[#8F7C68] truncate">{t.desc}</p>
                    </div>
                  </div>
                  {active && <CheckCircle2 className="w-5 h-5 text-[#5B8C64] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 직접 상황 입력 */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#7C6A58] px-1">
            또는 원하는 상황을 직접 입력해 보세요
          </label>
          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="예: 스타벅스 디카페인 주문, 렌터카 보험 문의"
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#5B8C64]"
          />
        </div>

        {lessonError && (
          <div className="p-3 rounded-2xl bg-[#FDF2EE] border border-[#F0CFC7] text-xs text-[#9A4234]">
            {lessonError}
          </div>
        )}

        <button
          type="button"
          onClick={() => startLesson()}
          className="w-full py-3.5 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
        >
          <Sparkles className="w-4 h-4 text-[#F5B971]" />
          실전 회화 레슨 시작하기
        </button>
      </div>
    );
  }

  // ==================== 레슨 진행 화면 (3단계) ====================
  return (
    <div className="space-y-3.5">
      {/* 레슨 헤더 & 컨트롤 */}
      <div className="doodle-card p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              handleStopAllAudio();
              setLesson(null);
            }}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#7C6A58] shrink-0 py-0.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            주제 선택
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowPronunciation((v) => !v)}
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                showPronunciation
                  ? "bg-[#EEF6EC] border-[#B9D8B4] text-[#35633C]"
                  : "bg-[#FAF6F0] border-[#E2D4C0] text-[#8F7C68]"
              }`}
            >
              발음 {showPronunciation ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => startLesson(lesson.topic)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF6F0] border border-[#E2D4C0] text-[#6E5C49] active:scale-95"
            >
              <RotateCcw className="w-3 h-3" />
              새 대화
            </button>
          </div>
        </div>

        <div>
          <p className="font-bold text-[15px] text-[#3B2E22] leading-snug">{lesson.title}</p>
          {lesson.situation && (
            <p className="text-xs text-[#7C6A58] mt-0.5 leading-relaxed">{lesson.situation}</p>
          )}
        </div>

        {/* 속도 조절 바 */}
        {ttsReady && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-dashed border-[#EAE0D0]">
            <span className="text-[11px] font-bold text-[#8F7C68]">음성 속도</span>
            <div className="flex items-center gap-1">
              {RATES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRate(r.value)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                    rate === r.value
                      ? "bg-[#4A3B2C] text-white border-[#4A3B2C]"
                      : "bg-[#FAF6F0] text-[#6E5C49] border-[#E2D4C0]"
                  }`}
                >
                  {r.value}x
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3단계 학습 탭 */}
      <div className="grid grid-cols-3 gap-1 bg-[#EFE7DB] p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => {
            handleStopAllAudio();
            setStep("shadowing");
          }}
          className={`py-2 px-1 rounded-xl text-[11.5px] font-bold inline-flex items-center justify-center gap-1 transition-all ${
            step === "shadowing" ? "bg-[#FFFDF9] text-[#4A3B2C] shadow-xs" : "text-[#7C6A58]"
          }`}
        >
          <Headphones className="w-3.5 h-3.5 shrink-0" />
          1. 쉐도잉
        </button>
        <button
          type="button"
          onClick={() => {
            handleStopAllAudio();
            setStep("speaking");
          }}
          className={`py-2 px-1 rounded-xl text-[11.5px] font-bold inline-flex items-center justify-center gap-1 transition-all ${
            step === "speaking" ? "bg-[#FFFDF9] text-[#4A3B2C] shadow-xs" : "text-[#7C6A58]"
          }`}
        >
          <Mic className="w-3.5 h-3.5 shrink-0" />
          2. 말하기
        </button>
        <button
          type="button"
          onClick={() => {
            handleStopAllAudio();
            setStep("roleplay");
          }}
          className={`py-2 px-1 rounded-xl text-[11.5px] font-bold inline-flex items-center justify-center gap-1 transition-all ${
            step === "roleplay" ? "bg-[#FFFDF9] text-[#4A3B2C] shadow-xs" : "text-[#7C6A58]"
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
          3. 롤플레이
        </button>
      </div>

      {/* ==================== STEP 1: 원어민 쉐도잉 & 만능 패턴 ==================== */}
      {step === "shadowing" && (
        <div className="space-y-4">
          {ttsReady && (
            <button
              type="button"
              onClick={handlePlayAllDialogue}
              className={`w-full py-2.5 rounded-2xl font-bold text-xs inline-flex items-center justify-center gap-1.5 border transition-all active:scale-[0.99] ${
                sequenceIndex !== null
                  ? "bg-[#D96B59] text-white border-[#D96B59]"
                  : "bg-[#EEF6EC] text-[#35633C] border-[#B9D8B4]"
              }`}
            >
              {sequenceIndex !== null ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  전체 대화 듣기 멈추기 ({sequenceIndex + 1}/{lesson.dialogue.length})
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  전체 대화 원어민 음성으로 연속 듣기
                </>
              )}
            </button>
          )}

          {/* 대화 말풍선 */}
          <div className="space-y-3">
            {lesson.dialogue.map((line, idx) => {
              const isMe = line.speaker === "me";
              const lineId = `dlg-${idx}`;
              const isPlaying = speakingId === lineId || sequenceIndex === idx;
              const isSaved = savedPhrases.some((p) => p.en === line.en);

              return (
                <div
                  key={idx}
                  className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                >
                  <span className="text-[11px] font-bold text-[#8F7C68] px-1 mb-1">
                    {isMe ? "🙋 나 (여행자)" : `🧑 ${lesson.staffRole}`}
                  </span>
                  <div
                    className={`w-full max-w-[94%] p-3.5 rounded-2xl border-2 space-y-1.5 transition-all ${
                      isPlaying
                        ? "border-[#5B8C64] bg-[#F1F8F0] shadow-sm"
                        : isMe
                        ? "bg-[#FFFDF8] border-[#E8D5C4]"
                        : "bg-[#FAF6F0] border-[#E5D9C8]"
                    }`}
                  >
                    <p className="text-[15px] font-bold text-[#3B2E22] leading-snug">
                      {line.en}
                    </p>
                    {showPronunciation && line.pronunciation && (
                      <p className="text-xs font-medium text-[#4D7A55] leading-snug">
                        [{line.pronunciation}]
                      </p>
                    )}
                    <p className="text-xs text-[#6E5C49] leading-relaxed">{line.ko}</p>

                    {(line.keyExpression || line.tip) && (
                      <div className="pt-1.5 mt-1 border-t border-dashed border-[#E4D7C5] space-y-1">
                        {line.keyExpression && (
                          <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FDF8E4] border border-[#EBD89B] text-[#7D5B1C]">
                            핵심: {line.keyExpression}
                          </span>
                        )}
                        {line.tip && (
                          <p className="text-[11px] text-[#7C6A58] leading-relaxed">
                            💡 {line.tip}
                          </p>
                        )}
                      </div>
                    )}

                    {/* 듣기 / 2회 반복 / 저장 버튼 */}
                    <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                      {ttsReady && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSpeak(lineId, line.en, 1)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border active:scale-95 ${
                              isPlaying
                                ? "bg-[#5B8C64] text-white border-[#5B8C64]"
                                : "bg-white text-[#4A3B2C] border-[#E2D4C0]"
                            }`}
                          >
                            <Volume2 className="w-3 h-3" />
                            {isPlaying ? "재생 중" : "원어민 듣기"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSpeak(`${lineId}-rep`, line.en, 2)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border active:scale-95 ${
                              speakingId === `${lineId}-rep`
                                ? "bg-[#C98A54] text-white border-[#C98A54]"
                                : "bg-white text-[#6E5C49] border-[#E2D4C0]"
                            }`}
                          >
                            <Repeat className="w-3 h-3" />
                            2번 쉐도잉
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          toggleSavePhrase({
                            en: line.en,
                            ko: line.ko,
                            pronunciation: line.pronunciation,
                          })
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border active:scale-95 ${
                          isSaved
                            ? "bg-[#FBF0C4] text-[#7D5B1C] border-[#EBD594]"
                            : "bg-white text-[#8F7C68] border-[#E2D4C0]"
                        }`}
                      >
                        <Bookmark className={`w-3 h-3 ${isSaved ? "fill-current" : ""}`} />
                        {isSaved ? "저장됨" : "저장"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 만능 패턴 응용 (Pattern Drill) */}
          {lesson.patterns.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <p className="text-xs font-bold text-[#4A3B2C] px-1">
                🧩 단어만 바꿔 쓰는 여행 만능 패턴
              </p>
              {lesson.patterns.map((pt, pIdx) => (
                <div key={pIdx} className="doodle-card p-3.5 space-y-2.5">
                  <div>
                    <p className="font-bold text-sm text-[#35633C]">{pt.pattern}</p>
                    <p className="text-xs text-[#7C6A58]">{pt.meaning}</p>
                  </div>
                  <div className="space-y-1.5">
                    {pt.examples.map((ex, eIdx) => {
                      const exId = `pat-${pIdx}-${eIdx}`;
                      const active = speakingId === exId;
                      return (
                        <div
                          key={eIdx}
                          className="p-2.5 rounded-xl bg-[#FAF6F0] border border-[#EAE0D0] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#3B2E22]">{ex.en}</p>
                            <p className="text-[11px] text-[#7C6A58]">{ex.ko}</p>
                          </div>
                          {ttsReady && (
                            <button
                              type="button"
                              onClick={() => handleSpeak(exId, ex.en)}
                              className={`p-2 rounded-xl border shrink-0 active:scale-95 ${
                                active
                                  ? "bg-[#5B8C64] text-white border-[#5B8C64]"
                                  : "bg-white text-[#4A3B2C] border-[#E2D4C0]"
                              }`}
                              aria-label="예문 듣기"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              handleStopAllAudio();
              setStep("speaking");
            }}
            className="w-full py-3.5 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] font-bold text-sm inline-flex items-center justify-center gap-1.5 shadow-md active:scale-[0.98]"
          >
            2단계: 한국어 보고 영어로 말해보기
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== STEP 2: Active Recall 스피킹 연습 ==================== */}
      {step === "speaking" && (
        <div className="space-y-3.5">
          <div className="p-3 rounded-2xl bg-[#FDF8E4] border border-[#EBD89B] text-xs text-[#6E5015] leading-relaxed">
            🗣️ <strong>Active Recall 훈련</strong>: 한국어를 보고 먼저 입으로 영어를 말해본 뒤,
            정답과 원어민 발음을 확인하면 기억에 3배 오래 남아요!
          </div>

          {lesson.speakingDrills.map((drill, idx) => {
            const revealed = Boolean(revealedDrills[idx]);
            const drillKey = `drill-${idx}`;
            const isRec = recordingTarget === drillKey;

            return (
              <div key={idx} className="doodle-card p-4 space-y-3">
                <div className="space-y-1">
                  <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#EFE7DB] text-[#6E5C49]">
                    연습 {idx + 1} · {drill.situationKo}
                  </span>
                  <p className="text-[15px] font-bold text-[#3B2E22] leading-snug">
                    &ldquo;{drill.targetKo}&rdquo;
                  </p>
                </div>

                {drill.hintWords.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-[#8F7C68]">힌트 단어:</span>
                    {drill.hintWords.map((w, wIdx) => (
                      <span
                        key={wIdx}
                        className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FAF6F0] border border-[#E2D4C0] text-[#5C4B3B]"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                )}

                {drillSpoken[idx] && (
                  <div className="p-2.5 rounded-xl bg-[#F4F8F2] border border-[#CDE0C8] text-xs text-[#35633C]">
                    🎤 내가 말한 영어: <strong>{drillSpoken[idx]}</strong>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {sttSupported && (
                    <button
                      type="button"
                      onClick={() =>
                        startVoiceInput(drillKey, (text) =>
                          setDrillSpoken((prev) => ({ ...prev, [idx]: text }))
                        )
                      }
                      className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border active:scale-95 ${
                        isRec
                          ? "bg-[#D96B59] text-white border-[#D96B59]"
                          : "bg-[#FFFDF9] text-[#4A3B2C] border-[#E2D4C0]"
                      }`}
                    >
                      {isRec ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      {isRec ? "듣는 중..." : "말해보기"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setRevealedDrills((prev) => ({ ...prev, [idx]: true }));
                      if (ttsReady) {
                        handleSpeak(`drill-ans-${idx}`, drill.targetEn);
                      }
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#4A3B2C] text-[#FFFDF9] text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98]"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {revealed ? "원어민 발음 다시 듣기" : "정답 & 원어민 발음 확인"}
                  </button>
                </div>

                {revealed && (
                  <div className="p-3 rounded-2xl bg-[#F1F8F0] border border-[#C5DFC1] space-y-1.5 animate-pop-in">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-sm font-bold text-[#2F5B36]">{drill.targetEn}</p>
                        {showPronunciation && drill.pronunciation && (
                          <p className="text-xs text-[#4D7A55]">[{drill.pronunciation}]</p>
                        )}
                      </div>
                      {ttsReady && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(`drill-ans-${idx}`, drill.targetEn)}
                          className="p-1.5 rounded-lg bg-white border border-[#C5DFC1] text-[#35633C] shrink-0"
                          aria-label="정답 듣기"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {drill.altEn && (
                      <div className="pt-1.5 border-t border-dashed border-[#C5DFC1] flex items-center justify-between gap-2">
                        <p className="text-xs text-[#4A6B4E]">
                          다른 표현: <strong>{drill.altEn}</strong>
                        </p>
                        {ttsReady && (
                          <button
                            type="button"
                            onClick={() => handleSpeak(`drill-alt-${idx}`, drill.altEn!)}
                            className="p-1 rounded-lg bg-white border border-[#C5DFC1] text-[#35633C] shrink-0"
                            aria-label="다른 표현 듣기"
                          >
                            <Volume2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => {
              handleStopAllAudio();
              setStep("roleplay");
            }}
            className="w-full py-3.5 rounded-2xl bg-[#5B8C64] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 shadow-md active:scale-[0.98]"
          >
            3단계: 실전 AI 롤플레이 대화 시작
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== STEP 3: 실전 AI 롤플레이 ==================== */}
      {step === "roleplay" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-bold text-[#4A3B2C]">
              🎭 상대역: {lesson.staffRole}
            </span>
            {ttsReady && (
              <button
                type="button"
                onClick={() => setAutoSpeakRp((v) => !v)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  autoSpeakRp
                    ? "bg-[#EEF6EC] border-[#B9D8B4] text-[#35633C]"
                    : "bg-[#FAF6F0] border-[#E2D4C0] text-[#8F7C68]"
                }`}
              >
                🔊 자동 읽기 {autoSpeakRp ? "ON" : "OFF"}
              </button>
            )}
          </div>

          {/* 대화 로그 */}
          <div className="space-y-3">
            {rpTurns.map((turn) => {
              const isMe = turn.role === "me";
              const playing = speakingId === turn.id;

              return (
                <div
                  key={turn.id}
                  className={`flex flex-col gap-1.5 ${isMe ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[90%] p-3.5 rounded-2xl border-2 space-y-1 ${
                      isMe
                        ? "bg-[#FFFDF8] border-[#E8D5C4] rounded-tr-sm"
                        : "bg-[#FAF6F0] border-[#E5D9C8] rounded-tl-sm"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-[#3B2E22] leading-snug">{turn.en}</p>
                      {!isMe && ttsReady && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(turn.id, turn.en)}
                          className={`p-1.5 rounded-lg border shrink-0 ${
                            playing
                              ? "bg-[#5B8C64] text-white border-[#5B8C64]"
                              : "bg-white text-[#4A3B2C] border-[#E2D4C0]"
                          }`}
                          aria-label="원어민 발음 듣기"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {turn.ko && <p className="text-xs text-[#7C6A58]">{turn.ko}</p>}
                  </div>

                  {/* 원어민 코칭 피드백 카드 */}
                  {isMe && turn.feedback && (
                    <div className="w-full max-w-[92%] p-3 rounded-2xl bg-[#FDF8E4] border border-[#EBD89B] space-y-1.5 animate-pop-in">
                      <p className="text-[11px] font-bold text-[#8A6416]">
                        {turn.feedback.isNatural
                          ? "✨ 아주 자연스러운 원어민 표현이에요!"
                          : "💡 원어민은 이렇게 말하면 더 자연스러워요"}
                      </p>
                      {turn.feedback.betterEn && (
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#3B2E22]">
                              {turn.feedback.betterEn}
                            </p>
                            {showPronunciation && turn.feedback.pronunciation && (
                              <p className="text-[11px] text-[#4D7A55]">
                                [{turn.feedback.pronunciation}]
                              </p>
                            )}
                          </div>
                          {ttsReady && (
                            <button
                              type="button"
                              onClick={() =>
                                handleSpeak(`fb-${turn.id}`, turn.feedback!.betterEn)
                              }
                              className="p-1.5 rounded-lg bg-white border border-[#EBD89B] text-[#7D5B1C] shrink-0"
                              aria-label="교정 표현 듣기"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                      {turn.feedback.tipKo && (
                        <p className="text-[11px] text-[#6E5015] leading-relaxed">
                          {turn.feedback.tipKo}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {rpLoading && (
              <div className="flex items-center gap-2 px-3 py-2 text-xs text-[#7C6A58]">
                <Loader2 className="w-4 h-4 animate-spin text-[#5B8C64]" />
                {lesson.staffRole}이(가) 답하고 있어요...
              </div>
            )}

            {rpError && (
              <div className="p-3 rounded-2xl bg-[#FDF2EE] border border-[#F0CFC7] text-xs text-[#9A4234]">
                {rpError}
              </div>
            )}

            {rpComplete && (
              <div className="p-3.5 rounded-2xl bg-[#EEF6EC] border border-[#B9D8B4] text-center space-y-2">
                <p className="text-xs font-bold text-[#35633C]">
                  🎉 이번 여행 상황 롤플레이를 멋지게 마쳤어요!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    handleStopAllAudio();
                    setLesson(null);
                  }}
                  className="px-4 py-1.5 rounded-full bg-[#4A3B2C] text-white text-xs font-bold active:scale-95"
                >
                  다른 여행 상황 연습하기
                </button>
              </div>
            )}

            <div ref={rpEndRef} />
          </div>

          {/* 막힐 때 추천 답변 칩 */}
          {rpSuggestions.length > 0 && !rpLoading && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-bold text-[#8F7C68] px-1">
                💡 막힐 때 눌러서 말해 보세요
              </p>
              <div className="space-y-1.5">
                {rpSuggestions.map((sg, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 p-2 rounded-2xl bg-[#FFFDF9] border border-[#E2D4C0]"
                  >
                    <button
                      type="button"
                      onClick={() => sendRoleplayMessage(sg.en)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-xs font-bold text-[#3B2E22] leading-snug">{sg.en}</p>
                      <p className="text-[11px] text-[#8F7C68]">{sg.ko}</p>
                    </button>
                    {ttsReady && (
                      <button
                        type="button"
                        onClick={() => handleSpeak(`sg-${idx}`, sg.en)}
                        className="p-1.5 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-[#4A3B2C] shrink-0"
                        aria-label="추천 답변 미리 듣기"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 입력창 */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendRoleplayMessage();
            }}
            className="flex items-center gap-1.5 pt-1"
          >
            {sttSupported && (
              <button
                type="button"
                onClick={() => startVoiceInput("rp-input", (text) => setRpInput(text))}
                className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 active:scale-95 ${
                  recordingTarget === "rp-input"
                    ? "bg-[#D96B59] text-white border-[#D96B59]"
                    : "bg-[#FFFDF9] text-[#4A3B2C] border-[#E2D4C0]"
                }`}
                aria-label="음성으로 입력"
              >
                {recordingTarget === "rp-input" ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
            )}
            <input
              type="text"
              value={rpInput}
              onChange={(e) => setRpInput(e.target.value)}
              disabled={rpLoading}
              placeholder="영어로 (또는 한국어 섞어서) 말해보세요"
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#5B8C64]"
            />
            <button
              type="submit"
              disabled={rpLoading || !rpInput.trim()}
              className="w-10 h-10 rounded-2xl bg-[#4A3B2C] text-white flex items-center justify-center shrink-0 disabled:opacity-40 active:scale-95"
              aria-label="보내기"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

