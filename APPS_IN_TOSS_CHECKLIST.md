# 앱인토스(Apps in Toss) 게임 미니앱 출시 체크리스트 — 기사의 모험 (chessrpg)

이 문서는 `feat/apps-in-toss-polish` 브랜치에서 진행한 다듬기 내용과, 앱인토스 콘솔에서 사람이 직접 해야 남는 작업, 그리고 검증 결과를 정리한 것입니다.

---

## 1. 변경 내역 (이번 브랜치)

### 1-1. 버그·깨진 참조·콘솔 에러 수정
- **없는 배경 이미지 참조 제거**: `css/style.css`, `css/main.css`, `css/title.css`가 `../assets/title.png`(저장소에 없는 파일 → 404)를 불러오던 것을 CSS 그라디언트 배경으로 교체.
- **대전 모드 체스 규칙 누락**: `versus.html`에 `js/chess-rules.js`가 빠져 있어 모든 기물이 아무 칸이나 이동할 수 있던 문제 수정.
- **2인 플레이에서 흑색 기물 선택 불가**: `js/game.js`가 항상 `playerColor`(백색) 기준으로 기물을 선택해, 대전 모드·연습 2인 플레이에서 흑색 차례가 막히던 문제 수정(내 차례 색 = 현재 차례 색으로 판단).
- **AI(백색) 선택 시 게임 정지**: `practice.html`/`tournament.html`에서 AI가 백색(선공)이면 AI가 첫 수를 두지 않아 아무도 움직일 수 없던 문제 수정(AI 선공 시 자동으로 첫 수 착수).
- **던전 승리가 저장되지 않음**: `dungeon.html`에는 `dungeon-select.js`의 `completeLevel()`이 없어 레벨 완료가 기록되지 않던 문제 수정 → 공용 저장소 `js/dungeon-data.js`로 분리(기본 던전 2개 자동 시드 포함, `level-1`을 URL로 바로 열어도 동작).
- **던전 레벨 ID 전달 누락**: `dungeon.html?level=...`로 직접 진입해도 `currentPlayingLevel`/`window.currentLevelId`가 비어 다음 스테이지/재도전이 동작하지 않던 문제 수정.
- **커스텀 AI 선택 시 아무 동작 없음**: `openCustomAISettings()`/`closeCustomAIModal()`이 정의되어 있지 않던 문제 수정(깊이 1~4, 실수 확률 0~45% 설정 모달 구현 → `localStorage.customAISettings`).
- **난이도 선택 미반영**: `#ai-difficulty` 값이 AI 강도·골드 보상에 전혀 쓰이지 않던 문제 수정(1=탐색 1, 2=탐색 2, 3=탐색 3 + 실수 확률, 승리 보상 50/100/200골드).
- **'내 기물'(pieceSetup) 설정 미반영**: 메인 화면에서 저장한 백색 기물 배치가 게임에 적용되지 않던 문제 수정(일반 기물만 허용).
- **던전 에디터**: 보드 전체 삭제 후 기물 개수 표시가 갱신되지 않던 문제, 저장 실패(이름 없음) 상태에서 `테스트 플레이`가 `level=null`로 이동하던 문제, 저장된 레벨 목록이 비었을 때 안내가 없던 문제 수정.
- **완료 레벨 체크 표시 위치 오류**: `.level-card`에 `position: relative`가 없어 `✓`가 화면 모서리로 튀던 CSS 수정.
- **사용자 입력 HTML 이스케이프**: 던전 레벨 이름/설명을 `innerHTML`에 넣을 때 이스케이프 누락 보완(`DungeonData.escapeHtml`).
- **오디오 누수/자동재생 경고**: 효과음마다 새 `AudioContext`를 만들던 것을 하나의 공용 컨텍스트로 통합, 자동재생 정책에 맞게 첫 터치 이후에만 재생 시작.
- **배경음악 초기화 누락**: 게임 페이지에서 `initBackgroundMusic()`이 호출되지 않아 음악 토글이 무의미하던 문제 수정(모든 페이지 자동 초기화), 음악 ON/OFF 아이콘·`aria-label` 갱신 추가.
- **백그라운드/광고 중 사운드 처리**: `visibilitychange`로 백그라운드 시 일시정지·복귀 시 재개, `TossAdapter`의 `adStart`/`adEnd` 이벤트로 광고 중 음악 일시정지(앱인토스 게임 출시 가이드 항목).

### 1-2. 모바일 뷰포트 · Safe-Area · 체스판 반응형
- 모든 HTML에 `viewport-fit=cover`, `maximum-scale=1.0, user-scalable=no`, `theme-color` 적용.
- `css/style.css` / `main.css` / `title.css` / `dungeon-select.css` / `dungeon-editor.css`:
  - `env(safe-area-inset-*)`로 상·하·좌·우 Safe Area 패딩 적용(노치·Dynamic Island·홈 인디케이터 대응).
  - `100vh` → `100dvh` 폴백, `overflow-x: hidden`, `overscroll-behavior-y: none`, `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`.
  - 체스판: JS가 인라인으로 `width/height: 640px`을 박던 것을 제거하고 `width:100%; max-width:480px; aspect-ratio:1/1` + 8×8 `minmax(0,1fr)` 그리드로 변경 → 390px에서 334px, 360px에서 312px, 320px에서 272px 정사각형으로 잘리지 않음.
  - 기물 글리프 크기 `clamp()`, 흰 기물/검은 기물 대비용 색·그림자, 가능한 수(점)·잡는 수(초록 테두리)·마지막 수·힌트(파랑/초록 펄스)·선택 칸 강조.
  - 터치 타깃 최소 44px, 호버 효과는 `(hover:hover) and (pointer:fine)`에서만.
  - 모달·승리 모달·토스트 Safe Area 대응, 모바일에서 세로 스크롤 허용.
  - 에디터 보드도 같은 반응형 `.chessboard` 사용(기존 인라인 60px 정사각형 제거).
- 터치 피드백: 같은 칸 재탭 시 선택 해제, 빈 칸 탭 시 선택 해제, AI 생각 중 입력 잠금(`aiThinking`), 현재 차례 플레이어 카드 강조.

### 1-3. 앱인토스 SDK·수익화 어댑터 (`js/toss-adapter.js`, 신규)
- 외부 광고 네트워크/자체 소셜 로그인 없이 SDK 호출을 한 곳에 모은 얇은 어댑터(`window.TossAdapter`).
- 지금 일반 웹에서는 **mock/fallback**으로 동작하고, 앱인토스 번들에서 `window.__TOSS_SDK__`에 `@apps-in-toss/web-framework` 모듈을 넘기면 실제 SDK로 전환됩니다(파일 상단 주석에 방법 명시).
- 지원 API: `loadFullScreenAd`/`showFullScreenAd`(v2 함수형·v3 도메인 모두), `Game.setLeaderboardScore`(구 `submitGameCenterLeaderBoardScore`), `Game.openLeaderboard`(구 `openGameCenterLeaderboard`).
- **전면형 광고 훅** (사용자가 버튼을 누른 뒤에만 노출 — "예상치 못한 광고 노출" 금지 준수):
  - 던전: 승리 모달의 `다음 스테이지`(stage-transition), `다시 시작`(stage-retry) → `TossAdapter.ads.showInterstitial(...)`.
  - 모든 모드: 판이 끝난 뒤 `다음 판 시작` 버튼을 누를 때만 (`next-round`). 중간 리셋에는 광고 없음.
- **보상형 광고 훅** (`userEarnedReward` 이벤트를 받았을 때만 보상 지급):
  - `💡 힌트` 버튼: AI 최적 수를 보드에 강조 표시(광고 시청 후).
  - `↩️ 무르기` 버튼: 마지막 수 되돌리기(AI 모드에서는 플레이어 차례로 돌아올 때까지 최대 2수).
  - 패배 배너의 `🎬 광고 보고 한 번 더` 버튼: 마지막 수를 되돌려 계속 도전(revive).
  - 광고를 못 불러오면(재고 부족·제한 지면 등) 토스트로 안내하고 게임 흐름은 막지 않음.
- **리더보드 훅**:
  - 승리 시 `TossAdapter.leaderboard.submitScore(보유 골드)` 호출(웹 mock에서는 `localStorage.tossLeaderboardLastScore`에 기록).
  - 메인 화면 `🏆 리더보드` 버튼 → `TossAdapter.leaderboard.open()` (웹에서는 "토스 앱에서 확인할 수 있어요" 토스트).
- 광고 미리 불러오기: 페이지 로드 후(`DOMContentLoaded`)와 포그라운드 복귀 시 `loadFullScreenAd`로 미리 로드, 노출 후에는 `load → show → load` 패턴으로 다음 광고를 미리 불러 둠.
- 이벤트(`adStart`/`adEnd`/`mockRewarded`/`scoreSubmitted` 등)를 `TossAdapter.on(name, fn)`으로 구독 가능 → `music.js`가 광고 중 음악 일시정지를 위해 사용.

### 1-4. 외부 CDN 제거 + 로컬 AI 엔진 (`js/ai-engine.js`, 신규)
- 모든 게임 페이지가 `https://cdn.jsdelivr.net/npm/stockfish.js@10/stockfish.min.js`(약 1.6MB, GPLv3)를 불러오던 것을 제거하고 `js/stockfish-integration.js` 삭제.
- 대신 오프라인으로 동작하는 자체 체스 AI(`window.LocalAI`): 알파-베타 미니맥스 + 반복 심화 + 기물-위치 점수표(PST) + 시간 제한.
- 난이도(탐색 깊이 1~4, 실수 확률)와 연동. 실패하거나 수가 없으면 기존 랜덤 AI로 폴백.
- 네트워크 요청 0건(외부 CDN·폰트·이미지 없음), `eval`/`iframe` 없음.

### 1-5. 기타
- 메인 화면에 `🏆 리더보드` 버튼 추가.
- 모든 게임 페이지에 토스트(`#toast`)와 `힌트`/`무르기` 버튼 추가, 던전 하단 버튼 문구를 실제 이동 대상에 맞게 `← 던전 선택`으로 수정.
- 던전 기본 레벨/진행도 저장을 `js/dungeon-data.js`로 통합(던전 선택·던전·에디터 3개 페이지 공용).
- 페이지별 스크립트 순서 정리: `toss-adapter.js` → `dungeon-data.js`(던전 계열) → `ai-engine.js` → `chess-rules.js` → `music.js` → `game.js`.

### 1-6. 파일 목록
| 구분 | 파일 |
| --- | --- |
| 신규 | `js/toss-adapter.js`, `js/ai-engine.js`, `js/dungeon-data.js`, `APPS_IN_TOSS_CHECKLIST.md` |
| 삭제 | `js/stockfish-integration.js` |
| 수정 (JS) | `js/game.js`, `js/main.js`, `js/music.js`, `js/dungeon-select.js`, `js/dungeon-editor.js` |
| 수정 (CSS) | `css/style.css`, `css/main.css`, `css/title.css`, `css/dungeon-select.css`, `css/dungeon-editor.css` |
| 수정 (HTML) | `index.html`, `title.html`, `puzzle.html`, `practice.html`, `tournament.html`, `versus.html`, `dungeon.html`, `dungeon-select.html`, `dungeon-editor.html` |

---

## 2. 남은 콘솔·수동 작업 (사람이 해야 하는 것)

### 2-1. 앱인토스 콘솔 · 사업자 정보
1. [앱인토스 콘솔](https://apps-in-toss.toss.im) 가입 → **워크스페이스 생성** → **사업자 등록**(사업자등록증: (주)에이아이포원 정보. 검토 영업일 1일 내외).
2. **앱 등록** (`앱 > +등록하기`):
   - 앱 유형: **게임**
   - `appName`(예: `chessrpg`, `intoss://chessrpg` 딥링크에 사용, 등록 후 변경 불가)
   - 앱 이름 / 앱 로고 / 썸네일 / 스크린샷(세로 360~420×640~740 기준, 1x·2x) / 앱 설명·검색 키워드 / 고객문의 이메일
   - 카테고리(게임 > 보드/퍼즐 계열), **리더보드** 설정: 점수 단위 = 보유 골드(정수), 정렬 = 높은 순
   - 웹보드 게임 아님(실제 돈/쿠폰 내기 없음)
3. **게임 등급분류** (게임산업진흥법 — 필수, 없으면 출시 불가):
   - 방법 A: 구글 플레이/앱스토어/원스토어에 먼저 출시해 **자체등급분류**를 받고, 콘솔에 스토어 URL + 자체등급분류 게임물 정보(등록자명·등급분류사업자명·일자·번호·이용등급·내용정보) + 대표자 인감/사인 이미지 + 플레이 화면 2장 첨부.
   - 방법 B: **게임물관리위원회(GRAC) 등급분류 심의**를 받아 등급분류증명서 PDF 첨부.
   - 현재 콘텐츠는 체스 기물 캡처 중심의 보드게임(선정성·폭력성 표현 없음, 확률형 아이템·결제 없음) — 내용정보 해당 여부는 심의/자체등급분류 시 확인.

### 2-2. `.ait` 앱 번들 빌드 파이프라인 (저장소에 아직 없음)
현재 저장소는 빌드 도구 없는 순수 정적 HTML/CSS/JS입니다. 앱인토스 콘솔에 올릴 `*.ait` 번들을 만들려면 **한 번** 다음 중 하나가 필요합니다.
- (권장) `npx create-ait-app`의 **Vanilla** 템플릿으로 새 프로젝트를 만든 뒤 이 저장소의 HTML/CSS/JS를 `public/` 또는 `src/`에 그대로 복사하고, `vite build && ait build`로 `dist/` → `.ait` 생성.
- 최소 설정 예시(`apps-in-toss.config.ts`):
  ```ts
  import { defineConfig } from '@apps-in-toss/web-framework/config';
  export default defineConfig({
    appName: '<콘솔에 등록한 appName>',
    webView: {},            // 세로 고정 등 방향 설정은 콘솔/문서의 webView 옵션 확인
    permissions: [],        // 위치·알림·연락처 등 권한 사용 없음
    webBundleDir: 'dist',
  });
  ```
- 번들 크기 제한: 압축 해제 기준 100MB 이하(현재 리소스는 약 0.2MB 수준으로 여유 큼).
- 빌드 진입 스크립트에서 SDK를 어댑터에 넘겨 주세요(예: `main.js` 또는 `index.html` 앞):
  ```js
  import * as sdk from '@apps-in-toss/web-framework';
  window.__TOSS_SDK__ = sdk;   // js/toss-adapter.js가 이 전역을 사용
  ```
  이 한 줄이 없으면 어댑터는 웹과 동일하게 mock으로 동작합니다(오류 없음).

### 2-3. 실제 광고 그룹 ID 주입
1. 콘솔 > **인앱 광고**에서 광고 그룹 발급:
   - 전면형(Interstitial) 그룹 ID → `js/toss-adapter.js` 상단 `AD_GROUP_IDS.interstitial`
   - 보상형(Rewarded) 그룹 ID → `AD_GROUP_IDS.rewarded`
   (또는 페이지에서 `window.TOSS_ADAPTER_CONFIG = { adGroupIds: { interstitial: '...', rewarded: '...' } }`로 덮어쓰기)
2. `isSupported()`가 false인 토스앱 버전(5.227.0 미만)에서는 자동으로 광고 없이 동작합니다.
3. 광고 제한 지면 오류(`1005`), 재고 부족(`1003`)은 토스트 안내 후 기능은 계속 이용 가능하도록 이미 처리되어 있습니다.

### 2-4. 리더보드
- 콘솔에서 미니앱 정보 **승인** 후에 `Game.setLeaderboardScore`가 동작합니다(승인 전에는 `LeaderBoard not found` 오류).
- 샌드박스/QR 테스트에서 기록한 점수는 실제 서비스 리더보드에 반영되지 않습니다.
- 리더보드 WebView를 열면 미니앱이 백그라운드로 가므로, 복귀 시 `visibilitychange` 처리(사운드 복구)가 동작합니다.

### 2-5. 실기기(토스앱) 테스트 — 콘솔 `토스앱 테스트` QR
- **Safe Area**: iPhone Dynamic Island 기기 1대 + Android 펀치홀 기기 1대에서 상단 뒤로가기/음악 버튼과 하단 버튼이 가려지지 않는지 확인.
- **세로 모드**: 세로 고정으로 설정했는지 확인(가로 회전 시 레이아웃 확인).
- **사운드**: 우측 상단 🔊 버튼으로 On/Off, 홈으로 나갔다 돌아왔을 때 재개, 광고 재생 중 음악 정지·종료 후 재개.
- **광고**: 전면 광고가 `다음 스테이지`/`다시 시작`/`다음 판 시작` 버튼을 누른 뒤에만 노출되는지, 보상형은 `userEarnedReward` 후에만 힌트/무르기/한 번 더가 지급되는지, 광고 실패 시에도 게임이 막히지 않는지.
- **리더보드**: 승리 후 점수 제출 → 메인 `🏆 리더보드`로 순위 확인.
- **뒤로가기/종료**: Android 시스템 백버튼으로 이전 화면 이동, 최상위에서 종료 확인 모달(토스 내비게이션 바 기본 동작) 확인.
- **최초 로딩 10초 이내**: 외부 요청이 없어 즉시 열림(로컬 검증 기준 DOMContentLoaded 이후 첫 화면까지 수백 ms).

### 2-6. 검토 요청 → 출시
- 콘솔 > 앱 출시 > `.ait` 업로드 → 최소 1회 토스앱 테스트 완료 → **검토 요청**(영업일 3~7일) → 승인 후 `출시하기`.

---

## 3. 정책 · 저작권 · 보안 점검

| 항목 | 상태 |
| --- | --- |
| 외부 광고 네트워크 | 없음(토스 인앱 광고 API만 어댑터로 연결, 현재 mock) |
| 자체 결제 / 인앱 결제 / 소셜 로그인 | 없음. 상점의 골드는 게임 플레이로만 얻는 무상 재화(실제 결제 없음) |
| 확률형 아이템(가챠·뽑기) | 없음. 상점은 골드로 특정 기물을 직접 구매 |
| 사행성 요소 | 없음(베팅·환전·경품 없음) |
| 외부 CDN / 외부 링크 / 자사 서비스 유도 / 앱 설치 유도 | 없음. jsdelivr(Stockfish) 제거 후 외부 요청 0건 |
| 외부 코드 실행(`eval`), `iframe`, SSR | 없음(정적 CSR/HTML만 사용) |
| 네트워크 통신 | 없음. 모든 데이터는 `localStorage`에만 저장 |
| 능동적 포커스/권한 요청 | 없음(위치·알림·연락처 미사용) |
| 이미지·폰트·음악 저작권 | 외부 리소스 없음. 배경은 CSS 그라디언트, 소리는 WebAudio로 생성한 자체 음 |
| 사용자 입력 XSS | 던전 레벨 이름/설명 HTML 이스케이프 처리 |
| 데이터 유지 | `localStorage`(골드·기물·던전 레벨·진행도·음악 설정·커스텀 AI 설정). 앱 삭제/캐시 삭제 시 초기화 |
| 광고 노출 원칙 | 사용자가 명시적으로 누른 버튼 뒤에만 전면/보상형 노출(예상치 못한 시점 노출 없음) |
| 터치/접근성 | 터치 타깃 44px 이상, `aria-label`(체스칸·음악 버튼), 토스트 `aria-live` |

---

## 4. 테스트 결과

Playwright(Chromium headless, mobile/touch, DPR 2) + 로컬 정적 서버로 검증했습니다.

### 4-1. 페이지 스모크 (390×844, 360×780, 320×568)
- 대상: `title.html`, `index.html`, `puzzle.html`, `practice.html`, `tournament.html`, `versus.html`, `dungeon-select.html`, `dungeon.html?level=level-1`, `dungeon-editor.html`
- 결과: **콘솔 에러 0건, `pageerror` 0건, HTTP 4xx/5xx 0건, 가로 넘침(overflow) 0건**.
- 체스판 렌더 크기(정사각형 유지):

| 뷰포트 | 체스판 | 에디터 보드 |
| --- | --- | --- |
| 390×844 | 334×334 | 358×358 |
| 360×780 | 312×312 | 328×328 |
| 320×568 | 272×272 | 288×288 |

### 4-2. 기능 흐름 테스트 — 34/34 통과 (`work/chessrpg-toss-screenshots/test-results.json`)
주요 항목:
- `title → index` 이동, 메인 `🏆 리더보드` mock 안내 토스트.
- 퍼즐: 기물 선택(가능 칸 2개·선택 강조) → `e2→e4` 이동 → AI 응수(약 550ms, depth 2) → 힌트(`f1→b5`, 강조 표시 + 토스트) → 무르기(초기 상태 복원) → 난이도 3(depth 3) 변경 → 커스텀 AI 모달 저장.
- 연습: `AI(백색)` 선택 시 AI가 선공(보드 뒤집힘, 1수 소비) → 플레이어 흑색 이동 → `2인 플레이` 전환 후 백·흑 모두 이동.
- 대전: 흑색 기물 선택·이동 정상, 힌트 버튼 숨김.
- 던전: 기본 레벨 2개 자동 생성 → 레벨1 이름 표시 → 플레이/AI 응수 → 승리 모달(+100골드, 1000→1100) → 레벨 완료 저장 → 리더보드 점수 훅(1100) → `다음 스테이지`로 레벨2 이동 → 패배 배너 + 보상형 revive로 계속 진행.
- 에디터: 기물 배치(wQ/bK) → 레벨 저장 → localStorage 확인 → 테스트 플레이(커스텀 보드·테스트 모드 표시) → 던전 선택에 커스텀 레벨/완료 표시.

### 4-3. TossAdapter / LocalAI 단위 검증
- mock(웹): `isToss=false`, 전면 광고 no-op `{shown:false, mock:true}`, 보상형 `{rewarded:true, mock:true}`, 점수 `{mock:true, score:'1234.57'}`, `localStorage.tossLeaderboardLastScore='1234.57'`, 리더보드 열기 `{opened:false, mock:true}`.
- SDK 스텁(실제 SDK 표면과 동일): `loadFullScreenAd({options:{adGroupId}})` → `loaded` → `showFullScreenAd` → `userEarnedReward`+`dismissed`에서 `rewarded:true`, `userEarnedReward`가 없으면 `rewarded:false`, `Game.setLeaderboardScore` `SUCCESS`, `Game.openLeaderboard` 동작, `load → show → load` 재로드 순서 확인.
- `isSupported()=false` 환경: 광고 없이 fallback 정상.
- LocalAI 속도(데스크톱 Chromium): depth 1=35ms, 2=32ms, 3=52ms, 4=58ms(27,317노드). 시간 제한(400~1500ms)으로 저사양에서도 멈추지 않음.

### 4-4. 스크린샷 (`work/chessrpg-toss-screenshots/`)
- `01-title-390x844.png`, `02-index-390x844.png`
- `03-puzzle-selected-390x844.png`, `04-puzzle-after-ai-390x844.png`, `05-puzzle-hint-390x844.png`, `06-puzzle-custom-ai-390x844.png`
- `07-practice-aiwhite-390x844.png`, `08-practice-2player-390x844.png`
- `09-versus-390x844.png`
- `10-dungeon-select-390x844.png`, `11-dungeon-level1-390x844.png`, `12-dungeon-victory-390x844.png`, `13-dungeon-level2-390x844.png`
- `14-dungeon-editor-390x844.png`, `15-dungeon-editor-saved-390x844.png`, `16-dungeon-test-play-390x844.png`
- 360×780: `20-title-360x780.png`, `21-index-360x780.png`, `22-puzzle-360x780.png`, `23-dungeon-select-360x780.png`, `24-dungeon-editor-360x780.png`
- `test-results.json` (항목별 PASS/FAIL 기록)

---

## 5. 알려진 한계 · 잔여 리스크

1. **게임 규칙**: 체크/핀/체크메이트 판정 없이 "킹이 잡히거나 상대 기물이 모두 사라지면 종료"인 기존 단순 규칙 유지. 폰 승급은 항상 퀸(승급 선택 UI 없음).
2. **퍼즐 모드**: 기존과 같이 AI 대전 형태이며 별도 퍼즐 포지션/정답 검증은 없음.
3. **`alert` / `confirm` / `prompt`**: 레벨 저장·삭제·에디터 불러오기 등에서 웹뷰 기본 다이얼로그를 사용. 토스 웹뷰에서 동작하지만 스타일/차단 이슈가 보이면 커스텀 모달로 교체가 필요합니다.
4. **`.ait` 번들 미생성**: 2-2의 빌드 파이프라인을 사람이 한 번 구성해야 콘솔 업로드가 가능합니다. SDK 브리지(`window.__TOSS_SDK__`)와 광고 ID 주입도 그 단계에서 이뤄집니다.
5. **광고 ID 미설정**: 현재 `AD_GROUP_IDS`가 비어 있어 토스 앱에서도 광고는 실제로 나오지 않고 mock으로 넘어갑니다(게임 흐름은 정상).
6. **리더보드 점수 = 보유 골드**: 서버 검증이 없어(앱인토스 리더보드 특성상) 클라이언트 값을 그대로 제출합니다. 점수 단위·정렬 정책을 콘솔에서 정해야 합니다.
7. **저장 데이터**: `localStorage` 기반이라 앱 데이터 삭제/캐시 정리 시 골드·던전 레벨이 초기화됩니다. SDK 3.1.0 이상에서 origin 정책이 바뀐 점(SDK 2.x localStorage 마이그레이션 문서)도 참고.
8. **사운드**: WebAudio 합성음이라 실기기 무음 모드/오디오 포커스 동작은 실기기 테스트가 필요합니다(백그라운드 전환·광고 이벤트 처리는 코드에 반영됨).
