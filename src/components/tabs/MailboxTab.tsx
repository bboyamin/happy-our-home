"use client";

import React, { useState } from "react";
import { Heart, Lock, Mail, PenLine, Send, Sparkles, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { getCurrentQuestion } from "@/data/dailyQuestions";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import { formatRelativeTime, formatShortDateTime, getNextFridayNightIso } from "@/lib/dateUtils";
import { MemberId, PostcardItem } from "@/types/family";

const PAPER_STYLES: Record<PostcardItem["paperColor"], { bg: string; border: string; label: string }> = {
  cream: { bg: "bg-[#FFFDF7]", border: "border-[#E6D9C5]", label: "크림" },
  peach: { bg: "bg-[#FDF2EE]", border: "border-[#F2CFC4]", label: "복숭아" },
  sage: { bg: "bg-[#F1F7F0]", border: "border-[#C9DEC6]", label: "민트잎" },
  butter: { bg: "bg-[#FDF8E4]", border: "border-[#EEDCA5]", label: "버터" },
  sky: { bg: "bg-[#F0F6FC]", border: "border-[#C8DCF0]", label: "하늘" },
};

export function MailboxTab() {
  const {
    currentMemberId,
    members,
    getMember,
    postcards,
    addPostcard,
    togglePostcardLike,
    answers,
    saveQuestionAnswer,
    toggleAnswerHeart,
  } = useFamily();

  const currentQ = getCurrentQuestion();
  const qAnswers = answers.filter((a) => a.questionKey === currentQ.questionKey);
  const myAnswer = qAnswers.find((a) => a.memberId === currentMemberId);

  const [answerDraft, setAnswerDraft] = useState(myAnswer?.answer || "");
  const [editingAnswer, setEditingAnswer] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [toId, setToId] = useState<MemberId | "all">("all");
  const [paperColor, setPaperColor] = useState<PostcardItem["paperColor"]>("peach");
  const [message, setMessage] = useState("");
  const [isTimeCapsule, setIsTimeCapsule] = useState(false);

  const handleAnswerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerDraft.trim()) return;
    await saveQuestionAnswer(currentQ.questionKey, currentQ.questionText, answerDraft);
    setEditingAnswer(false);
  };

  const handleSendPostcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    await addPostcard({
      toId,
      paperColor,
      message,
      unlockAt: isTimeCapsule ? getNextFridayNightIso() : null,
    });
    setMessage("");
    setIsTimeCapsule(false);
    setComposeOpen(false);
  };

  const nowMs = Date.now();

  return (
    <div className="space-y-5">
      {/* 1. 4인방 오늘의 질문 */}
      <section className="doodle-card washi-tape washi-tape-sage p-5 pt-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-[#DCECD9] text-[#35633C]">
            <Sparkles className="w-3.5 h-3.5" />
            우리 가족 오늘의 질문
          </span>
          <span className="text-[11px] text-[#8F7C68]">
            {qAnswers.length} / 4명 참여
          </span>
        </div>

        <h2 className="text-[16px] font-bold text-[#4A3B2C] leading-snug">
          Q. {currentQ.questionText}
        </h2>

        {/* 내 답변 입력 또는 수정 */}
        {!myAnswer || editingAnswer ? (
          <form onSubmit={handleAnswerSubmit} className="space-y-2">
            <textarea
              value={answerDraft}
              onChange={(e) => setAnswerDraft(e.target.value)}
              rows={2}
              placeholder="짧아도 좋아요! 내 생각을 적으면 가족들의 답이 열려요 ✏️"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#7EA882] resize-none"
            />
            <div className="flex justify-end gap-2">
              {editingAnswer && (
                <button
                  type="button"
                  onClick={() => setEditingAnswer(false)}
                  className="px-3 py-1.5 rounded-full text-xs text-[#7C6A58]"
                >
                  취소
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-[#5B8C64] text-white text-xs font-bold inline-flex items-center gap-1 active:scale-95"
              >
                <Send className="w-3.5 h-3.5" />
                답변 남기기
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2.5">
            {members.map((m) => {
              const ans = qAnswers.find((a) => a.memberId === m.id);
              const isMe = m.id === currentMemberId;
              const liked = ans && currentMemberId ? ans.hearts.includes(currentMemberId) : false;

              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 p-3 rounded-2xl border ${
                    ans ? "bg-[#FAF6EE] border-[#EAE0D0]" : "bg-[#FAF6F0]/60 border-dashed border-[#E2D4C0]"
                  }`}
                >
                  <AnimalAvatar animalType={m.animalType} avatarUrl={m.avatarUrl} size={34} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#4A3B2C]">{m.name}</span>
                      {isMe && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnswerDraft(ans?.answer || "");
                            setEditingAnswer(true);
                          }}
                          className="text-[11px] text-[#8F7C68] underline"
                        >
                          수정
                        </button>
                      )}
                    </div>
                    {ans ? (
                      <div className="mt-1 flex items-end justify-between gap-2">
                        <p className="text-[13.5px] text-[#4A3B2C] leading-relaxed">{ans.answer}</p>
                        <button
                          type="button"
                          onClick={() => toggleAnswerHeart(ans.id)}
                          className={`shrink-0 inline-flex items-center gap-0.5 text-[11px] px-2 py-0.5 rounded-full border ${
                            liked
                              ? "bg-[#FCE5E3] border-[#F0B4AC] text-[#C95B4A]"
                              : "bg-white border-[#E5D9C8] text-[#9A8875]"
                          }`}
                        >
                          <Heart className={`w-3 h-3 ${liked ? "fill-current" : ""}`} />
                          {ans.hearts.length > 0 && ans.hearts.length}
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-[#A69583] mt-1">아직 답변 기다리는 중...</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. 따뜻한 가족 우체통 (엽서 & 금요일 밤 타임캡슐) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <Mail className="w-4 h-4 text-[#D97B66]" />
            <h2 className="font-bold text-sm text-[#4A3B2C]">우리집 우체통</h2>
          </div>
          <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="px-3.5 py-1.5 rounded-full bg-[#4A3B2C] text-[#FFFDF9] text-xs font-bold inline-flex items-center gap-1.5 shadow-sm active:scale-95"
          >
            <PenLine className="w-3.5 h-3.5" />
            엽서 쓰기
          </button>
        </div>

        <div className="space-y-3.5">
          {postcards.map((card) => {
            const sender = getMember(card.fromId);
            const receiverName =
              card.toId === "all" ? "우리 가족 모두" : getMember(card.toId).name;
            const style = PAPER_STYLES[card.paperColor] || PAPER_STYLES.cream;
            const isLocked =
              Boolean(card.unlockAt) &&
              new Date(card.unlockAt!).getTime() > nowMs &&
              card.fromId !== currentMemberId;
            const liked = currentMemberId ? card.likes.includes(currentMemberId) : false;

            return (
              <article
                key={card.id}
                className={`rounded-[22px] border-[1.5px] p-4 shadow-sm ${style.bg} ${style.border}`}
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-dashed border-[#DFD2BF]">
                  <div className="flex items-center gap-2">
                    <AnimalAvatar
                      animalType={sender.animalType}
                      avatarUrl={sender.avatarUrl}
                      size={32}
                    />
                    <div>
                      <p className="text-xs font-bold text-[#4A3B2C]">
                        {sender.name} <span className="font-normal text-[#8F7C68]">→</span>{" "}
                        {receiverName}
                      </p>
                      <p className="text-[10px] text-[#9A8875]">
                        {formatRelativeTime(card.createdAt)}
                      </p>
                    </div>
                  </div>
                  {card.unlockAt && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFFDF9] border border-[#E2D4C0] text-[#8F6540] whitespace-nowrap shrink-0">
                      <Lock className="w-3 h-3" />
                      금요일 타임캡슐
                    </span>
                  )}
                </div>

                {isLocked ? (
                  <div className="py-5 text-center space-y-1.5">
                    <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/80 border border-[#E2D4C0] text-xl">
                      💌
                    </div>
                    <p className="font-hand text-base font-bold text-[#5C4B3B]">
                      금요일 밤에 열리는 비밀 엽서예요!
                    </p>
                    <p className="text-[11px] text-[#8F7C68]">
                      개봉 예정: {formatShortDateTime(card.unlockAt!)}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm leading-[1.75] text-[#4A3B2C] whitespace-pre-wrap">
                    {card.message}
                  </p>
                )}

                <div className="mt-3 pt-2 flex items-center justify-between">
                  <span className="font-hand text-xs text-[#9A8875]">
                    {card.unlockAt && !isLocked ? "✨ 타임캡슐이 열렸어요" : "행복우리집 우체통"}
                  </span>
                  <button
                    type="button"
                    onClick={() => togglePostcardLike(card.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border transition-colors ${
                      liked
                        ? "bg-[#FCE5E3] border-[#F0B4AC] text-[#C95B4A] font-bold"
                        : "bg-white/80 border-[#E5D9C8] text-[#8F7C68]"
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${liked ? "fill-current" : ""}`} />
                    {card.likes.length > 0 ? card.likes.length : "공감"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 엽서 쓰기 모달 */}
      {composeOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3B2E22]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
          onClick={() => setComposeOpen(false)}
        >
          <form
            onSubmit={handleSendPostcard}
            onClick={(e) => e.stopPropagation()}
            className="animate-pop-in w-full max-w-md bg-[#FFFDF9] rounded-t-[28px] sm:rounded-[26px] border-t-2 sm:border-2 border-[#E5D9C8] p-5 modal-bottom-safe space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#4A3B2C]">따뜻한 엽서 쓰기 💌</h3>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="p-1 text-[#7C6A58]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 받는 사람 */}
            <div>
              <label className="block text-xs font-bold text-[#7C6A58] mb-1.5">받는 사람</label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setToId("all")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                    toId === "all"
                      ? "bg-[#4A3B2C] text-white border-[#4A3B2C]"
                      : "bg-[#FAF6F0] text-[#5C4B3B] border-[#E2D4C0]"
                  }`}
                >
                  🏡 가족 모두
                </button>
                {members
                  .filter((m) => m.id !== currentMemberId)
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setToId(m.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                        toId === m.id
                          ? "bg-[#4A3B2C] text-white border-[#4A3B2C]"
                          : "bg-[#FAF6F0] text-[#5C4B3B] border-[#E2D4C0]"
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
              </div>
            </div>

            {/* 편지지 색 */}
            <div>
              <label className="block text-xs font-bold text-[#7C6A58] mb-1.5">엽서 색상</label>
              <div className="flex gap-2">
                {(Object.keys(PAPER_STYLES) as PostcardItem["paperColor"][]).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setPaperColor(col)}
                    className={`flex-1 py-1.5 rounded-xl text-xs border-2 ${PAPER_STYLES[col].bg} ${
                      paperColor === col ? "border-[#4A3B2C] font-bold" : PAPER_STYLES[col].border
                    }`}
                  >
                    {PAPER_STYLES[col].label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              required
              placeholder="평소에 쑥스러워 못했던 따뜻한 말 한마디, 응원을 적어보세요."
              className={`w-full p-3.5 rounded-2xl border text-sm text-[#4A3B2C] focus:outline-none resize-none ${PAPER_STYLES[paperColor].bg} ${PAPER_STYLES[paperColor].border}`}
            />

            {/* 금요일 밤 타임캡슐 옵션 */}
            <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#4A3B2C]">🔒 금요일 밤 8시 타임캡슐로 보내기</p>
                <p className="text-[11px] text-[#8F7C68]">주말에 만날 때까지 봉투가 잠겨 있어요</p>
              </div>
              <input
                type="checkbox"
                checked={isTimeCapsule}
                onChange={(e) => setIsTimeCapsule(e.target.checked)}
                className="w-4 h-4 accent-[#4A3B2C]"
              />
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] font-bold text-sm active:scale-[0.98]"
            >
              우체통에 넣기 💌
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
