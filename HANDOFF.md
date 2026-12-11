# HANDOFF — 템플릿 일괄 적용 (과제 5, AI A → AI B)

## 1. 목표
필름한컷 템플릿 탭의 템플릿 항목마다 **"사진 여러 장에"** 버튼 → PNG·JPEG 여러 장(최대 30장) 선택 → 템플릿을 입혀 사진마다 파일 하나씩 내려받기. 진행 중 "n / 전체" 문구와 **멈추기** 버튼, 끝나면 결과 목록(만든 파일, 건너뛴 파일과 이유)을 템플릿 패널(`#pane-template`) 안에, 4개 언어(ko·en·zh·ja) 문구. `t05.html` 고정 검사 10개 모두 통과 + 기존 `tests.html` 그대로 통과. 외부 라이브러리·외부 요청 추가 금지, 앨범 디자인(라이트/다크) 유지.

## 2. 현재 상태
- 코드 기준 커밋: `24c73e5886fc8ea7115629c48ee4b541e3d29563` (브랜치 `t5/a`, 시작 커밋 `f4dec37`에서 1커밋). 이 HANDOFF는 그 다음 별도 커밋.
- 만든 것 (`js/app.js` "템플릿 일괄 적용" 블록, `#tplFile` change 처리 바로 아래):
  - `renderTemplateList()`: 항목 버튼 순서 불러오기 · 수정 · 파일로 · **사진 여러 장에** · 지우기 (키 `batch.button`).
  - `index.html`: 숨은 입력 `#batchFile` (`multiple`, `accept="image/png,image/jpeg,.png,.jpg,.jpeg"`).
  - `pickBatch(id)` → `#batchFile.click()` → change → `runBatch(t, files, onStep)`.
  - `runBatch`: 31번째부터 `code:'limit'`로 건너뜀, `FL.inspect`로 빈 파일(`empty`)·형식(`unsupported`/`notImage`) 등 거름, 지금 장면과 별개의 `shot`에 `TP.applyTo` → `CV.exportBlob(shot, settings.format)` → `download()`. 이름 `filmcut_<원래이름>.jpg|png`, 겹치면 `_2`, `_3`… 결과 `{results:[{file, ok, out, size, code}], stopped, total}`. 멈추기용 `batchRun.cancel` 플래그 있음(아직 UI 없음). 사진 사이 250ms 쉼.
  - `js/i18n.js`: ko `batch.button`만 추가 (en·zh·ja 없음 → 지금은 한국어로 대체 표시됨).

## 3. 실행 명령
PowerShell (Python·Node 없음, 5520 포트 쓰지 말 것). `<worktree>`는 이 저장소 루트 절대 경로:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\troo6\OneDrive\문서\부트캠프\개인과제_pro\.claude\serve.ps1" -Root "<worktree>" -Port 5531
```
- 고정 검사: `http://localhost:5531/t05.html` (1~2분 뒤 "10개 중 N개 통과", 결과는 `window.__t05`)
- 기존 검사: `http://localhost:5531/tests.html` (결과 `window.__results`)

## 4. 통과 검사 (마지막 회차 = 회차 1)
| K01 | K02 | K03 | K04 | K05 | K06 | K07 | K08 | K09 | K10 |
|---|---|---|---|---|---|---|---|---|---|
| PASS | PASS | PASS | FAIL | FAIL | FAIL | FAIL | FAIL | FAIL | PASS |

## 5. 남은 문제
- **K04** 진행 문구 없음: 패널에 "n / 전체"(빗금 양쪽 띄어쓰기) + 진행 중 보이는 `멈추기` 버튼이 없음. 검사는 "패널이 1.5초 안 바뀌고 멈추기 버튼 없음"을 끝으로 보므로, UI가 없으면 일괄 처리가 덜 끝났는데 다음 검사로 넘어감.
- **K05** 멈추기 버튼·"멈췄" 문구 없음 (`batchRun.cancel = true`로 연결하면 됨).
- **K06** 결과 목록 없음: 패널 안(`#tplList` 밖) 보이는 `li` 한 줄씩, 건너뛴 줄에 원래 이름 + "지원하지 않아요".
- **K07** 31장: 위 이유로 검사가 일찍 끝나 5개만 셈. 31번째 줄에 "30" 들어간 이유 문구 필요.
- **K08·K09** "파일 선택 창이 열리지 않음": 앞 일괄이 아직 도는 중이라 `pickBatch`가 무시함(`if (batchRun) return`). 진행 UI가 생기면 풀릴 것. K08 "빈 파일" 문구, K09 en·zh·ja 문구(키 이름 노출 금지) 필요.

## 6. 다음 작업
1. `#pane-template`에 진행 영역 추가: `onStep`으로 "i / total" 문구 + `멈추기` 버튼(진행 중에만, 끝나면 숨김), 시작 직후 "0 / total"부터.
2. 끝나면 결과 목록 `ul`: 만든 파일 이름(+크기), 건너뛴 파일은 원래 이름 + 이유(`code` → 문구: empty "빈 파일", unsupported/notImage "지원하지 않아요", limit "30장", 기존 `err.*` 재사용 가능). 멈춘 경우 "멈췄어요" 문구.
3. `batch.*` 문구를 ko(`js/i18n.js` ko·en) / zh·ja(`js/i18n-more.js`)에 모두 추가.
4. CSS는 `css/style.css` 기존 변수로 라이트/다크 모두 확인. `t05.html` 10/10, `tests.html` 실패 0 확인.

## 7. 변경 금지 범위
`t05.html`, `js/t05.js`, `docs/과제5_카드1_고정값.md` 수정 금지. 기존 템플릿 버튼 순서(첫째 불러오기·둘째 수정·마지막 지우기) 유지, `tests.html`/`js/tests.js` 기존 검사(T03·E 35개) 깨지 말 것. 검사 모드(`?test`)에서도 내려받기 생략 금지. 외부 라이브러리·외부 주소 요청·CSP 완화 금지. 사용자 저장소 지우지 말 것(검사는 `safecaption.test.`만). push는 `flameehyun/filmcut-plus`의 `t5/*`만, 어느 레포의 `main`에도 금지.

## AI A 사용량
- 시작 2026-12-11 19:42:58 · 종료 2026-12-11 19:46 (HANDOFF 커밋 시각) · 실제 작업 시간 약 4분
- 사람 요청 수: 1 (최초 요청만, 추가 요청 0)
- 도구 호출 수: 약 25회
- 중단 사유: 계획한 중단 시점(K01~K03 통과) 도달

| 회차 | 시각 | 통과 수 | 실패 ID |
|---|---|---|---|
| 0 (기준, 구현 전) | 19:44 | 1/10 | K01~K09 |
| 1 | 19:45 | 4/10 | K04, K05, K06, K07, K08, K09 |

- 오류 회차 수(FAIL이 하나라도 있는 회차): 2 (회차 0·1 — 둘 다 계획상 남겨 둔 미구현 항목 FAIL)
