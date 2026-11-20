# 행복우리집 설정 & 배포 가이드 🏡

**Upstage AI 키**와 **PWA 웹 푸시(VAPID) 키**는 이미 `.env.local`에 설정되어 있어요!
이제 가족 4명 폰에서 실시간으로 함께 쓰기 위해 아래 2가지만 연결하면 끝입니다.

---

## 1. Supabase 실시간 가족 DB 연결 (약 2분 · 무료)

1. [Supabase](https://supabase.com/)에 로그인 → **New Project** 클릭 (`happy-our-home` 등 이름 입력)
2. 좌측 메뉴 **SQL Editor** → **New query** 클릭
3. 이 프로젝트의 `supabase/schema.sql` 파일 내용을 전체 복사해서 붙여넣고 **Run** 클릭
4. 좌측 메뉴 **Project Settings → API**에서 아래 2개 값을 복사해 `.env.local`에 입력:
   * `NEXT_PUBLIC_SUPABASE_URL` (Project URL)
   * `NEXT_PUBLIC_SUPABASE_ANON_KEY` (anon public key)

---

## 2. 아빠 구글 드라이브 사진/자료 저장 연결 (약 3분 · 무료)

1. 아빠 구글 드라이브에서 `행복우리집_앨범` 폴더를 새로 만들고, 주소창 맨 뒤의 폴더 ID를 복사하세요.
   * 예: `https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv` → `1AbCdEfGhIjKlMnOpQrStUv`
2. [Google Cloud Console](https://console.cloud.google.com/)에서 프로젝트 생성 → **Google Drive API** 사용 설정
3. **IAM 및 관리자 → 서비스 계정** → 서비스 계정 생성 → **키 → 새 키 만들기(JSON)** 다운로드
4. 방금 만든 `행복우리집_앨범` 폴더의 **공유** 버튼을 눌러, 서비스 계정 이메일(`...@...iam.gserviceaccount.com`)을 **편집자**로 초대
5. JSON 파일의 값을 `.env.local`에 입력:
   * `GOOGLE_DRIVE_FOLDER_ID` = 폴더 ID
   * `GOOGLE_SERVICE_ACCOUNT_EMAIL` = JSON의 `client_email`
   * `GOOGLE_PRIVATE_KEY` = JSON의 `private_key` (줄바꿈 `\n` 포함 그대로)

---

## 3. Vercel 배포 & 아이폰 홈 화면에 추가

1. Vercel에 프로젝트를 올리고, `.env.local`의 환경변수들을 Vercel **Settings → Environment Variables**에 그대로 등록합니다.
2. 배포된 주소를 가족 4명에게 공유합니다.
3. **아이폰(Safari)**: 주소 접속 → 하단 **공유(↑)** → **홈 화면에 추가** → 홈 화면의 `행복우리집` 아이콘으로 실행 → 우측 상단 **설정(⚙️)**에서 **가족 푸시 알림 켜기**!
