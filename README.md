# Reverse Routine Planner

목표를 입력하면 목표 날짜까지 남은 양을 역산해서 **매일 해야 할 양과 예상 시간**을 자동 계산하고, 실제 완료량을 기록하면 다음 날부터 자동으로 재계산해주는 웹앱입니다.

- Next.js 14 (App Router) + TypeScript + Tailwind CSS
- Supabase (Auth + PostgreSQL + RLS) — 모든 데이터는 클라우드에 저장되고 어느 기기에서 로그인해도 동일합니다
- 기본 timezone: Asia/Seoul
- 관리 방식 5종: 진도형 / 시간형 / 횟수형 / 체크형 / 복합형(하위 작업)
- 오늘 대시보드 · 주간 화면 · 목표 목록/상세 · 통계 · 과부하 경고 · JSON 백업/복원

## 1. Supabase 프로젝트 만들기 (5분)

1. https://supabase.com 에서 무료 프로젝트를 만듭니다.
2. 왼쪽 메뉴 **SQL Editor** → New query → 이 저장소의 `supabase/schema.sql` 내용 전체를 붙여넣고 **Run**.
   (테이블, RLS 정책, 가입 시 프로필+기본 카테고리 자동 생성 트리거가 한 번에 만들어집니다.)
3. **Project Settings → API** 에서 두 값을 복사해 둡니다.
   - `Project URL`
   - `anon public` key
4. (선택) 이메일+비밀번호로 즉시 로그인하고 싶으면 **Authentication → Providers → Email**에서
   "Confirm email"을 꺼도 됩니다. 켜두면 가입/로그인 시 메일의 링크를 눌러야 합니다.
5. **Authentication → URL Configuration**의 Site URL에 배포 후 Vercel 주소(예: `https://내앱.vercel.app`)를 넣으세요.
   (magic link가 올바른 주소로 돌아오게 하기 위함)

## 2. Vercel에 배포하기

1. 이 폴더를 GitHub 저장소로 푸시합니다.
2. https://vercel.com → **Add New → Project** → 저장소 import.
3. **Environment Variables**에 아래 두 개를 추가합니다.

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |

4. **Deploy**. 끝입니다.

> anon key는 브라우저에 노출되어도 되는 키입니다. 실제 데이터 보호는 RLS(`auth.uid() = user_id`)가 담당합니다.

## 3. 로컬 실행 (선택)

```bash
cp .env.example .env.local   # 값 채우기
npm install
npm run dev
```

## 사용 흐름

1. 가입/로그인 → 기본 주제(Business, Data, Workout, Read, Write, Math)가 자동 생성됩니다.
2. **목표 → 새 목표**에서 예: `재무 인강`, 진도형, 현재 50 / 목표 304강, 목표일 2026-08-31, 1강당 25분, 하루 최대 6강.
3. **오늘** 화면에 "오늘 5강 · 예상 2시간 5분"처럼 자동 계산되어 나타납니다.
4. 3강만 들었으면 **기록 → 일부 완료, 실제 3강** 입력 → 다음 날부터 남은 양 기준으로 자동 재조정.
5. 하루 필요량이 최대치나 하루 가능 시간을 넘으면 과부하 경고와 함께 조정 방향(목표일 연장 등)을 제안합니다.
6. **설정 → JSON 내보내기**로 언제든 전체 데이터를 백업할 수 있습니다.

## 구조

```
app/(app)/today      오늘 대시보드 (체크인, 과부하 경고)
app/(app)/week       주간 계획/완료율
app/(app)/goals      목표 목록 · 생성 · 상세/수정
app/(app)/stats      통계 (완료율, 주제별 시간, 연속일 등)
app/(app)/settings   가능 시간, 주제 관리, JSON 백업/복원
lib/calc.ts          역산 엔진: calculateRemaining, calculateActiveDays,
                     calculateDailyRequired, calculateEstimatedMinutes,
                     detectOverload, generateDayPlan, updateGoalProgressFromLogs
supabase/schema.sql  테이블 + RLS + 가입 트리거
```
