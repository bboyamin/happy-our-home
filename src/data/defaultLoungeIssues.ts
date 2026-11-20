import { LoungeItem } from "@/types/family";

export const DEFAULT_LOUNGE_ITEMS: LoungeItem[] = [
  {
    id: "seed-lounge-1",
    kind: "common",
    ownerId: "dad",
    category: "AI · 윤리",
    title: "생성형 AI 시대, 인간만의 고유한 역량과 저작권·책임의 경계",
    summary:
      "AI가 글쓰기, 코딩, 의료 영상 판독까지 빠르게 대체하는 가운데, AI가 만든 결과물의 저작권과 오판 시 책임 소재를 누구에게 물을 것인지가 전 세계 핵심 쟁점으로 떠올랐습니다.",
    studentView:
      "단순히 'AI가 똑똑하다'를 넘어, 내가 관심 있는 전공 분야에서 AI를 도구로 쓸 때 어떤 한계(환각, 편향, 개인정보)가 생기는지 구체적 사례 1가지를 잡아두면 면접에서 엄청 강력해져요!",
    admissionsQuestions: [
      "지원한 전공 분야에서 생성형 AI가 도입될 때 가장 먼저 해결해야 할 윤리적 문제는 무엇이라고 생각하나요?",
      "AI가 정답을 빠르게 찾아주는 시대에, 대학에서 학생이 직접 탐구하고 실패해 보는 과정은 왜 여전히 중요할까요?"
    ],
    essayKeywords: ["알고리즘 편향성", "설명 가능한 AI(XAI)", "책임 주체", "인간 중심 설계"],
    createdAt: new Date().toISOString()
  },
  {
    id: "seed-lounge-2",
    kind: "common",
    ownerId: "dad",
    category: "사회 · 인구",
    title: "초고령사회 진입과 지역 소멸: 세대 간 공존의 해법은?",
    summary:
      "대한민국이 65세 이상 인구 비중 20%를 넘는 초고령사회에 접어들면서, 연금 개혁·돌봄 인력 부족·지방 소멸 문제가 동시에 맞물려 사회적 합의를 요구하고 있습니다.",
    studentView:
      "이 주제는 인문·사회·경제뿐 아니라 의약·간호·건축·SW(돌봄 로봇/디지털 헬스케어) 등 거의 모든 계열의 면접·논술 단골 소재예요. '갈등'보다 '지속 가능한 상생 모델' 관점으로 풀어보면 입학사정관에게 깊은 인상을 남깁니다.",
    admissionsQuestions: [
      "청년 세대와 노년 세대의 복지·연금 부담 갈등을 줄이기 위해 어떤 제도적 또는 기술적 대안이 필요할까요?",
      "지역 소멸 위기를 단순히 '인구 늘리기'가 아니라 '생활인구 확대' 관점에서 접근하면 어떤 변화가 가능할까요?"
    ],
    essayKeywords: ["세대 간 형평성", "생활인구", "에이지테크(Age-Tech)", "사회적 자본"],
    createdAt: new Date().toISOString()
  },
  {
    id: "seed-lounge-3",
    kind: "common",
    ownerId: "dad",
    category: "기후 · 에너지",
    title: "AI 데이터센터 전력 폭증과 탄소중립: 성장과 환경의 딜레마",
    summary:
      "첨단 AI 산업이 커질수록 막대한 전력과 냉각수가 필요해지면서, 글로벌 빅테크 기업들조차 탄소중립 목표 달성에 어려움을 겪고 차세대 에너지(재생에너지, SMR 등) 확보에 나서고 있습니다.",
    studentView:
      "환경 보호 vs 산업 성장이라는 이분법으로 답하기보다, '에너지 효율을 높이는 기술 혁신'과 '탄소 비용을 반영한 정책'이 어떻게 조화를 이뤄야 하는지 균형 잡힌 시각을 보여주면 논술과 심층면접에서 높은 평가를 받아요.",
    admissionsQuestions: [
      "AI 기술 발전으로 늘어나는 전력 소비와 탄소중립 목표가 충돌할 때, 어떤 우선순위와 절충안이 합리적일까요?",
      "기후 위기 대응에서 개인의 실천과 기업·정부의 제도적 규제는 각각 어떤 역할을 맡아야 할까요?"
    ],
    essayKeywords: ["RE100 vs CF100", "그린 AI", "외부불경제", "에너지 전환"],
    createdAt: new Date().toISOString()
  }
];
