-- ============================================================
-- 행복우리집 (4인 가족 전용 PWA) Supabase 데이터베이스 스키마
-- Supabase SQL Editor에 전체 복사 후 [Run]을 눌러주세요.
-- ============================================================

-- 1. 가족 구성원 프로필 (아빠, 엄마, 아들, 딸)
CREATE TABLE IF NOT EXISTS family_members (
  id TEXT PRIMARY KEY, -- 'dad' | 'mom' | 'son' | 'daughter'
  name TEXT NOT NULL,
  role_label TEXT NOT NULL,
  animal_type TEXT NOT NULL DEFAULT 'bear', -- bear | rabbit | dog | cat | fox | chick | panda | squirrel
  avatar_url TEXT, -- 본인이 직접 등록한 프로필 사진 (Data URL 또는 Google Drive 링크)
  status_emoji TEXT NOT NULL DEFAULT '🍀',
  status_text TEXT NOT NULL DEFAULT '오늘도 파이팅!',
  return_date TEXT, -- 자녀별 주말 귀가 예정일 (YYYY-MM-DD, 비어 있으면 매주 금요일 자동 계산)
  custom_dday_label TEXT,
  pin_code TEXT, -- 개인별 4자리 PIN 번호 (프로필 전환 보호)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO family_members (id, name, role_label, animal_type, status_emoji, status_text)
VALUES
  ('dad', '아빠', '든든한 아빠', 'bear', '☕', '오늘도 우리 가족 응원해!'),
  ('mom', '엄마', '따뜻한 엄마', 'rabbit', '🌷', '주말에 맛있는 거 해줄게'),
  ('son', '아들', '빛나는 주의 아들', 'dog', '📚', '야자 끝나고 쉴게요!'),
  ('daughter', '딸', '사랑받는 주의 딸', 'cat', '🍓', '집에 가고 싶다아')
ON CONFLICT (id) DO NOTHING;

-- 2. 따뜻한 찌르기 (마음 보내기)
CREATE TABLE IF NOT EXISTS pokes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id TEXT NOT NULL REFERENCES family_members(id),
  to_id TEXT NOT NULL REFERENCES family_members(id),
  emoji TEXT NOT NULL,
  label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. 우체통 엽서 & 금요일 밤 타임캡슐 쪽지
CREATE TABLE IF NOT EXISTS postcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id TEXT NOT NULL REFERENCES family_members(id),
  to_id TEXT NOT NULL DEFAULT 'all', -- 'all' | 'dad' | 'mom' | 'son' | 'daughter'
  paper_color TEXT NOT NULL DEFAULT 'cream', -- cream | peach | sage | sky | butter
  message TEXT NOT NULL,
  unlock_at TIMESTAMPTZ, -- 금요일 밤 타임캡슐 개봉 시각 (NULL이면 즉시 열람)
  likes TEXT[] NOT NULL DEFAULT '{}',
  read_by TEXT[] NOT NULL DEFAULT '{}', -- 엽서를 읽은 가족 ID 목록
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. 오늘의 질문 답변
CREATE TABLE IF NOT EXISTS question_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_key TEXT NOT NULL, -- YYYY-MM-DD 또는 질문 ID
  question_text TEXT NOT NULL,
  member_id TEXT NOT NULL REFERENCES family_members(id),
  answer TEXT NOT NULL,
  hearts TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(question_key, member_id)
);

-- 5. 주말 먹고 싶은 것 (주말 식탁 위시리스트)
CREATE TABLE IF NOT EXISTS weekend_wishes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id TEXT NOT NULL REFERENCES family_members(id),
  food_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '집밥', -- 집밥 | 간식 | 외식 | 야식
  note TEXT,
  accepted BOOLEAN NOT NULL DEFAULT FALSE,
  accepted_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. 기숙사 챙길 것 / 부탁할 것 체크리스트
CREATE TABLE IF NOT EXISTS packing_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id TEXT NOT NULL REFERENCES family_members(id),
  item_text TEXT NOT NULL,
  checked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. 가족 쿠폰북
CREATE TABLE IF NOT EXISTS family_coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id TEXT NOT NULL REFERENCES family_members(id),
  to_id TEXT NOT NULL REFERENCES family_members(id),
  title TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🎟️',
  description TEXT,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. 추억 앨범 (구글 드라이브 연동 메타데이터 + 댓글)
CREATE TABLE IF NOT EXISTS album_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  drive_file_id TEXT,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  preview_url TEXT NOT NULL,
  caption TEXT,
  uploaded_by TEXT NOT NULL REFERENCES family_members(id),
  taken_label TEXT,
  likes TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS album_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id UUID NOT NULL REFERENCES album_items(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES family_members(id),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. 똑똑 라운지 (시사 이슈 & 자녀 맞춤 주제 & 부모님 스크랩)
CREATE TABLE IF NOT EXISTS lounge_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL, -- 'common' | 'custom_topic' | 'parent_scrap'
  owner_id TEXT NOT NULL REFERENCES family_members(id),
  category TEXT NOT NULL DEFAULT '공통 시사',
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  student_view TEXT NOT NULL,
  admissions_questions JSONB NOT NULL DEFAULT '[]',
  essay_keywords TEXT[] NOT NULL DEFAULT '{}',
  source_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. 추가 특별 D-Day (시험일, 생일, 가족여행 등)
CREATE TABLE IF NOT EXISTS special_ddays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  target_date TEXT NOT NULL, -- YYYY-MM-DD
  emoji TEXT NOT NULL DEFAULT '🎉',
  owner_id TEXT DEFAULT 'all',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. 웹 푸시 알림 구독 정보 (iOS/Android PWA)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id TEXT NOT NULL REFERENCES family_members(id),
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 가족 4인 전용 앱이므로 RLS 비활성화(또는 anon 전체 허용)
ALTER TABLE family_members DISABLE ROW LEVEL SECURITY;
ALTER TABLE pokes DISABLE ROW LEVEL SECURITY;
ALTER TABLE postcards DISABLE ROW LEVEL SECURITY;
ALTER TABLE question_answers DISABLE ROW LEVEL SECURITY;
ALTER TABLE weekend_wishes DISABLE ROW LEVEL SECURITY;
ALTER TABLE packing_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE family_coupons DISABLE ROW LEVEL SECURITY;
ALTER TABLE album_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE album_comments DISABLE ROW LEVEL SECURITY;
ALTER TABLE lounge_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE special_ddays DISABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions DISABLE ROW LEVEL SECURITY;
