"use client";

import React, { useState } from "react";
import {
  BookMarked,
  Compass,
  GraduationCap,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Send,
  Sparkles,
  Tag,
} from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { LoungeItem } from "@/types/family";

type SubMode = "common" | "custom" | "scrap" | "chat";

const ISSUE_CATEGORIES = [
  "공통 시사",
  "AI · 과학기술",
  "사회 · 인구",
  "경제 · 경영",
  "기후 · 에너지",
  "의약 · 생명",
  "인문 · 문화",
];

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function LoungeTab() {
  const { currentMember, currentMemberId, getMember, lounge, addLoungeItem, showToast } =
    useFamily();

  const [subMode, setSubMode] = useState<SubMode>("common");
  const [commonLimit, setCommonLimit] = useState(5);
  const [customLimit, setCustomLimit] = useState(5);
  const [scrapLimit, setScrapLimit] = useState(5);
  const [selectedCat, setSelectedCat] = useState("공통 시사");
  const [loadingIssue, setLoadingIssue] = useState(false);

  // 자녀 맞춤 주제 입력
  const [customTopic, setCustomTopic] = useState("");
  const [loadingTopic, setLoadingTopic] = useState(false);

  // 부모님 스크랩 입력
  const [scrapTitle, setScrapTitle] = useState("");
  const [scrapContent, setScrapContent] = useState("");
  const [scrapUrl, setScrapUrl] = useState("");
  const [loadingScrap, setLoadingScrap] = useState(false);

  // AI 입시·시사 멘토 챗
  const [chatContextTitle, setChatContextTitle] = useState<string>("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "안녕! 나는 입학사정관 시선으로 시사와 대입 면접·논술을 함께 고민해 주는 멘토야 🌱\n\n궁금한 시사 개념을 물어보거나, 면접 예상 질문에 대한 네 생각을 적어주면 강점과 보완 포인트를 짚어줄게!",
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const commonItems = lounge.filter((l) => l.kind === "common");
  const customItems = lounge.filter((l) => l.kind === "custom_topic");
  const scrapItems = lounge.filter((l) => l.kind === "parent_scrap");

  const handleGenerateCommon = async () => {
    if (!currentMemberId) return;
    setLoadingIssue(true);
    try {
      const res = await fetch("/api/ai/lounge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "daily_issue",
          category: selectedCat,
          excludeTitles: commonItems.slice(0, 6).map((i) => i.title),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.item?.title) {
        throw new Error(data?.error || `시사 이슈 생성 실패 (HTTP ${res.status})`);
      }
      await addLoungeItem({
        kind: "common",
        ownerId: currentMemberId,
        category: data.item.category || selectedCat,
        title: data.item.title,
        summary: data.item.summary,
        studentView: data.item.studentView,
        admissionsQuestions: data.item.admissionsQuestions || [],
        essayKeywords: data.item.essayKeywords || [],
      });
      showToast(`새 시사 브리핑 도착! (${data.model}) 🌱`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "AI 시사 생성 중 오류가 발생했어요.");
    } finally {
      setLoadingIssue(false);
    }
  };

  const handleGenerateCustomTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTopic.trim() || !currentMemberId) return;
    setLoadingTopic(true);
    try {
      const res = await fetch("/api/ai/lounge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "custom_topic",
          topic: customTopic.trim(),
          studentLabel: `${currentMember?.name || "자녀"} (${currentMember?.roleLabel || "고등학생"})`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.item?.title) {
        throw new Error(data?.error || `맞춤 주제 분석 실패 (HTTP ${res.status})`);
      }
      await addLoungeItem({
        kind: "custom_topic",
        ownerId: currentMemberId,
        category: data.item.category || `맞춤 주제 · ${customTopic.trim()}`,
        title: data.item.title,
        summary: data.item.summary,
        studentView: data.item.studentView,
        admissionsQuestions: data.item.admissionsQuestions || [],
        essayKeywords: data.item.essayKeywords || [],
      });
      setCustomTopic("");
      showToast("맞춤 시사·면접 노트가 완성됐어요 🎯");
    } catch (err) {
      alert(err instanceof Error ? err.message : "AI 분석 중 오류가 발생했어요.");
    } finally {
      setLoadingTopic(false);
    }
  };

  const handleAddScrap = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!scrapTitle.trim() && !scrapContent.trim()) || !currentMemberId) return;
    setLoadingScrap(true);
    try {
      const res = await fetch("/api/ai/lounge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "summarize_scrap",
          title: scrapTitle.trim(),
          content: scrapContent.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.item) {
        throw new Error(data?.error || `스크랩 정리 실패 (HTTP ${res.status})`);
      }
      await addLoungeItem({
        kind: "parent_scrap",
        ownerId: currentMemberId,
        category: data.item.category || "부모님 추천 스크랩",
        title: data.item.title || scrapTitle.trim(),
        summary: data.item.summary,
        studentView: data.item.studentView,
        admissionsQuestions: data.item.admissionsQuestions || [],
        essayKeywords: data.item.essayKeywords || [],
        sourceUrl: scrapUrl.trim() || undefined,
      });
      setScrapTitle("");
      setScrapContent("");
      setScrapUrl("");
      showToast("AI가 대입 포인트까지 정리해 올렸어요 📌");
    } catch (err) {
      alert(err instanceof Error ? err.message : "스크랩 정리 중 오류가 발생했어요.");
    } finally {
      setLoadingScrap(false);
    }
  };

  const handleSendChat = async (e?: React.FormEvent, presetText?: string) => {
    if (e) e.preventDefault();
    const text = (presetText ?? chatInput).trim();
    if (!text || chatLoading) return;

    const nextMessages: ChatMessage[] = [...chatMessages, { role: "user", content: text }];
    setChatMessages(nextMessages);
    if (!presetText) setChatInput("");
    setChatLoading(true);

    try {
      const res = await fetch("/api/ai/lounge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "mentor_chat",
          contextTitle: chatContextTitle,
          messages: nextMessages,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.reply) {
        throw new Error(data?.error || `멘토 응답 실패 (HTTP ${res.status})`);
      }
      setChatMessages([...nextMessages, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setChatMessages([
        ...nextMessages,
        {
          role: "assistant",
          content: `잠깐 연결이 매끄럽지 않았어 😅 (${
            err instanceof Error ? err.message : "다시 시도해 줘!"
          })`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const openPracticeInChat = (item: LoungeItem, question: string) => {
    setChatContextTitle(item.title);
    setSubMode("chat");
    setChatMessages([
      {
        role: "assistant",
        content: `📌 주제: **${item.title}**\n\n입학사정관 예상 질문이야:\n"${question}"\n\n네 생각을 편하게 3~4줄로 적어주면, 입학사정관 관점에서 좋은 점과 더 빛날 포인트를 피드백해 줄게!`,
      },
    ]);
  };

  const renderLoungeCard = (item: LoungeItem) => {
    const owner = getMember(item.ownerId);
    return (
      <article key={item.id} className="doodle-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#DCECD9] text-[#35633C]">
            {item.category}
          </span>
          <span className="text-[11px] text-[#9A8875]">
            {item.kind === "custom_topic"
              ? `${owner.name}의 맞춤 주제`
              : item.kind === "parent_scrap"
              ? `${owner.name} 추천`
              : "공통 시사"}
          </span>
        </div>

        <h3 className="font-bold text-[16px] text-[#4A3B2C] leading-snug">{item.title}</h3>

        <p className="text-[14px] leading-[1.72] text-[#4E3F31] bg-[#FAF6EE] p-3.5 rounded-xl border border-[#EAE0D0]">
          {item.summary}
        </p>

        {/* 입학사정관 & 학생 눈높이 팁 */}
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-[#9A6B42] inline-flex items-center gap-1">
            <GraduationCap className="w-3.5 h-3.5" />
            입학사정관의 시선 · 이렇게 연결해 봐요
          </p>
          <p className="text-[14px] leading-[1.72] text-[#4A3B2C]">{item.studentView}</p>
        </div>

        {/* 면접/논술 예상 질문 */}
        {item.admissionsQuestions.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-bold text-[#4A6E91]">💬 면접 · 논술 예상 질문</p>
            {item.admissionsQuestions.map((q, i) => (
              <div
                key={i}
                className="flex items-start justify-between gap-2.5 bg-[#F3F7FC] border border-[#D4E2F1] p-3 rounded-xl"
              >
                <p className="text-[13.5px] text-[#344A61] leading-[1.6]">
                  Q{i + 1}. {q}
                </p>
                <button
                  type="button"
                  onClick={() => openPracticeInChat(item, q)}
                  className="shrink-0 whitespace-nowrap text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-[#4A6E91] text-white active:scale-95"
                >
                  연습하기
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 키워드 */}
        {item.essayKeywords.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {item.essayKeywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-0.5 text-xs px-2.5 py-1 rounded-full bg-[#FAF6F0] border border-[#E5D9C8] text-[#6E5C4A]"
              >
                <Tag className="w-3 h-3" />
                {kw}
              </span>
            ))}
          </div>
        )}

        {item.sourceUrl && (
          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-xs text-[#5C86B0] underline pt-1"
          >
            원문 기사 / 자료 바로가기 →
          </a>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-4">
      {/* 라운지 헤더 */}
      <section className="doodle-card washi-tape washi-tape-sage p-4 pt-6 space-y-3">
        <div>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8E0F4] text-[#57417B]">
            번외 메뉴 · 시사 & 대입
          </span>
          <h2 className="font-bold text-base text-[#4A3B2C] mt-1.5">
            🌱 똑똑 라운지 (면접 · 논술 한 스푼)
          </h2>
          <p className="text-xs text-[#7C6A58] mt-0.5">
            고등학생 눈높이로 읽는 요즘 시사와 입학사정관 관점 핵심 질문
          </p>
        </div>

        {/* 4개 서브 탭 */}
        <div className="grid grid-cols-4 gap-1.5 bg-[#FAF6F0] p-1 rounded-2xl border border-[#EAE0D0]">
          {[
            { id: "common" as SubMode, label: "공통 시사", icon: Compass },
            { id: "custom" as SubMode, label: "내 주제", icon: Sparkles },
            { id: "scrap" as SubMode, label: "스크랩", icon: BookMarked },
            { id: "chat" as SubMode, label: "AI 멘토", icon: MessageSquareText },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubMode(id)}
              className={`py-2 rounded-xl text-[11px] font-bold flex flex-col items-center gap-0.5 transition-all ${
                subMode === id
                  ? "bg-[#4A3B2C] text-[#FFFDF9] shadow-xs"
                  : "text-[#7C6A58]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* 1. 공통 시사 */}
      {subMode === "common" && (
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {ISSUE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border ${
                  selectedCat === cat
                    ? "bg-[#5B8C64] text-white border-[#5B8C64]"
                    : "bg-[#FFFDF9] text-[#7C6A58] border-[#E5D9C8]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={loadingIssue}
            onClick={handleGenerateCommon}
            className="w-full py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-dashed border-[#C9B79E] text-xs font-bold text-[#4A3B2C] inline-flex items-center justify-center gap-1.5 hover:bg-[#FAF6EE] active:scale-[0.99] disabled:opacity-60"
          >
            {loadingIssue ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#5B8C64]" />
                AI가 [{selectedCat}] 핵심 이슈를 정리하는 중...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-[#5B8C64]" />
                AI에게 [{selectedCat}] 새 시사 브리핑 받기
              </>
            )}
          </button>

          <div className="space-y-3.5">
            {commonItems.slice(0, commonLimit).map(renderLoungeCard)}
            {commonItems.length > commonLimit && (
              <button
                type="button"
                onClick={() => setCommonLimit((c) => c + 5)}
                className="w-full py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#E5D9C8] text-xs font-bold text-[#5C4B3B] active:scale-[0.99]"
              >
                이전 시사 글 더 보기 ({commonItems.length - commonLimit}개 남음)
              </button>
            )}
          </div>
        </div>
      )}

      {/* 2. 자녀별 관심 주제 직접 입력 */}
      {subMode === "custom" && (
        <div className="space-y-3.5">
          <form onSubmit={handleGenerateCustomTopic} className="doodle-card p-4 space-y-2.5">
            <p className="text-xs font-bold text-[#4A3B2C]">
              🎯 {currentMember?.name}님이 궁금한 진로·탐구 주제를 적어보세요
            </p>
            <p className="text-[11px] text-[#8F7C68]">
              예: AI 반도체, 의대 정원, 바이오 신약, 행동경제학, 국제분쟁, 건축 친환경 소재 등
            </p>
            <div className="flex items-center gap-2 w-full min-w-0">
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="관심 키워드나 주제를 입력..."
                className="flex-1 min-w-0 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm"
              />
              <button
                type="submit"
                disabled={loadingTopic}
                className="px-4 py-2.5 rounded-xl bg-[#4A3B2C] text-white text-xs font-bold shrink-0 whitespace-nowrap inline-flex items-center gap-1 disabled:opacity-60"
              >
                {loadingTopic ? <Loader2 className="w-4 h-4 animate-spin" /> : "분석"}
              </button>
            </div>
          </form>

          {customItems.length === 0 ? (
            <div className="doodle-card-dashed p-6 text-center text-xs text-[#8F7C68]">
              아들·딸 각자 관심 있는 주제를 입력하면,
              <br />
              입학사정관 시선의 시사 브리핑과 예상 면접 질문이 여기에 차곡차곡 쌓여요!
            </div>
          ) : (
            <div className="space-y-3.5">
              {customItems.slice(0, customLimit).map(renderLoungeCard)}
              {customItems.length > customLimit && (
                <button
                  type="button"
                  onClick={() => setCustomLimit((c) => c + 5)}
                  className="w-full py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#E5D9C8] text-xs font-bold text-[#5C4B3B] active:scale-[0.99]"
                >
                  이전 맞춤 주제 더 보기 ({customItems.length - customLimit}개 남음)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. 부모님 추천 스크랩 */}
      {subMode === "scrap" && (
        <div className="space-y-3.5">
          <form onSubmit={handleAddScrap} className="doodle-card p-4 space-y-2.5">
            <p className="text-xs font-bold text-[#4A3B2C]">
              📌 아이들에게 공유하고 싶은 기사·자료 올리기
            </p>
            <p className="text-[11px] text-[#8F7C68]">
              제목과 내용(또는 링크)을 넣으면 AI가 3줄 요약 + 대입 면접 포인트를 붙여드려요.
            </p>
            <input
              type="text"
              value={scrapTitle}
              onChange={(e) => setScrapTitle(e.target.value)}
              placeholder="기사 제목 또는 주제"
              className="w-full px-3.5 py-2 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm"
            />
            <textarea
              value={scrapContent}
              onChange={(e) => setScrapContent(e.target.value)}
              rows={3}
              placeholder="기사 핵심 내용이나 아이들에게 전하고 싶은 메모를 붙여넣어 주세요"
              className="w-full px-3.5 py-2 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm resize-none"
            />
            <input
              type="url"
              value={scrapUrl}
              onChange={(e) => setScrapUrl(e.target.value)}
              placeholder="원문 링크 (선택: https://...)"
              className="w-full px-3.5 py-2 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-xs"
            />
            <button
              type="submit"
              disabled={loadingScrap}
              className="w-full py-2.5 rounded-xl bg-[#4A3B2C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {loadingScrap ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  AI가 요약 · 대입 포인트 정리 중...
                </>
              ) : (
                "AI 요약해서 공유하기"
              )}
            </button>
          </form>

          {scrapItems.length === 0 ? (
            <div className="doodle-card-dashed p-6 text-center text-xs text-[#8F7C68]">
              아직 공유된 스크랩이 없어요. 좋은 기사를 발견하면 여기에 올려주세요!
            </div>
          ) : (
            <div className="space-y-3.5">
              {scrapItems.slice(0, scrapLimit).map(renderLoungeCard)}
              {scrapItems.length > scrapLimit && (
                <button
                  type="button"
                  onClick={() => setScrapLimit((c) => c + 5)}
                  className="w-full py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#E5D9C8] text-xs font-bold text-[#5C4B3B] active:scale-[0.99]"
                >
                  이전 스크랩 더 보기 ({scrapItems.length - scrapLimit}개 남음)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. AI 입시·시사 멘토 챗 */}
      {subMode === "chat" && (
        <div className="doodle-card p-4 flex flex-col space-y-3">
          {chatContextTitle && (
            <div className="text-[11px] bg-[#F3F7FC] text-[#344A61] px-3 py-1.5 rounded-xl border border-[#D4E2F1] flex items-center justify-between">
              <span className="truncate">연습 주제: {chatContextTitle}</span>
              <button
                type="button"
                onClick={() => setChatContextTitle("")}
                className="text-[10px] underline shrink-0 ml-2"
              >
                해제
              </button>
            </div>
          )}

          <div className="space-y-2.5 max-h-[46vh] overflow-y-auto pr-1">
            {chatMessages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-[13.5px] leading-[1.65] whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-[#4A3B2C] text-[#FFFDF9] rounded-br-sm"
                      : "bg-[#FAF6EE] border border-[#EAE0D0] text-[#4A3B2C] rounded-bl-sm"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-[#FAF6EE] border border-[#EAE0D0] text-xs text-[#8F7C68] inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  입학사정관 멘토가 생각을 정리하는 중...
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSendChat} className="flex items-center gap-2 w-full min-w-0 pt-2 border-t border-dashed border-[#E6D9C5]">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="시사 질문이나 면접 답변을 적어보세요..."
              className="flex-1 min-w-0 w-full px-3.5 py-2.5 rounded-full bg-[#FAF6F0] border border-[#E2D4C0] text-xs focus:outline-none"
            />
            <button
              type="submit"
              disabled={chatLoading}
              className="px-3.5 py-2.5 rounded-full bg-[#5B8C64] text-white shrink-0 inline-flex items-center justify-center disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
