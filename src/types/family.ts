export type MemberId = "dad" | "mom" | "son" | "daughter";

export type AnimalType =
  | "bear"
  | "rabbit"
  | "dog"
  | "cat"
  | "fox"
  | "chick"
  | "panda"
  | "squirrel";

export interface QuizHistoryEntry {
  subject: string;
  grade: string;
  correct: number;
  total: number;
  earnedPoints: number;
  playedAt: string;
}

export interface QuizStats {
  points: number; // 현재 보유 교환 가능 포인트
  totalEarned: number; // 누적 획득 포인트
  totalSolved: number; // 누적 푼 문제 수
  totalCorrect: number; // 누적 정답 수
  perfectRounds: number; // 5/5 만점 횟수
  dailyDate: string; // YYYY-MM-DD (KST)
  dailyEarned: number; // 오늘 획득 포인트
  recent: QuizHistoryEntry[]; // 최근 5회 기록
}

export interface FamilyMember {
  id: MemberId;
  name: string;
  roleLabel: string;
  animalType: AnimalType;
  avatarUrl?: string | null;
  statusEmoji: string;
  statusText: string;
  returnDate?: string | null; // YYYY-MM-DD (for son / daughter)
  pinCode?: string | null; // 4-digit PIN for profile protection
  blockBlastBest?: number; // 8x8 블록블라스트 최고 점수
  quizStats?: QuizStats; // 자녀 전용 수능 퀴즈 포인트 & 전적
  updatedAt: string;
}

export interface FamilyVerse {
  ref: string;
  text: string;
  refEn?: string;
  textEn?: string;
  theme: "love" | "parent" | "child" | "protection" | "harmony";
  themeLabel: string;
  meditation: string;
  deepMeditation: string;
  prayer: string;
}

export interface PokeItem {
  id: string;
  fromId: MemberId;
  toId: MemberId;
  emoji: string;
  label: string;
  createdAt: string;
}

export interface PostcardItem {
  id: string;
  fromId: MemberId;
  toId: MemberId | "all";
  paperColor: "cream" | "peach" | "sage" | "sky" | "butter";
  message: string;
  unlockAt?: string | null;
  likes: MemberId[];
  readBy: MemberId[];
  createdAt: string;
}

export interface QuestionAnswer {
  id: string;
  questionKey: string;
  questionText: string;
  memberId: MemberId;
  answer: string;
  hearts: MemberId[];
  createdAt: string;
}

export interface WeekendWish {
  id: string;
  memberId: MemberId;
  foodName: string;
  category: "집밥" | "간식" | "외식" | "야식";
  note?: string;
  accepted: boolean;
  acceptedBy?: MemberId | null;
  createdAt: string;
}

export interface PackingItem {
  id: string;
  memberId: MemberId;
  itemText: string;
  checked: boolean;
  createdAt: string;
}

export interface FamilyCoupon {
  id: string;
  fromId: MemberId;
  toId: MemberId;
  title: string;
  emoji: string;
  description?: string;
  used: boolean;
  usedAt?: string | null;
  createdAt: string;
}

export interface AlbumComment {
  id: string;
  albumId: string;
  memberId: MemberId;
  content: string;
  createdAt: string;
}

export interface AlbumItem {
  id: string;
  driveFileId?: string | null;
  fileName: string;
  mimeType: string;
  previewUrl: string;
  caption?: string;
  uploadedBy: MemberId;
  takenLabel?: string;
  likes: MemberId[];
  comments: AlbumComment[];
  createdAt: string;
}

export interface LoungeItem {
  id: string;
  kind: "common" | "custom_topic" | "parent_scrap";
  ownerId: MemberId;
  category: string;
  title: string;
  summary: string;
  studentView: string;
  admissionsQuestions: string[];
  essayKeywords: string[];
  sourceUrl?: string;
  createdAt: string;
}

export interface SpecialDday {
  id: string;
  title: string;
  targetDate: string; // YYYY-MM-DD
  emoji: string;
  ownerId: MemberId | "all";
}

export type AppTab = "home" | "mailbox" | "weekend" | "album" | "lounge";
