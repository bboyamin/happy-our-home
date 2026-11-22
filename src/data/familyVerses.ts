import { FamilyVerse } from "@/types/family";
import versesData from "./familyVerses.json";

/**
 * 행복한 우리집 — 오늘의 말씀 365구절 데이터베이스 (개역개정 정품 원문)
 * 1년 365일 중복 없이 매일 1구절씩 가족 4명 모두 같은 말씀을 묵상합니다.
 * 주제: 가족의 사랑 · 부모의 역할 · 자녀의 역할 · 지키심과 응원 · 가족의 화목
 */
export const FAMILY_VERSES: FamilyVerse[] = versesData as FamilyVerse[];

/**
 * 오늘 날짜(KST 기준 연중 일수 1~365)로 인덱스를 계산해
 * 1년 365일 중복 없이 가족 4명 모두 같은 오늘의 말씀을 보도록 합니다.
 */
export function getTodayVerseIndex(date: Date = new Date()): number {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const year = kst.getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const todayUtc = Date.UTC(year, kst.getUTCMonth(), kst.getUTCDate());
  const dayOfYear = Math.floor((todayUtc - startOfYear) / 86400000); // 0 ~ 365
  return ((dayOfYear % FAMILY_VERSES.length) + FAMILY_VERSES.length) % FAMILY_VERSES.length;
}

export function getTodayDateString(date: Date = new Date()): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kst.getUTCDate()).padStart(2, "0");
  return `${y}.${m}.${d}`;
}
