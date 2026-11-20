export interface DailyQuestionSeed {
  key: string;
  question: string;
  tag: string;
}

export const DAILY_QUESTIONS: DailyQuestionSeed[] = [
  { key: "q-01", question: "이번 주말에 네 가족이 함께 꼭 먹고 싶은 음식은?", tag: "주말 식탁" },
  { key: "q-02", question: "요즘 기숙사나 일상에서 제일 자주 듣는 노래 한 곡은?", tag: "플레이리스트" },
  { key: "q-03", question: "이번 주에 제일 웃겼거나 기분 좋았던 순간 하나만 알려줘!", tag: "소소한 행복" },
  { key: "q-04", question: "갑자기 하루 종일 자유시간이 생긴다면 가장 먼저 하고 싶은 일은?", tag: "상상 토크" },
  { key: "q-05", question: "최근에 가족 중 누군가에게 고마웠던 작은 순간이 있다면?", tag: "고마워요" },
  { key: "q-06", question: "시험이 다 끝나면 우리 가족 넷이서 어디로 여행 가고 싶어?", tag: "가족 여행" },
  { key: "q-07", question: "요즘 나를 가장 힘나게 해 주는 간식이나 음료는?", tag: "당 충전" },
  { key: "q-08", question: "어릴 때 우리 가족이 함께했던 추억 중 제일 기억에 남는 장면은?", tag: "추억 여행" },
  { key: "q-09", question: "요즘 내가 살짝 고민하고 있거나 응원받고 싶은 일이 있다면?", tag: "응원해줘" },
  { key: "q-10", question: "아빠·엄마, 혹은 아들·딸에게 추천해 주고 싶은 책·영화·유튜브는?", tag: "취향 공유" },
  { key: "q-11", question: "이번 주 기숙사/직장 생활을 날씨로 표현한다면? (맑음/흐림/비 등)", tag: "마음 날씨" },
  { key: "q-12", question: "내가 생각하는 우리 집만의 제일 좋은 점 한 가지는?", tag: "우리집 자랑" },
  { key: "q-13", question: "집에 오자마자 제일 먼저 하고 싶은 일은 무엇인가요?", tag: "금요일 밤" },
  { key: "q-14", question: "올해가 가기 전에 꼭 한 번 해보고 싶은 작은 버킷리스트는?", tag: "버킷리스트" }
];

export function getCurrentQuestion(date: Date = new Date()): {
  questionKey: string;
  questionText: string;
  tag: string;
} {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const year = kst.getUTCFullYear();
  const month = kst.getUTCMonth() + 1;
  const day = kst.getUTCDate();
  // 이틀에 한 번씩 새로운 질문이 뜨도록 설정 (주말 포함 부담 없는 리듬)
  const dayNumber = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  const slot = Math.floor(dayNumber / 2);
  const idx = ((slot % DAILY_QUESTIONS.length) + DAILY_QUESTIONS.length) % DAILY_QUESTIONS.length;
  const picked = DAILY_QUESTIONS[idx];
  return {
    questionKey: `${year}-slot-${slot}-${picked.key}`,
    questionText: picked.question,
    tag: picked.tag,
  };
}
