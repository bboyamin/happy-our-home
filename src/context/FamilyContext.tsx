"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  AlbumItem,
  AnimalType,
  FamilyCoupon,
  FamilyMember,
  LoungeItem,
  MemberId,
  PackingItem,
  PokeItem,
  PostcardItem,
  QuestionAnswer,
  QuizHistoryEntry,
  QuizStats,
  SpecialDday,
  WeekendWish,
} from "@/types/family";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { DEFAULT_LOUNGE_ITEMS } from "@/data/defaultLoungeIssues";
import {
  calculateDday,
  formatShortDateTime,
  getKstNow,
  getNextFridayYmd,
  getStartOfCurrentWeekKstIso,
  toYmd,
} from "@/lib/dateUtils";

const DEFAULT_QUIZ_STATS: QuizStats = {
  points: 0,
  totalEarned: 0,
  totalSolved: 0,
  totalCorrect: 0,
  perfectRounds: 0,
  dailyDate: "",
  dailyEarned: 0,
  recent: [],
};

function parseMemberMeta(raw: unknown): { blockBlastBest: number; quizStats: QuizStats } {
  if (typeof raw !== "string" || !raw.trim()) {
    return { blockBlastBest: 0, quizStats: { ...DEFAULT_QUIZ_STATS, recent: [] } };
  }
  if (raw.startsWith("bb:")) {
    return {
      blockBlastBest: Number(raw.slice(3)) || 0,
      quizStats: { ...DEFAULT_QUIZ_STATS, recent: [] },
    };
  }
  try {
    const parsed = JSON.parse(raw) as { bb?: number; qs?: Partial<QuizStats> };
    return {
      blockBlastBest: Number(parsed.bb) || 0,
      quizStats: {
        ...DEFAULT_QUIZ_STATS,
        ...(parsed.qs || {}),
        recent: Array.isArray(parsed.qs?.recent) ? parsed.qs!.recent.slice(0, 5) : [],
      },
    };
  } catch {
    return { blockBlastBest: 0, quizStats: { ...DEFAULT_QUIZ_STATS, recent: [] } };
  }
}

function serializeMemberMeta(blockBlastBest: number, quizStats: QuizStats): string {
  return JSON.stringify({
    bb: blockBlastBest || 0,
    qs: {
      ...quizStats,
      recent: (quizStats.recent || []).slice(0, 5),
    },
  });
}

const STORAGE_KEY = "happy_our_home_local_v1";
const PROFILE_KEY = "happy_our_home_current_member";

const DEFAULT_MEMBERS: FamilyMember[] = [
  {
    id: "dad",
    name: "아빠",
    roleLabel: "든든한 아빠",
    animalType: "bear",
    avatarUrl: null,
    statusEmoji: "☕",
    statusText: "오늘도 우리 가족 응원해!",
    returnDate: null,
    updatedAt: new Date().toISOString(),
  },
  {
    id: "mom",
    name: "엄마",
    roleLabel: "따뜻한 엄마",
    animalType: "rabbit",
    avatarUrl: null,
    statusEmoji: "🌷",
    statusText: "주말에 맛있는 거 해줄게",
    returnDate: null,
    updatedAt: new Date().toISOString(),
  },
  {
    id: "son",
    name: "아들",
    roleLabel: "빛나는 주의 아들",
    animalType: "dog",
    avatarUrl: null,
    statusEmoji: "📚",
    statusText: "야자 끝나고 쉴게요!",
    returnDate: null, // null이면 매주 금요일 저녁 자동 계산
    updatedAt: new Date().toISOString(),
  },
  {
    id: "daughter",
    name: "딸",
    roleLabel: "사랑받는 주의 딸",
    animalType: "cat",
    avatarUrl: null,
    statusEmoji: "🍓",
    statusText: "금요일아 얼른 와라~",
    returnDate: null, // null이면 매주 금요일 저녁 자동 계산
    updatedAt: new Date().toISOString(),
  },
];

const SEED_POSTCARDS: PostcardItem[] = [
  {
    id: "seed-pc-1",
    fromId: "dad",
    toId: "all",
    paperColor: "butter",
    message:
      "우리 아들도 딸도 기숙사에서 정말 고생 많지? 평일엔 떨어져 있어도 아빠 엄마가 매일 기도하고 응원하고 있어. 금요일에 웃으면서 만나자!",
    unlockAt: null,
    likes: ["mom", "son", "daughter"],
    readBy: ["mom", "son", "daughter"],
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
  {
    id: "seed-pc-2",
    fromId: "mom",
    toId: "daughter",
    paperColor: "peach",
    message: "감기 조심하고 저녁 꼭 챙겨 먹어~ 이번 주말에 딸 좋아하는 딸기랑 파스타 해줄게 🍓",
    unlockAt: null,
    likes: ["daughter"],
    readBy: ["daughter"],
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
];

const SEED_WISHES: WeekendWish[] = [
  {
    id: "seed-wish-1",
    memberId: "son",
    foodName: "엄마표 김치찌개 + 계란말이",
    category: "집밥",
    note: "기숙사 밥 먹다 보니 집밥이 제일 땡겨요",
    accepted: true,
    acceptedBy: "mom",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
  },
  {
    id: "seed-wish-2",
    memberId: "daughter",
    foodName: "요거트 아이스크림 & 딸기",
    category: "간식",
    note: "금요일 밤에 넷이 같이 먹어요!",
    accepted: false,
    acceptedBy: null,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
  },
];

const SEED_PACKING: PackingItem[] = [
  {
    id: "seed-pack-1",
    memberId: "son",
    itemText: "비타민 / 유산균 기숙사 챙겨가기",
    checked: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "seed-pack-2",
    memberId: "daughter",
    itemText: "체육복 빨래 & 접이식 우산",
    checked: false,
    createdAt: new Date().toISOString(),
  },
];

const SEED_COUPONS: FamilyCoupon[] = [
  {
    id: "seed-cp-1",
    fromId: "dad",
    toId: "son",
    title: "아빠 전용 픽업 + 카페 1잔권",
    emoji: "🚗",
    description: "원하는 음료 아무거나 골라!",
    used: false,
    usedAt: null,
    createdAt: new Date().toISOString(),
  },
  {
    id: "seed-cp-2",
    fromId: "mom",
    toId: "daughter",
    title: "주말 야식 메뉴 결정권",
    emoji: "🍗",
    description: "이번 주말 야식은 딸이 고르는 걸로!",
    used: false,
    usedAt: null,
    createdAt: new Date().toISOString(),
  },
];

interface LocalBundle {
  members: FamilyMember[];
  pokes: PokeItem[];
  postcards: PostcardItem[];
  answers: QuestionAnswer[];
  wishes: WeekendWish[];
  packing: PackingItem[];
  coupons: FamilyCoupon[];
  albums: AlbumItem[];
  lounge: LoungeItem[];
  specialDdays: SpecialDday[];
}

function makeUid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function clipText(raw: string, maxLen = 80): string {
  const oneLine = raw.replace(/\s+/g, " ").trim();
  if (oneLine.length <= maxLen) return oneLine;
  return `${oneLine.slice(0, maxLen).trimEnd()}…`;
}

async function sendFamilyPush(payload: {
  title: string;
  message: string;
  targetMemberId?: MemberId | "all";
  excludeMemberId?: MemberId;
  url?: string;
}) {
  try {
    await fetch("/api/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // 푸시 실패는 앱 동작을 막지 않음
  }
}

interface FamilyContextValue {
  ready: boolean;
  currentMemberId: MemberId | null;
  currentMember: FamilyMember | null;
  selectMember: (id: MemberId) => void;
  clearMember: () => void;

  members: FamilyMember[];
  getMember: (id: MemberId) => FamilyMember;
  updateMemberProfile: (
    id: MemberId,
    patch: Partial<Pick<FamilyMember, "name" | "animalType" | "avatarUrl" | "statusEmoji" | "statusText" | "returnDate">>
  ) => Promise<void>;
  updateMemberPin: (id: MemberId, pinCode: string | null) => Promise<boolean>;
  updateBlockBlastBest: (score: number) => Promise<void>;
  recordQuizRound: (result: {
    subject: string;
    grade: string;
    correct: number;
    total: number;
  }) => Promise<{ earnedPoints: number; dailyLimitReached: boolean }>;
  awardFlashcardBonus: (dateYmd: string, subjectLabel: string) => Promise<number>;
  redeemQuizReward: (reward: {
    cost: number;
    title: string;
    emoji: string;
    description: string;
  }) => Promise<boolean>;

  pokes: PokeItem[];
  sendPoke: (toId: MemberId, emoji: string, label: string) => Promise<void>;

  postcards: PostcardItem[];
  addPostcard: (data: {
    toId: MemberId | "all";
    paperColor: PostcardItem["paperColor"];
    message: string;
    unlockAt?: string | null;
  }) => Promise<void>;
  togglePostcardLike: (id: string) => Promise<void>;
  markPostcardsAsRead: (ids: string[]) => Promise<void>;

  answers: QuestionAnswer[];
  saveQuestionAnswer: (questionKey: string, questionText: string, answer: string) => Promise<void>;
  toggleAnswerHeart: (id: string) => Promise<void>;

  wishes: WeekendWish[];
  addWish: (foodName: string, category: WeekendWish["category"], note?: string) => Promise<void>;
  toggleWishAccept: (id: string) => Promise<void>;
  deleteWish: (id: string) => Promise<void>;

  packing: PackingItem[];
  addPackingItem: (itemText: string) => Promise<void>;
  togglePackingItem: (id: string) => Promise<void>;
  deletePackingItem: (id: string) => Promise<void>;

  coupons: FamilyCoupon[];
  addCoupon: (toId: MemberId, title: string, emoji: string, description?: string) => Promise<void>;
  useCoupon: (id: string) => Promise<void>;

  albums: AlbumItem[];
  hasMoreAlbums: boolean;
  loadingMoreAlbums: boolean;
  loadMoreAlbums: () => Promise<void>;
  addAlbumItem: (item: Omit<AlbumItem, "id" | "likes" | "comments" | "createdAt">) => Promise<void>;
  deleteAlbumItem: (id: string) => Promise<void>;
  toggleAlbumLike: (id: string) => Promise<void>;
  addAlbumComment: (albumId: string, content: string) => Promise<void>;

  lounge: LoungeItem[];
  addLoungeItem: (item: Omit<LoungeItem, "id" | "createdAt">) => Promise<void>;

  specialDdays: SpecialDday[];
  addSpecialDday: (title: string, targetDate: string, emoji: string, ownerId?: MemberId | "all") => Promise<void>;
  deleteSpecialDday: (id: string) => Promise<void>;

  toastMessage: string | null;
  showToast: (msg: string) => void;
  refreshData: () => Promise<void>;
}

const FamilyContext = createContext<FamilyContextValue | null>(null);

export function FamilyProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [currentMemberId, setCurrentMemberId] = useState<MemberId | null>(null);

  const [members, setMembers] = useState<FamilyMember[]>(DEFAULT_MEMBERS);
  const [pokes, setPokes] = useState<PokeItem[]>([]);
  const [postcards, setPostcards] = useState<PostcardItem[]>(SEED_POSTCARDS);
  const [answers, setAnswers] = useState<QuestionAnswer[]>([]);
  const [wishes, setWishes] = useState<WeekendWish[]>(SEED_WISHES);
  const [packing, setPacking] = useState<PackingItem[]>(SEED_PACKING);
  const [coupons, setCoupons] = useState<FamilyCoupon[]>(SEED_COUPONS);
  const [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [hasMoreAlbums, setHasMoreAlbums] = useState(false);
  const [loadingMoreAlbums, setLoadingMoreAlbums] = useState(false);
  const [lounge, setLounge] = useState<LoungeItem[]>(DEFAULT_LOUNGE_ITEMS);
  const [specialDdays, setSpecialDdays] = useState<SpecialDday[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // 로컬 저장소 동기화 (Supabase 미연결 시)
  const persistLocal = useCallback((bundle: LocalBundle) => {
    if (isSupabaseConfigured || typeof window === "undefined") return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
    } catch {
      // quota exceeded ignore
    }
  }, []);

  // 초기 데이터 로드
  const loadFromSupabase = useCallback(async () => {
    const sb = getSupabaseClient();
    if (!sb) return;

    const [
      memRes,
      pokeRes,
      pcRes,
      ansRes,
      wishRes,
      packRes,
      cpRes,
      albRes,
      cmtRes,
      lngRes,
      ddRes,
    ] = await Promise.all([
      sb.from("family_members").select("*"),
      sb.from("pokes").select("*").order("created_at", { ascending: false }).limit(20),
      sb.from("postcards").select("*").order("created_at", { ascending: false }).limit(50),
      sb.from("question_answers").select("*").order("created_at", { ascending: true }),
      sb.from("weekend_wishes").select("*").order("created_at", { ascending: false }),
      sb.from("packing_items").select("*").order("created_at", { ascending: false }),
      sb.from("family_coupons").select("*").order("created_at", { ascending: false }),
      sb.from("album_items").select("*").order("created_at", { ascending: false }).limit(60),
      sb.from("album_comments").select("*").order("created_at", { ascending: true }),
      sb.from("lounge_items").select("*").order("created_at", { ascending: false }).limit(40),
      sb.from("special_ddays").select("*").order("target_date", { ascending: true }),
    ]);

    if (memRes.data && memRes.data.length > 0) {
      const order: MemberId[] = ["dad", "mom", "son", "daughter"];
      const mapped: FamilyMember[] = memRes.data.map((m) => {
        const meta = parseMemberMeta(m.custom_dday_label);
        return {
          id: m.id as MemberId,
          name: m.name,
          roleLabel: m.role_label,
          animalType: (m.animal_type || "bear") as AnimalType,
          avatarUrl: m.avatar_url,
          statusEmoji: m.status_emoji || "🍀",
          statusText: m.status_text || "",
          returnDate: m.return_date,
          pinCode: m.pin_code || null,
          blockBlastBest: meta.blockBlastBest,
          quizStats: meta.quizStats,
          updatedAt: m.updated_at,
        };
      });
      mapped.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      setMembers(mapped);
    }

    if (pokeRes.data) {
      setPokes(
        pokeRes.data.map((p) => ({
          id: p.id,
          fromId: p.from_id,
          toId: p.to_id,
          emoji: p.emoji,
          label: p.label,
          createdAt: p.created_at,
        }))
      );
    }

    if (pcRes.data) {
      setPostcards(
        pcRes.data.map((p) => ({
          id: p.id,
          fromId: p.from_id,
          toId: p.to_id,
          paperColor: p.paper_color || "cream",
          message: p.message,
          unlockAt: p.unlock_at,
          likes: Array.isArray(p.likes) ? p.likes : [],
          readBy: Array.isArray(p.read_by) ? p.read_by : [],
          createdAt: p.created_at,
        }))
      );
    }

    if (ansRes.data) {
      setAnswers(
        ansRes.data.map((a) => ({
          id: a.id,
          questionKey: a.question_key,
          questionText: a.question_text,
          memberId: a.member_id,
          answer: a.answer,
          hearts: a.hearts || [],
          createdAt: a.created_at,
        }))
      );
    }

    if (wishRes.data) {
      const startOfWeekIso = getStartOfCurrentWeekKstIso();
      const startOfWeekMs = new Date(startOfWeekIso).getTime();
      const expiredIds: string[] = [];
      const currentWeekWishes: WeekendWish[] = [];

      for (const w of wishRes.data) {
        if (new Date(w.created_at).getTime() < startOfWeekMs) {
          expiredIds.push(w.id);
        } else {
          currentWeekWishes.push({
            id: w.id,
            memberId: w.member_id,
            foodName: w.food_name,
            category: w.category,
            note: w.note || "",
            accepted: Boolean(w.accepted),
            acceptedBy: w.accepted_by,
            createdAt: w.created_at,
          });
        }
      }

      setWishes(currentWeekWishes);

      // 지난주(월요일 00:00 이전) 메뉴는 주말이 지나면 DB에서 자동 초기화
      if (expiredIds.length > 0) {
        void sb.from("weekend_wishes").delete().in("id", expiredIds);
      }
    }

    if (packRes.data) {
      setPacking(
        packRes.data.map((p) => ({
          id: p.id,
          memberId: p.member_id,
          itemText: p.item_text,
          checked: Boolean(p.checked),
          createdAt: p.created_at,
        }))
      );
    }

    if (cpRes.data) {
      setCoupons(
        cpRes.data.map((c) => ({
          id: c.id,
          fromId: c.from_id,
          toId: c.to_id,
          title: c.title,
          emoji: c.emoji || "🎟️",
          description: c.description || "",
          used: Boolean(c.used),
          usedAt: c.used_at,
          createdAt: c.created_at,
        }))
      );
    }

    if (albRes.data) {
      const commentsByAlbum: Record<string, AlbumItem["comments"]> = {};
      (cmtRes.data || []).forEach((cm) => {
        if (!commentsByAlbum[cm.album_id]) commentsByAlbum[cm.album_id] = [];
        commentsByAlbum[cm.album_id].push({
          id: cm.id,
          albumId: cm.album_id,
          memberId: cm.member_id,
          content: cm.content,
          createdAt: cm.created_at,
        });
      });

      setAlbums(
        albRes.data.map((al) => ({
          id: al.id,
          driveFileId: al.drive_file_id,
          fileName: al.file_name,
          mimeType: al.mime_type || "image/jpeg",
          previewUrl: al.preview_url,
          caption: al.caption || "",
          uploadedBy: al.uploaded_by,
          takenLabel: al.taken_label || "",
          likes: al.likes || [],
          comments: commentsByAlbum[al.id] || [],
          createdAt: al.created_at,
        }))
      );
      setHasMoreAlbums(albRes.data.length >= 60);
    }

    if (lngRes.data && lngRes.data.length > 0) {
      setLounge(
        lngRes.data.map((l) => ({
          id: l.id,
          kind: l.kind,
          ownerId: l.owner_id,
          category: l.category,
          title: l.title,
          summary: l.summary,
          studentView: l.student_view,
          admissionsQuestions: Array.isArray(l.admissions_questions) ? l.admissions_questions : [],
          essayKeywords: l.essay_keywords || [],
          sourceUrl: l.source_url || undefined,
          createdAt: l.created_at,
        }))
      );
    }

    if (ddRes.data) {
      const todayYmd = toYmd(getKstNow());
      const expiredIds: string[] = [];
      const activeDdays: SpecialDday[] = [];

      for (const d of ddRes.data) {
        if (d.target_date && d.target_date < todayYmd) {
          expiredIds.push(d.id);
        } else {
          activeDdays.push({
            id: d.id,
            title: d.title,
            targetDate: d.target_date,
            emoji: d.emoji || "🎉",
            ownerId: d.owner_id || "all",
          });
        }
      }

      setSpecialDdays(activeDdays);

      // 지난 D-Day는 DB에서도 자동 정리
      if (expiredIds.length > 0) {
        void sb.from("special_ddays").delete().in("id", expiredIds);
      }
    }
  }, []);

  useEffect(() => {
    const savedProfile = typeof window !== "undefined" ? localStorage.getItem(PROFILE_KEY) : null;
    if (savedProfile === "dad" || savedProfile === "mom" || savedProfile === "son" || savedProfile === "daughter") {
      setCurrentMemberId(savedProfile);
    }

    if (isSupabaseConfigured) {
      loadFromSupabase().finally(() => setReady(true));
      const sb = getSupabaseClient();
      const channel = sb
        ? sb
            .channel("happy-home-realtime")
            .on("postgres_changes", { event: "*", schema: "public" }, () => {
              void loadFromSupabase();
            })
            .subscribe()
        : null;

      // 앱을 백그라운드에서 다시 열거나 포커스할 때 즉시 최신 데이터 동기화
      const handleVisibility = () => {
        if (document.visibilityState === "visible") {
          void loadFromSupabase();
        }
      };
      const handleFocus = () => {
        void loadFromSupabase();
      };
      document.addEventListener("visibilitychange", handleVisibility);
      window.addEventListener("focus", handleFocus);

      // 앱 사용 중에도 15초마다 자동 동기화 (Realtime 미활성 테이블 보완)
      const pollTimer = window.setInterval(() => {
        if (document.visibilityState === "visible") {
          void loadFromSupabase();
        }
      }, 15000);

      return () => {
        document.removeEventListener("visibilitychange", handleVisibility);
        window.removeEventListener("focus", handleFocus);
        window.clearInterval(pollTimer);
        if (sb && channel) {
          sb.removeChannel(channel);
        }
      };
    } else {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<LocalBundle>;
          if (parsed.members) setMembers(parsed.members);
          if (parsed.pokes) setPokes(parsed.pokes);
          if (parsed.postcards) {
            setPostcards(
              parsed.postcards.map((p) => ({
                ...p,
                likes: Array.isArray(p.likes) ? p.likes : [],
                readBy: Array.isArray(p.readBy) ? p.readBy : [],
              }))
            );
          }
          if (parsed.answers) setAnswers(parsed.answers);
          if (parsed.wishes) setWishes(parsed.wishes);
          if (parsed.packing) setPacking(parsed.packing);
          if (parsed.coupons) setCoupons(parsed.coupons);
          if (parsed.albums) setAlbums(parsed.albums);
          if (parsed.lounge && parsed.lounge.length > 0) setLounge(parsed.lounge);
          if (parsed.specialDdays) {
            const todayYmd = toYmd(getKstNow());
            setSpecialDdays(parsed.specialDdays.filter((d) => !d.targetDate || d.targetDate >= todayYmd));
          }
        }
      } catch {
        // ignore broken localStorage
      }
      setReady(true);
    }
  }, [loadFromSupabase]);

  // 로컬 모드 자동 저장
  useEffect(() => {
    if (!ready || isSupabaseConfigured) return;
    persistLocal({
      members,
      pokes,
      postcards,
      answers,
      wishes,
      packing,
      coupons,
      albums,
      lounge,
      specialDdays,
    });
  }, [
    ready,
    members,
    pokes,
    postcards,
    answers,
    wishes,
    packing,
    coupons,
    albums,
    lounge,
    specialDdays,
    persistLocal,
  ]);

  // PWA 서비스 워커 등록
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
    }
  }, []);

  const selectMember = useCallback((id: MemberId) => {
    setCurrentMemberId(id);
    if (typeof window !== "undefined") {
      localStorage.setItem(PROFILE_KEY, id);
    }
  }, []);

  const clearMember = useCallback(() => {
    setCurrentMemberId(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem(PROFILE_KEY);
    }
  }, []);

  const getMember = useCallback(
    (id: MemberId): FamilyMember => {
      return members.find((m) => m.id === id) || DEFAULT_MEMBERS[0];
    },
    [members]
  );

  const currentMember = currentMemberId ? getMember(currentMemberId) : null;

  const updateMemberProfile = useCallback(
    async (
      id: MemberId,
      patch: Partial<Pick<FamilyMember, "name" | "animalType" | "avatarUrl" | "statusEmoji" | "statusText" | "returnDate">>
    ) => {
      const nowIso = new Date().toISOString();
      setMembers((prev) =>
        prev.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: nowIso } : m))
      );

      const sb = getSupabaseClient();
      if (sb) {
        const dbPatch: Record<string, unknown> = { updated_at: nowIso };
        if (patch.name !== undefined) dbPatch.name = patch.name;
        if (patch.animalType !== undefined) dbPatch.animal_type = patch.animalType;
        if (patch.avatarUrl !== undefined) dbPatch.avatar_url = patch.avatarUrl;
        if (patch.statusEmoji !== undefined) dbPatch.status_emoji = patch.statusEmoji;
        if (patch.statusText !== undefined) dbPatch.status_text = patch.statusText;
        if (patch.returnDate !== undefined) dbPatch.return_date = patch.returnDate;
        await sb.from("family_members").update(dbPatch).eq("id", id);
      }
      showToast("저장되었어요 🌿");
    },
    [showToast]
  );

  const updateMemberPin = useCallback(
    async (id: MemberId, pinCode: string | null): Promise<boolean> => {
      const nowIso = new Date().toISOString();
      setMembers((prev) =>
        prev.map((m) => (m.id === id ? { ...m, pinCode, updatedAt: nowIso } : m))
      );

      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb
          .from("family_members")
          .update({ pin_code: pinCode, updated_at: nowIso })
          .eq("id", id);
        if (error) {
          console.error("[updateMemberPin error]", error);
          showToast("DB에 pin_code 컬럼을 추가한 뒤 다시 시도해 주세요");
          return false;
        }
      }
      showToast(pinCode ? "4자리 PIN이 저장되었어요 🔒" : "PIN이 해제되었어요");
      return true;
    },
    [showToast]
  );

  const updateBlockBlastBest = useCallback(
    async (score: number) => {
      if (!currentMemberId || score <= 0) return;
      const cur = members.find((m) => m.id === currentMemberId);
      if (cur && (cur.blockBlastBest || 0) >= score) return;
      const nextStats = cur?.quizStats || { ...DEFAULT_QUIZ_STATS, recent: [] };

      setMembers((prev) =>
        prev.map((m) =>
          m.id === currentMemberId
            ? { ...m, blockBlastBest: Math.max(m.blockBlastBest || 0, score) }
            : m
        )
      );

      const sb = getSupabaseClient();
      if (sb) {
        await sb
          .from("family_members")
          .update({ custom_dday_label: serializeMemberMeta(score, nextStats) })
          .eq("id", currentMemberId);
      }
    },
    [currentMemberId, members]
  );

  const recordQuizRound = useCallback(
    async (result: {
      subject: string;
      grade: string;
      correct: number;
      total: number;
    }): Promise<{ earnedPoints: number; dailyLimitReached: boolean }> => {
      if (!currentMemberId || (currentMemberId !== "son" && currentMemberId !== "daughter")) {
        return { earnedPoints: 0, dailyLimitReached: false };
      }

      const cur = members.find((m) => m.id === currentMemberId);
      const prevStats: QuizStats = cur?.quizStats || { ...DEFAULT_QUIZ_STATS, recent: [] };
      const todayYmd = toYmd(getKstNow());
      const prevDaily = prevStats.dailyDate === todayYmd ? prevStats.dailyEarned : 0;

      const DAILY_CAP = 240;
      const basePts = result.correct * 15;
      const bonusPts =
        result.correct === result.total && result.total >= 5
          ? 45
          : result.correct >= 4 && result.total >= 5
          ? 15
          : 0;
      const rawEarned = basePts + bonusPts;
      const allowedEarned = Math.max(0, Math.min(rawEarned, DAILY_CAP - prevDaily));
      const dailyLimitReached = prevDaily + allowedEarned >= DAILY_CAP && rawEarned > allowedEarned;

      const entry: QuizHistoryEntry = {
        subject: result.subject,
        grade: result.grade,
        correct: result.correct,
        total: result.total,
        earnedPoints: allowedEarned,
        playedAt: new Date().toISOString(),
      };

      const nextStats: QuizStats = {
        points: prevStats.points + allowedEarned,
        totalEarned: prevStats.totalEarned + allowedEarned,
        totalSolved: prevStats.totalSolved + result.total,
        totalCorrect: prevStats.totalCorrect + result.correct,
        perfectRounds:
          prevStats.perfectRounds + (result.correct === result.total && result.total >= 5 ? 1 : 0),
        dailyDate: todayYmd,
        dailyEarned: prevDaily + allowedEarned,
        recent: [entry, ...(prevStats.recent || [])].slice(0, 5),
      };

      setMembers((prev) =>
        prev.map((m) => (m.id === currentMemberId ? { ...m, quizStats: nextStats } : m))
      );

      const sb = getSupabaseClient();
      if (sb) {
        await sb
          .from("family_members")
          .update({
            custom_dday_label: serializeMemberMeta(cur?.blockBlastBest || 0, nextStats),
          })
          .eq("id", currentMemberId);
      }

      // 5/5 만점 달성 시 부모님에게 축하 알림 발송
      if (result.correct === result.total && result.total >= 5 && cur) {
        for (const parentId of ["dad", "mom"] as MemberId[]) {
          void sendFamilyPush({
            title: "수능 퀴즈 만점 달성! 🏆",
            message: `${cur.name}님이 ${result.grade} ${result.subject} 퀴즈에서 ${result.correct}/${result.total} 만점을 받았어요!`,
            targetMemberId: parentId,
            url: "/?tab=home&modal=quiz-kids",
          });
        }
      }

      return { earnedPoints: allowedEarned, dailyLimitReached };
    },
    [currentMemberId, members]
  );

  const awardFlashcardBonus = useCallback(
    async (dateYmd: string, subjectLabel: string): Promise<number> => {
      if (!currentMemberId || (currentMemberId !== "son" && currentMemberId !== "daughter")) {
        return 0;
      }
      if (typeof window !== "undefined") {
        const key = `happy_home_fc_bonus_${currentMemberId}_${dateYmd}`;
        if (localStorage.getItem(key)) return 0;
        localStorage.setItem(key, "1");
      }

      const cur = members.find((m) => m.id === currentMemberId);
      const prevStats: QuizStats = cur?.quizStats || { ...DEFAULT_QUIZ_STATS, recent: [] };
      const bonus = 5;
      const nextStats: QuizStats = {
        ...prevStats,
        points: prevStats.points + bonus,
        totalEarned: prevStats.totalEarned + bonus,
        recent: [
          {
            subject: `1분 암기 · ${subjectLabel}`,
            grade: cur?.id === "son" ? "고3" : "고1",
            correct: 1,
            total: 1,
            earnedPoints: bonus,
            playedAt: new Date().toISOString(),
          },
          ...(prevStats.recent || []),
        ].slice(0, 5),
      };

      const nowIso = new Date().toISOString();
      setMembers((prev) =>
        prev.map((m) =>
          m.id === currentMemberId ? { ...m, quizStats: nextStats, updatedAt: nowIso } : m
        )
      );

      const sb = getSupabaseClient();
      if (sb) {
        await sb
          .from("family_members")
          .update({
            custom_dday_label: serializeMemberMeta(cur?.blockBlastBest || 0, nextStats),
            updated_at: nowIso,
          })
          .eq("id", currentMemberId);
      }

      return bonus;
    },
    [currentMemberId, members]
  );

  const redeemQuizReward = useCallback(
    async (reward: {
      cost: number;
      title: string;
      emoji: string;
      description: string;
    }): Promise<boolean> => {
      if (!currentMemberId || (currentMemberId !== "son" && currentMemberId !== "daughter")) {
        return false;
      }
      const cur = members.find((m) => m.id === currentMemberId);
      const prevStats: QuizStats = cur?.quizStats || { ...DEFAULT_QUIZ_STATS, recent: [] };
      if (prevStats.points < reward.cost) {
        showToast("포인트가 아직 부족해요!");
        return false;
      }

      const nextStats: QuizStats = {
        ...prevStats,
        points: prevStats.points - reward.cost,
      };

      setMembers((prev) =>
        prev.map((m) => (m.id === currentMemberId ? { ...m, quizStats: nextStats } : m))
      );

      const newCoupon: FamilyCoupon = {
        id: makeUid(),
        fromId: "dad",
        toId: currentMemberId,
        title: reward.title,
        emoji: reward.emoji,
        description: `[퀴즈 보상 ${reward.cost}P] ${reward.description}`,
        used: false,
        usedAt: null,
        createdAt: new Date().toISOString(),
      };
      setCoupons((prev) => [newCoupon, ...prev]);

      const sb = getSupabaseClient();
      if (sb) {
        await sb
          .from("family_members")
          .update({
            custom_dday_label: serializeMemberMeta(cur?.blockBlastBest || 0, nextStats),
          })
          .eq("id", currentMemberId);
        await sb.from("family_coupons").insert({
          id: newCoupon.id,
          from_id: newCoupon.fromId,
          to_id: newCoupon.toId,
          title: newCoupon.title,
          emoji: newCoupon.emoji,
          description: newCoupon.description,
        });
      }

      showToast(`'${reward.title}' 쿠폰이 쿠폰북에 발급됐어요! 🎟️`);
      for (const parentId of ["dad", "mom"] as MemberId[]) {
        void sendFamilyPush({
          title: `퀴즈 보상 쿠폰 발급 ${reward.emoji}`,
          message: `${cur?.name || "자녀"}님이 퀴즈 ${reward.cost}P로 '${reward.title}' 쿠폰을 획득했어요!`,
          targetMemberId: parentId,
          url: "/?tab=weekend&section=coupons",
        });
      }
      return true;
    },
    [currentMemberId, members, showToast]
  );

  const sendPoke = useCallback(
    async (toId: MemberId, emoji: string, label: string) => {
      if (!currentMemberId) return;
      const newItem: PokeItem = {
        id: makeUid(),
        fromId: currentMemberId,
        toId,
        emoji,
        label,
        createdAt: new Date().toISOString(),
      };
      setPokes((prev) => [newItem, ...prev.slice(0, 19)]);

      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("pokes").insert({
          id: newItem.id,
          from_id: currentMemberId,
          to_id: toId,
          emoji,
          label,
        });
      }

      const sender = getMember(currentMemberId);
      const receiver = getMember(toId);
      showToast(`${receiver.name}에게 ${emoji} 마음을 보냈어요!`);
      void sendFamilyPush({
        title: `${emoji} ${sender.name}님이 보낸 마음`,
        message: `"${clipText(label, 80)}"`,
        targetMemberId: toId,
        url: "/?tab=home&section=pokes",
      });
    },
    [currentMemberId, getMember, showToast]
  );

  const addPostcard = useCallback(
    async (data: {
      toId: MemberId | "all";
      paperColor: PostcardItem["paperColor"];
      message: string;
      unlockAt?: string | null;
    }) => {
      if (!currentMemberId || !data.message.trim()) return;
      const newCard: PostcardItem = {
        id: makeUid(),
        fromId: currentMemberId,
        toId: data.toId,
        paperColor: data.paperColor,
        message: data.message.trim(),
        unlockAt: data.unlockAt || null,
        likes: [],
        readBy: [],
        createdAt: new Date().toISOString(),
      };
      setPostcards((prev) => [newCard, ...prev]);

      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("postcards").insert({
          id: newCard.id,
          from_id: currentMemberId,
          to_id: data.toId,
          paper_color: data.paperColor,
          message: newCard.message,
          unlock_at: newCard.unlockAt,
        });
      }

      const sender = getMember(currentMemberId);
      const receiverLabel = data.toId === "all" ? "가족 모두" : getMember(data.toId).name;
      const partnerParam = data.toId === "all" ? "all" : currentMemberId;
      showToast(data.unlockAt ? "타임캡슐 엽서를 우체통에 넣었어요 🔒" : "따뜻한 엽서를 보냈어요 💌");
      void sendFamilyPush({
        title: data.unlockAt
          ? `🔒 ${sender.name}님의 타임캡슐 엽서`
          : `💌 ${sender.name} → ${receiverLabel}`,
        message: data.unlockAt
          ? `${formatShortDateTime(data.unlockAt)}에 열리는 비밀 엽서가 도착했어요!`
          : `"${clipText(newCard.message, 85)}"`,
        targetMemberId: data.toId,
        excludeMemberId: currentMemberId,
        url: `/?tab=mailbox&section=postcards&partner=${partnerParam}`,
      });
    },
    [currentMemberId, getMember, showToast]
  );

  const togglePostcardLike = useCallback(
    async (id: string) => {
      if (!currentMemberId) return;
      const target = postcards.find((c) => c.id === id);
      if (!target) return;

      const exists = target.likes.includes(currentMemberId);
      const optimisticLikes: MemberId[] = exists
        ? target.likes.filter((x) => x !== currentMemberId)
        : [...target.likes, currentMemberId];

      setPostcards((prev) =>
        prev.map((c) => (c.id === id ? { ...c, likes: optimisticLikes } : c))
      );

      const sb = getSupabaseClient();
      if (sb) {
        const { data: latest } = await sb
          .from("postcards")
          .select("likes")
          .eq("id", id)
          .single();
        const baseLikes: MemberId[] = Array.isArray(latest?.likes) ? latest.likes : target.likes;
        const alreadyInDb = baseLikes.includes(currentMemberId);
        const mergedLikes: MemberId[] = alreadyInDb
          ? baseLikes.filter((x) => x !== currentMemberId)
          : [...baseLikes, currentMemberId];

        await sb.from("postcards").update({ likes: mergedLikes }).eq("id", id);
        setPostcards((prev) =>
          prev.map((c) => (c.id === id ? { ...c, likes: mergedLikes } : c))
        );
      }

      // 다른 가족이 쓴 엽서에 새로 공감을 눌렀을 때 보낸 사람에게 푸시 알림
      if (!exists && target.fromId !== currentMemberId) {
        const liker = getMember(currentMemberId);
        const partnerParam = target.toId === "all" ? "all" : currentMemberId;
        void sendFamilyPush({
          title: `❤️ ${liker.name}님이 내 엽서에 공감했어요`,
          message: `"${clipText(target.message, 70)}"`,
          targetMemberId: target.fromId,
          url: `/?tab=mailbox&section=postcards&partner=${partnerParam}`,
        });
      }
    },
    [currentMemberId, getMember, postcards]
  );

  const markPostcardsAsRead = useCallback(
    async (ids: string[]) => {
      if (!currentMemberId || ids.length === 0) return;
      const uniqueIds = Array.from(new Set(ids));

      // 1) 즉시 UI 낙관적 업데이트
      setPostcards((prev) =>
        prev.map((c) => {
          if (!uniqueIds.includes(c.id)) return c;
          if (c.fromId === currentMemberId) return c;
          if (c.readBy.includes(currentMemberId)) return c;
          return { ...c, readBy: [...c.readBy, currentMemberId] };
        })
      );

      // 2) Supabase 동시 읽음 안전 병합 저장
      const sb = getSupabaseClient();
      if (!sb) return;

      for (const id of uniqueIds) {
        try {
          const { data: latest, error: readErr } = await sb
            .from("postcards")
            .select("read_by")
            .eq("id", id)
            .single();
          if (readErr) continue;

          const baseReadBy: MemberId[] = Array.isArray(latest?.read_by)
            ? (latest.read_by as MemberId[])
            : [];
          if (baseReadBy.includes(currentMemberId)) continue;

          const mergedReadBy: MemberId[] = [...baseReadBy, currentMemberId];
          const { error: updErr } = await sb
            .from("postcards")
            .update({ read_by: mergedReadBy })
            .eq("id", id);
          if (!updErr) {
            setPostcards((prev) =>
              prev.map((c) => (c.id === id ? { ...c, readBy: mergedReadBy } : c))
            );
          }
        } catch {
          // read_by 컬럼 미적용 등 일시적 오류 무시
        }
      }
    },
    [currentMemberId]
  );

  const saveQuestionAnswer = useCallback(
    async (questionKey: string, questionText: string, answer: string) => {
      if (!currentMemberId || !answer.trim()) return;
      const trimmed = answer.trim();
      const nowIso = new Date().toISOString();
      const existing = answers.find(
        (a) => a.questionKey === questionKey && a.memberId === currentMemberId
      );
      const itemId = existing?.id || makeUid();

      setAnswers((prev) => {
        const idx = prev.findIndex(
          (a) => a.questionKey === questionKey && a.memberId === currentMemberId
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], answer: trimmed };
          return copy;
        }
        return [
          ...prev,
          {
            id: itemId,
            questionKey,
            questionText,
            memberId: currentMemberId,
            answer: trimmed,
            hearts: [],
            createdAt: nowIso,
          },
        ];
      });

      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("question_answers").upsert(
          {
            id: itemId,
            question_key: questionKey,
            question_text: questionText,
            member_id: currentMemberId,
            answer: trimmed,
          },
          { onConflict: "question_key,member_id" }
        );
        void loadFromSupabase();
      }
      const sender = getMember(currentMemberId);
      showToast("오늘의 질문에 답했어요 ✏️");
      void sendFamilyPush({
        title: `✏️ ${sender.name}님의 오늘의 질문 답변`,
        message: `"${clipText(trimmed, 80)}"`,
        excludeMemberId: currentMemberId,
        url: "/?tab=mailbox",
      });
    },
    [answers, currentMemberId, getMember, loadFromSupabase, showToast]
  );

  const toggleAnswerHeart = useCallback(
    async (id: string) => {
      if (!currentMemberId) return;
      const target = answers.find((a) => a.id === id);
      if (!target) return;

      const exists = target.hearts.includes(currentMemberId);
      const optimisticHearts: MemberId[] = exists
        ? target.hearts.filter((x) => x !== currentMemberId)
        : [...target.hearts, currentMemberId];

      setAnswers((prev) =>
        prev.map((a) => (a.id === id ? { ...a, hearts: optimisticHearts } : a))
      );

      const sb = getSupabaseClient();
      if (sb) {
        const { data: latest } = await sb
          .from("question_answers")
          .select("hearts")
          .eq("id", id)
          .single();
        const baseHearts: MemberId[] = Array.isArray(latest?.hearts) ? latest.hearts : target.hearts;
        const alreadyInDb = baseHearts.includes(currentMemberId);
        const mergedHearts: MemberId[] = alreadyInDb
          ? baseHearts.filter((x) => x !== currentMemberId)
          : [...baseHearts, currentMemberId];

        await sb.from("question_answers").update({ hearts: mergedHearts }).eq("id", id);
        setAnswers((prev) =>
          prev.map((a) => (a.id === id ? { ...a, hearts: mergedHearts } : a))
        );
      }
    },
    [answers, currentMemberId]
  );

  const addWish = useCallback(
    async (foodName: string, category: WeekendWish["category"], note?: string) => {
      if (!currentMemberId || !foodName.trim()) return;
      const item: WeekendWish = {
        id: makeUid(),
        memberId: currentMemberId,
        foodName: foodName.trim(),
        category,
        note: note?.trim() || "",
        accepted: false,
        acceptedBy: null,
        createdAt: new Date().toISOString(),
      };
      setWishes((prev) => [item, ...prev]);

      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("weekend_wishes").insert({
          id: item.id,
          member_id: currentMemberId,
          food_name: item.foodName,
          category,
          note: item.note,
        });
      }
      const sender = getMember(currentMemberId);
      showToast("주말 메뉴에 쏙 담았어요 🍱");
      void sendFamilyPush({
        title: `🍱 ${sender.name}님의 주말 메뉴 [${category}]`,
        message: item.note
          ? `${item.foodName} — "${clipText(item.note, 60)}"`
          : `${item.foodName} 찜했어요!`,
        excludeMemberId: currentMemberId,
        url: "/?tab=weekend",
      });
    },
    [currentMemberId, getMember, showToast]
  );

  const toggleWishAccept = useCallback(
    async (id: string) => {
      if (!currentMemberId) return;
      const target = wishes.find((w) => w.id === id);
      if (!target) return;

      const nextAccepted = !target.accepted;
      const nextBy: MemberId | null = nextAccepted ? currentMemberId : null;

      setWishes((prev) =>
        prev.map((w) =>
          w.id === id ? { ...w, accepted: nextAccepted, acceptedBy: nextBy } : w
        )
      );

      const sb = getSupabaseClient();
      if (sb) {
        await sb
          .from("weekend_wishes")
          .update({ accepted: nextAccepted, accepted_by: nextBy })
          .eq("id", id);
      }

      if (nextAccepted) {
        showToast("접수 완료 도장 쾅! 👩‍🍳");
        if (target.memberId !== currentMemberId) {
          const acceptor = getMember(currentMemberId);
          void sendFamilyPush({
            title: `👩‍🍳 ${acceptor.name}님이 메뉴를 접수했어요`,
            message: `'${target.foodName}' 접수 완료! 주말에 맛있게 먹자 🍽️`,
            targetMemberId: target.memberId,
            url: "/?tab=weekend",
          });
        }
      }
    },
    [currentMemberId, getMember, showToast, wishes]
  );

  const deleteWish = useCallback(async (id: string) => {
    setWishes((prev) => prev.filter((w) => w.id !== id));
    const sb = getSupabaseClient();
    if (sb) await sb.from("weekend_wishes").delete().eq("id", id);
  }, []);

  const addPackingItem = useCallback(
    async (itemText: string) => {
      if (!currentMemberId || !itemText.trim()) return;
      const item: PackingItem = {
        id: makeUid(),
        memberId: currentMemberId,
        itemText: itemText.trim(),
        checked: false,
        createdAt: new Date().toISOString(),
      };
      setPacking((prev) => [item, ...prev]);
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("packing_items").insert({
          id: item.id,
          member_id: currentMemberId,
          item_text: item.itemText,
        });
      }
    },
    [currentMemberId]
  );

  const togglePackingItem = useCallback(
    async (id: string) => {
      const target = packing.find((p) => p.id === id);
      if (!target) return;
      const nextVal = !target.checked;

      setPacking((prev) =>
        prev.map((p) => (p.id === id ? { ...p, checked: nextVal } : p))
      );
      const sb = getSupabaseClient();
      if (sb) await sb.from("packing_items").update({ checked: nextVal }).eq("id", id);
    },
    [packing]
  );

  const deletePackingItem = useCallback(async (id: string) => {
    setPacking((prev) => prev.filter((p) => p.id !== id));
    const sb = getSupabaseClient();
    if (sb) await sb.from("packing_items").delete().eq("id", id);
  }, []);

  const addCoupon = useCallback(
    async (toId: MemberId, title: string, emoji: string, description?: string) => {
      if (!currentMemberId || !title.trim()) return;
      const cp: FamilyCoupon = {
        id: makeUid(),
        fromId: currentMemberId,
        toId,
        title: title.trim(),
        emoji: emoji || "🎟️",
        description: description?.trim() || "",
        used: false,
        usedAt: null,
        createdAt: new Date().toISOString(),
      };
      setCoupons((prev) => [cp, ...prev]);
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("family_coupons").insert({
          id: cp.id,
          from_id: currentMemberId,
          to_id: toId,
          title: cp.title,
          emoji: cp.emoji,
          description: cp.description,
        });
      }
      const sender = getMember(currentMemberId);
      const receiver = getMember(toId);
      showToast(`${receiver.name}에게 쿠폰을 선물했어요 🎟️`);
      void sendFamilyPush({
        title: `🎟️ ${sender.name} → ${receiver.name} 쿠폰 선물`,
        message: cp.description
          ? `${cp.emoji} ${cp.title} — "${clipText(cp.description, 55)}"`
          : `${cp.emoji} ${cp.title} 쿠폰이 도착했어요!`,
        targetMemberId: toId,
        url: "/?tab=weekend&section=coupons",
      });
    },
    [currentMemberId, getMember, showToast]
  );

  const useCoupon = useCallback(
    async (id: string) => {
      const target = coupons.find((c) => c.id === id);
      const nowIso = new Date().toISOString();
      setCoupons((prev) =>
        prev.map((c) => (c.id === id ? { ...c, used: true, usedAt: nowIso } : c))
      );
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("family_coupons").update({ used: true, used_at: nowIso }).eq("id", id);
      }
      showToast("쿠폰 사용 도장 쾅! 🎉");
      if (target && currentMemberId && target.fromId !== currentMemberId) {
        const user = getMember(currentMemberId);
        void sendFamilyPush({
          title: `🎉 ${user.name}님이 쿠폰을 사용했어요!`,
          message: `${target.emoji} ${target.title} (사용 도장 쾅!)`,
          targetMemberId: target.fromId,
          url: "/?tab=weekend&section=coupons",
        });
      }
    },
    [coupons, currentMemberId, getMember, showToast]
  );

  const addAlbumItem = useCallback(
    async (item: Omit<AlbumItem, "id" | "likes" | "comments" | "createdAt">) => {
      const newItem: AlbumItem = {
        ...item,
        id: makeUid(),
        likes: [],
        comments: [],
        createdAt: new Date().toISOString(),
      };
      setAlbums((prev) => [newItem, ...prev]);
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("album_items").insert({
          id: newItem.id,
          drive_file_id: item.driveFileId || null,
          file_name: item.fileName,
          mime_type: item.mimeType,
          preview_url: item.previewUrl,
          caption: item.caption || "",
          uploaded_by: item.uploadedBy,
          taken_label: item.takenLabel || "",
        });
      }
      const uploader = getMember(item.uploadedBy);
      const tagPart = item.takenLabel ? ` [${item.takenLabel}]` : "";
      showToast("추억 앨범에 소중히 담았어요 📸");
      void sendFamilyPush({
        title: `📸 ${uploader.name}님의 새 추억${tagPart}`,
        message: item.caption
          ? `"${clipText(item.caption, 80)}"`
          : `${item.fileName}을(를) 앨범에 올렸어요!`,
        excludeMemberId: item.uploadedBy,
        url: "/?tab=album",
      });
    },
    [getMember, showToast]
  );

  const loadMoreAlbums = useCallback(async () => {
    const sb = getSupabaseClient();
    if (!sb || loadingMoreAlbums || !hasMoreAlbums) return;
    setLoadingMoreAlbums(true);
    try {
      const from = albums.length;
      const to = from + 59;
      const { data: moreRows } = await sb
        .from("album_items")
        .select("*")
        .order("created_at", { ascending: false })
        .range(from, to);

      if (!moreRows || moreRows.length === 0) {
        setHasMoreAlbums(false);
        return;
      }

      const ids = moreRows.map((r) => r.id);
      const { data: moreComments } = await sb
        .from("album_comments")
        .select("*")
        .in("album_id", ids)
        .order("created_at", { ascending: true });

      const commentsByAlbum: Record<string, AlbumItem["comments"]> = {};
      (moreComments || []).forEach((cm) => {
        if (!commentsByAlbum[cm.album_id]) commentsByAlbum[cm.album_id] = [];
        commentsByAlbum[cm.album_id].push({
          id: cm.id,
          albumId: cm.album_id,
          memberId: cm.member_id,
          content: cm.content,
          createdAt: cm.created_at,
        });
      });

      const mapped: AlbumItem[] = moreRows.map((al) => ({
        id: al.id,
        driveFileId: al.drive_file_id,
        fileName: al.file_name,
        mimeType: al.mime_type || "image/jpeg",
        previewUrl: al.preview_url,
        caption: al.caption || "",
        uploadedBy: al.uploaded_by,
        takenLabel: al.taken_label || "",
        likes: al.likes || [],
        comments: commentsByAlbum[al.id] || [],
        createdAt: al.created_at,
      }));

      setAlbums((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        return [...prev, ...mapped.filter((m) => !existingIds.has(m.id))];
      });
      setHasMoreAlbums(moreRows.length >= 60);
    } finally {
      setLoadingMoreAlbums(false);
    }
  }, [albums.length, hasMoreAlbums, loadingMoreAlbums]);

  const deleteAlbumItem = useCallback(
    async (id: string) => {
      const target = albums.find((a) => a.id === id);
      setAlbums((prev) => prev.filter((a) => a.id !== id));

      if (target?.driveFileId) {
        fetch(`/api/drive/file/${encodeURIComponent(target.driveFileId)}`, {
          method: "DELETE",
        }).catch(() => {});
      }

      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("album_items").delete().eq("id", id);
      }
      showToast("앨범에서 삭제했어요 🗑️");
    },
    [albums, showToast]
  );

  const toggleAlbumLike = useCallback(
    async (id: string) => {
      if (!currentMemberId) return;
      const target = albums.find((a) => a.id === id);
      if (!target) return;

      const exists = target.likes.includes(currentMemberId);
      const optimisticLikes: MemberId[] = exists
        ? target.likes.filter((x) => x !== currentMemberId)
        : [...target.likes, currentMemberId];

      setAlbums((prev) =>
        prev.map((a) => (a.id === id ? { ...a, likes: optimisticLikes } : a))
      );

      const sb = getSupabaseClient();
      if (sb) {
        const { data: latest } = await sb
          .from("album_items")
          .select("likes")
          .eq("id", id)
          .single();
        const baseLikes: MemberId[] = Array.isArray(latest?.likes) ? latest.likes : target.likes;
        const alreadyInDb = baseLikes.includes(currentMemberId);
        const mergedLikes: MemberId[] = alreadyInDb
          ? baseLikes.filter((x) => x !== currentMemberId)
          : [...baseLikes, currentMemberId];

        await sb.from("album_items").update({ likes: mergedLikes }).eq("id", id);
        setAlbums((prev) =>
          prev.map((a) => (a.id === id ? { ...a, likes: mergedLikes } : a))
        );
      }
    },
    [albums, currentMemberId]
  );

  const addAlbumComment = useCallback(
    async (albumId: string, content: string) => {
      if (!currentMemberId || !content.trim()) return;
      const cmt = {
        id: makeUid(),
        albumId,
        memberId: currentMemberId,
        content: content.trim(),
        createdAt: new Date().toISOString(),
      };
      setAlbums((prev) =>
        prev.map((a) => (a.id === albumId ? { ...a, comments: [...a.comments, cmt] } : a))
      );
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("album_comments").insert({
          id: cmt.id,
          album_id: albumId,
          member_id: currentMemberId,
          content: cmt.content,
        });
      }
      const commenter = getMember(currentMemberId);
      const targetAlbum = albums.find((a) => a.id === albumId);
      const albumHint = targetAlbum?.caption ? `[${clipText(targetAlbum.caption, 18)}] ` : "";
      void sendFamilyPush({
        title: `💬 ${commenter.name}님의 앨범 댓글`,
        message: `${albumHint}"${clipText(cmt.content, 75)}"`,
        excludeMemberId: currentMemberId,
        url: "/?tab=album",
      });
    },
    [albums, currentMemberId, getMember]
  );

  const addLoungeItem = useCallback(
    async (item: Omit<LoungeItem, "id" | "createdAt">) => {
      const newItem: LoungeItem = {
        ...item,
        id: makeUid(),
        createdAt: new Date().toISOString(),
      };
      setLounge((prev) => [newItem, ...prev]);
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("lounge_items").insert({
          id: newItem.id,
          kind: item.kind,
          owner_id: item.ownerId,
          category: item.category,
          title: item.title,
          summary: item.summary,
          student_view: item.studentView,
          admissions_questions: item.admissionsQuestions,
          essay_keywords: item.essayKeywords,
          source_url: item.sourceUrl || null,
        });
      }
    },
    []
  );

  const addSpecialDday = useCallback(
    async (title: string, targetDate: string, emoji: string, ownerId?: MemberId | "all") => {
      if (!title.trim() || !targetDate) return;
      const item: SpecialDday = {
        id: makeUid(),
        title: title.trim(),
        targetDate,
        emoji: emoji || "🎉",
        ownerId: ownerId || currentMemberId || "all",
      };
      setSpecialDdays((prev) => [...prev, item]);
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("special_ddays").insert({
          id: item.id,
          title: item.title,
          target_date: item.targetDate,
          emoji: item.emoji,
          owner_id: item.ownerId,
        });
      }
      showToast("가족 D-Day가 등록되었어요 📅");
      if (currentMemberId) {
        const creator = getMember(currentMemberId);
        const dInfo = calculateDday(item.targetDate);
        void sendFamilyPush({
          title: `📅 ${creator.name}님의 새 가족 D-Day`,
          message: `${item.emoji} ${item.title} (${dInfo.prettyDate} · ${dInfo.badge})`,
          excludeMemberId: currentMemberId,
          url: "/?tab=home&section=dday",
        });
      }
    },
    [currentMemberId, getMember, showToast]
  );

  const deleteSpecialDday = useCallback(async (id: string) => {
    setSpecialDdays((prev) => prev.filter((d) => d.id !== id));
    const sb = getSupabaseClient();
    if (sb) await sb.from("special_ddays").delete().eq("id", id);
  }, []);

  // 참고: 기본 귀가일 초기화 헬퍼 확인용
  void getNextFridayYmd;

  return (
    <FamilyContext.Provider
      value={{
        ready,
        currentMemberId,
        currentMember,
        selectMember,
        clearMember,
        members,
        getMember,
        updateMemberProfile,
        updateMemberPin,
        updateBlockBlastBest,
        recordQuizRound,
        awardFlashcardBonus,
        redeemQuizReward,
        pokes,
        sendPoke,
        postcards,
        addPostcard,
        togglePostcardLike,
        markPostcardsAsRead,
        answers,
        saveQuestionAnswer,
        toggleAnswerHeart,
        wishes,
        addWish,
        toggleWishAccept,
        deleteWish,
        packing,
        addPackingItem,
        togglePackingItem,
        deletePackingItem,
        coupons,
        addCoupon,
        useCoupon,
        albums,
        hasMoreAlbums,
        loadingMoreAlbums,
        loadMoreAlbums,
        addAlbumItem,
        deleteAlbumItem,
        toggleAlbumLike,
        addAlbumComment,
        lounge,
        addLoungeItem,
        specialDdays,
        addSpecialDday,
        deleteSpecialDday,
        toastMessage,
        showToast,
        refreshData: loadFromSupabase,
      }}
    >
      {children}
    </FamilyContext.Provider>
  );
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error("useFamily must be used inside FamilyProvider");
  return ctx;
}
