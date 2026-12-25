# Mealu

식사와 속 불편 증상을 몇 번의 터치로 남기고, 식후 타이머로 잠깐 기다린 뒤, 한 주의 패턴을 돌아보는 모바일 기록 서비스예요.
역류성 식도염이나 속쓰림을 겪는 사람을 위해 만들었어요. 의료적 진단이나 치료를 대신하지 않아요.

## Mealu는 이렇게 써요

1. **식사 기록**: 먹은 음식 유형과 양을 눌러서 골라요.
2. **식후 타이머**: 식사를 마치면 타이머를 시작해요.
3. **증상 기록**: 속이 불편했던 때를 바로 남겨요.
4. **주간 리포트**: 어떤 증상이 언제, 어떤 음식 뒤에 있었는지 돌아봐요.

## 디자인 규칙

- [docs/design.md](docs/design.md)

## 키스크린

![Mealu 키스크린 5개](keyscreens/mealu-keyscreens.png)

[PDF로 보기](keyscreens/mealu-keyscreens.pdf) · 화면 속 기록은 예시 데이터예요.

## 배포 링크

화면을 보려면 로그인이 필요해요.

| 화면 | 주소 |
|---|---|
| 홈 | https://huddling-mvp-demo-gules.vercel.app/ |
| 식사 기록 | https://huddling-mvp-demo-gules.vercel.app/meal |
| 증상 기록 | https://huddling-mvp-demo-gules.vercel.app/symptom |
| 식후 타이머 | https://huddling-mvp-demo-gules.vercel.app/timer |
| 메모 | https://huddling-mvp-demo-gules.vercel.app/memo |
| 주간 리포트 | https://huddling-mvp-demo-gules.vercel.app/report |
| 설정 | https://huddling-mvp-demo-gules.vercel.app/settings |

## 빈 화면·오류 화면

| 홈 (기록 없음) | 리포트 (기록 없음) | 홈 (불러오기 실패) | 리포트 (불러오기 실패) |
|---|---|---|---|
| ![](docs/screens/empty-home.jpg) | ![](docs/screens/empty-report.jpg) | ![](docs/screens/error-home.jpg) | ![](docs/screens/error-report.jpg) |

## 내 컴퓨터에서 실행하기

1. `.env.local` 파일에 Supabase(데이터 저장소)의 공개 주소와 공개 키를 넣어요. 이 파일은 GitHub에 올리지 않아요.
2. `npm install`
3. `npm run dev` 후 http://localhost:3000 열기

## 기획 문서

[시장 조사](docs/01_market.md) · [인터뷰](docs/02_interview.md) · [도메인 스토리](docs/03_domain-story.md) · [PRD](docs/04_prd.md)
