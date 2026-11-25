export function getKstNow(): Date {
  const now = new Date();
  return new Date(now.getTime() + 9 * 60 * 60 * 1000);
}

export function toYmd(kstDate: Date): string {
  const y = kstDate.getUTCFullYear();
  const m = String(kstDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kstDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * 매주 금요일 저녁 기준 자동 귀가 예정일 (YYYY-MM-DD)
 * 오늘이 금요일이면 오늘(D-DAY), 토/일이면 다음 주 금요일을 반환합니다.
 */
export function getNextFridayYmd(): string {
  const kst = getKstNow();
  const dayOfWeek = kst.getUTCDay(); // 0=Sun ... 5=Fri, 6=Sat
  let diff = (5 - dayOfWeek + 7) % 7;
  // 토요일(6)이면 diff=6, 일요일(0)이면 diff=5, 금요일(5)이면 diff=0
  const target = new Date(
    Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + diff)
  );
  return toYmd(target);
}

export function calculateDday(targetYmd?: string | null): {
  targetYmd: string;
  days: number;
  badge: string;
  isToday: boolean;
  isPast: boolean;
  prettyDate: string;
} {
  const effectiveYmd = targetYmd && /^\d{4}-\d{2}-\d{2}$/.test(targetYmd)
    ? targetYmd
    : getNextFridayYmd();

  const kst = getKstNow();
  const todayUtc = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate());
  const [ty, tm, td] = effectiveYmd.split("-").map(Number);
  const targetUtc = Date.UTC(ty, tm - 1, td);
  const days = Math.round((targetUtc - todayUtc) / 86400000);

  const weekdayNames = ["일", "월", "화", "수", "목", "금", "토"];
  const targetDayName = weekdayNames[new Date(targetUtc).getUTCDay()];
  const prettyDate = `${tm}월 ${td}일 (${targetDayName})`;

  if (days === 0) {
    return { targetYmd: effectiveYmd, days: 0, badge: "D-DAY", isToday: true, isPast: false, prettyDate };
  }
  if (days > 0) {
    return { targetYmd: effectiveYmd, days, badge: `D-${days}`, isToday: false, isPast: false, prettyDate };
  }
  return {
    targetYmd: effectiveYmd,
    days,
    badge: `D+${Math.abs(days)}`,
    isToday: false,
    isPast: true,
    prettyDate,
  };
}

/**
 * 다가오는 금요일 밤 8시(KST) 타임캡슐 개봉 날짜 (YYYY-MM-DD)
 * 오늘이 금요일이고 이미 20시 이후라면 다음 주 금요일을 반환합니다.
 */
export function getNextCapsuleFridayYmd(): string {
  const kst = getKstNow();
  const dayOfWeek = kst.getUTCDay();
  let diff = (5 - dayOfWeek + 7) % 7;
  if (diff === 0 && kst.getUTCHours() >= 20) {
    diff = 7;
  }
  const target = new Date(
    Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + diff)
  );
  return toYmd(target);
}

/**
 * 다가오는 금요일 밤 8시(KST) 타임캡슐 개봉 시각(ISO)
 */
export function getNextFridayNightIso(): string {
  const ymd = getNextCapsuleFridayYmd();
  return `${ymd}T20:00:00+09:00`;
}

/**
 * 이번 주 시작 시각 (매주 월요일 00:00:00 KST)을 UTC ISO 문자열로 반환
 * - 월~일요일이 한 주이며, 주말이 지나 월요일이 되면 주말 위시리스트가 자동 초기화됩니다.
 */
export function getStartOfCurrentWeekKstIso(): string {
  const kst = getKstNow();
  const dayOfWeek = kst.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const mondayKst = new Date(
    Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() - daysSinceMonday)
  );
  // mondayKst의 00:00:00 KST = UTC 기준 -9시간
  return new Date(mondayKst.getTime() - 9 * 60 * 60 * 1000).toISOString();
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "방금 전";
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}일 전`;
  const kst = new Date(new Date(iso).getTime() + 9 * 60 * 60 * 1000);
  return `${kst.getUTCMonth() + 1}.${kst.getUTCDate()}`;
}

export function formatShortDateTime(iso: string): string {
  const kst = new Date(new Date(iso).getTime() + 9 * 60 * 60 * 1000);
  const m = kst.getUTCMonth() + 1;
  const day = kst.getUTCDate();
  const hh = String(kst.getUTCHours()).padStart(2, "0");
  const mm = String(kst.getUTCMinutes()).padStart(2, "0");
  return `${m}월 ${day}일 ${hh}:${mm}`;
}
