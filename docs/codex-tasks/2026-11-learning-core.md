# Codex 任務書：學習核心（可信的課程流程、作答紀錄、複習）

- 開立：2026-11-11，Claude（方向與驗收）
- 規格：`docs/learning-core-spec.md`。這份任務書與規格衝突時，以任務書為準，並在報告中指出衝突。
- 分支：從 **`rebuild/2026-10` 最新版**開 **`codex/learning-core`**。不要從 `codex/m1-foundation` 或你上次的 commit 開。
- 成果報告：完成後寫 `docs/codex-tasks/2026-11-learning-core-report.md`
- 不在這次範圍：家長週報、移除獎勵舖與寶箱畫面、畫面風格。這些是下一份任務書。

## 0. 先讀

1. `docs/learning-core-spec.md`（全部）
2. `docs/project-handoff.md`、`docs/codex-tasks/2026-11-m1-foundation-review.md`
3. `frontend/src/data/book1.ts`（課程檔轉成關卡與題目）
4. `frontend/src/features/childPortal/InteractiveClassroom.tsx`、`ClassroomModeScreens.tsx`、`CharacterInfoPanel.tsx`
5. `frontend/src/features/childPortal/modals/StageQuizExamModal.tsx`
6. `frontend/src/lib/adaptiveWriting.ts`、`frontend/src/lib/storage/index.ts`、`frontend/src/lib/sync/merge.ts`
7. `frontend/src/pages/ChildPortalPage.tsx`、`frontend/src/features/home/`

## 1. 規則（違反任何一條，整包退回）

1. **只在 `codex/learning-core` 工作。** 不推、不合併到 `main` 或 `rebuild/2026-10`。可以推這個分支到 origin。
2. **不改**：`shared/curriculum/**`、`shared/voice/**`、`frontend/public/audio/**`、`tools/audio/**`。課程檔裡的題目順序與 `stroke-count` 題保持原樣，由程式決定用不用。
3. **不做新的視覺設計。** 只能重用既有的 CSS class 與元件；需要的版面調整以最少的 CSS 完成，並在報告列出每一條新增或修改的 CSS 規則。不加動畫、漸層、陰影、圖示。
4. **不刪**任何學習者既有資料，包含金幣、星星、兌換紀錄。資料格式升版前先備份（沿用 `tongxuan_backup_<舊版本>`）。
5. 新增的畫面文字走既有 i18n。繁中、簡中、英文三種要完整；日、韓、西先用英文。不要把中文寫死在元件裡。
6. 不新增任何會把資料送到第三方的程式。
7. 新的學習規則一律寫成**純函式**放在 `frontend/src/lib/learning/`，不依賴 React、不直接讀寫儲存、時間與亂數由參數傳入，並有單元測試。元件只負責呼叫。
8. 每個工作包一個 commit（Conventional Commits）。commit 前跑完第 3 節的檢查。
9. 檔案有增刪，或含中文的檔案有修改時，commit 前跑 `python scripts/open_curriculum_rights_gate.py --sync-inventory`。
10. 不確定的地方，在報告的「未決事項」寫下你的假設，不要擴大範圍。
11. 單一檔案不超過 800 行，單一函式以 50 行內為原則。

## 2. 工作包

### W1 讓現有的課可信

**問題**（Claude 於 2026-11-11 實測）：
- 測驗的正確答案永遠是第一個選項：`book1.ts` 的 `quizItem` 依課程檔順序輸出選項，沒有打亂。64 題全部如此。
- 每個字的「生活詞彙」固定顯示該課前兩個生詞：`CharacterInfoPanel.tsx` 約第 110 行用 `dayPlan.vocabulary.slice(0, 2)`。
- 選聲調題同時顯示拼音與注音。
- 新手引導結束後以 `"char"` 模式開課，跳過課文：`useChildPortalController.tsx` 的 `handleOnboardingComplete`。
- 完成畫面寫「學會了全部生字、生詞與成語」：`ClassroomModeScreens.tsx` 約第 35 行。
- 重玩已完成的課會再次加金幣、星星與學習分鐘：`ChildPortalPage.tsx` 的 `recordLevelCompleted`。
- `useChildPortalController.tsx` 的 `handleToggleRecordLine` 沒有接到任何畫面，會無條件給金幣，並使用雲端語音辨識。
- 家長專區、成就視窗、切換學習者視窗、`keysEarned` 讀的是舊的 `levelsProgress`，實際進度在 `book1Progress`。

**要做**：
- 選項在出題時打亂。同一題在同一次作答中順序不變（重新渲染不能換位置）。
- 「生活詞彙」只顯示包含該字的生詞；沒有就只顯示該字的例詞。不重複顯示同一個詞。
- 選聲調題只顯示學習者使用的那一種（`phoneticAssist` 為 `pinyin` 顯示拼音，其餘顯示注音）。
- 新手引導結束後從課文開始。
- 完成畫面改成事實陳述（見 W4）。
- 已完成的課再做一次，不再加金幣、星星、學習分鐘，也不推進打勾勾約定。
- 刪除 `handleToggleRecordLine` 與相關的狀態、`SpeechRecognition` 呼叫。
- 上述四處進度統計改讀 `book1Progress`（經 `alignBook1Progress`）。

**驗收**：
- 單元測試：打亂後正確答案仍被標為正確；用固定亂數種子時順序可重現；連續產生 64 題，正確答案不會都在同一個位置。
- 單元測試：`我` 的生活詞彙不含 `你好`、`不好`。
- `grep -rn "SpeechRecognition" frontend/src` 沒有結果。
- 重玩第 1 課前後，學習者的 `points` 與 `totalMinutesLearned` 不變（單元或 e2e 測試）。

### W2 作答紀錄

**要做**：
- 新增 `frontend/src/lib/learning/skillRecords.ts`（純函式）與儲存鍵 `tongxuan_skill_records`。
- 紀錄的鍵：學習者 id、項目（字或詞，以繁體字形為準）、能力。能力有三種：`recognize`（看字知道怎麼唸）、`listen`（聽音找到字）、`write`（只限課程檔 `write: true` 的字）。生詞只有 `recognize` 與 `listen`。
- 每筆紀錄存：
  - `attempts`：最近 10 次作答，每次有 `correct`（布林）與 `at`（ISO 時間）；
  - `totalAttempts`、`totalCorrect`；
  - `intervalIndex`（對應 W5 的間隔表）、`dueDay`（本地日期 `YYYY-MM-DD`，沿用 `homeModel.ts` 的 `localDayKey`）；
  - `firstLearnedDay`、`updatedAt`。
- 另存每節課的紀錄 `tongxuan_lesson_log`：學習者 id、關卡編號、日期、各段落實際經過的秒數、是否完成。只留最近 120 筆。秒數是量測值，App 被切到背景的時間不計入。
- 儲存格式升到版本 2：`migrate()` 從版本 1 升級時先備份。既有的 `tongxuan_writing_progress_v2` 保留不動，並據此為已練過的字建立 `write` 紀錄的初始值（已精熟的視為答對一次）。
- 壞資料逐筆修補，不整份拒絕（沿用 M1 的做法與備份規則）。
- 同步：同步檔升到 `version: 3`，加入 `skillRecords` 與 `lessonLog`；仍要能讀 `version: 1` 與 `2`。合併規則：
  - `skillRecords` 每筆：兩邊的 `attempts` 依 `at` 合併去重，保留最新 10 次；`totalAttempts` 與 `totalCorrect` 取較大的一邊；`intervalIndex`、`dueDay` 取 `updatedAt` 較新的一邊。
  - `lessonLog`：依（學習者、關卡、日期）去重，保留完成的那一筆。
  - 合併必須冪等。

**驗收**：
- 單元測試：記錄一次作答；超過 10 次只留最新 10 次；版本 1 → 2 遷移（含備份、冪等）；壞掉的一筆不影響其他筆；兩台裝置合併（各自作答不同的字、同一個字都作答、合併兩次結果相同）；讀 `version: 2` 的雲端檔。
- 用版本 1 的資料（Claude 驗收時會放一份）打開 App，進度、金幣、寫字進度不變。

### W3 題目產生器

**要做**：
- 新增 `frontend/src/lib/learning/questionBank.ts`（純函式）。輸入：要考的項目與能力、目前學過的字（到本課為止）、課程資料、學習者的 `phoneticAssist`、亂數函式。輸出：題目（沿用 `QuizQuestionItem`，必要時擴充欄位，並帶上「這題在考哪個項目的哪種能力」）。
- 題型：
  - `listen-char`（考 `listen`）：播放字音，選字。
  - `char-reading`（考 `recognize`，取代選聲調）：顯示字，選讀音。干擾選項沿用 `lib/tones.ts` 的聲調變化，只顯示一種注音或拼音。
  - `cloze-sentence`（考 `recognize`）：使用課程檔裡已寫好的填空題，其答案字就是被考的項目。課程檔沒有該字的填空題時，改出 `char-reading`。
  - `listen-word`（考生詞的 `listen`）：播放生詞，選詞。
- 干擾選項只能用**已經學過的字或詞**，優先選同一課的；不夠時用較早的課補。選項一律 4 個（學過的不足 4 個時有幾個用幾個，最少 2 個）。
- 不產生 `stroke-count` 題。課程檔裡的這類題目忽略即可。
- 題目說明文字在出題時用既有的 `onPlaySound` 播放。沒有錄音的句子會退回瀏覽器語音，這是預期行為。**報告中列出所有新增、需要錄音的句子**，由 Claude 之後補錄。

**驗收**：
- 單元測試：每種題型的正確答案與被考的項目一致；干擾選項不含未學過的字；同一題沒有重複選項；固定亂數種子時結果可重現；第 1 課只學過 6 個字時仍能出題。
- 用第 1、2 階段全部 8 課各產生一次小檢查，沒有例外、沒有空選項（單元測試）。

### W4 一節課的五段流程

**要做**：
- 新增 `frontend/src/lib/learning/lessonSession.ts`（純函式的狀態機）：段落依序為 `review` → `text` → `chars` → `check`，各段的完成條件、目前位置、能不能前進。
- 進度存在 `tongxuan_lesson_session`（每位學習者一份，記關卡與做到哪裡）。中途離開，下次從那一段繼續；隔天或換了關卡就重新開始。
- 從首頁開始一課，一律從第一段開始，不再有「認字寫字」「生詞朗讀」兩個獨立入口：移除首頁的 `ModeCards`，`LevelContents` 改成只顯示內容、不能點進單一模式。
- 各段：
  - **`review`**：由 W5 提供題目。沒有到期項目時直接跳過。
  - **`text`**：每一句都要播放過至少一次，才能按「繼續」。不評分。
  - **`chars`**：逐字進行，沿用現有的生字畫面。每個字要：播放過發音 → 答對一題小確認（`listen-char`，3 個選項）→ 如果是 `write: true` 的字，完成寫字。都做完，「下一個生字」才能按。
    - 小確認答錯：提示再看一次這個字，然後重問；記錄以第一次作答為準，記到 `listen`。
    - 寫字沿用 `adaptiveWriting.ts` 的階段，不改它的判定。新增上限：同一個字在同一節課「自己寫」失敗 3 次，就可以前進，並記一次 `write` 答錯。完成一次「自己寫」記一次 `write` 答對。
    - `write: false` 的字不要求寫，維持現在的提示文字。
  - **`check`**：8 題。本課每個新字一題（`recognize` 與 `listen` 輪替），其餘名額從已學過的舊字出。第 1 課沒有舊字，就出 6 題。
    - 答錯：顯示正確答案並播放發音，這題排到最後再問一次。記錄以第一次作答為準。
    - 每題都作答過才算完成。
- 完成畫面只陳述事實，例如：「今天的課做完了。新學 6 個字，其中 2 個要再練。」不顯示星星、鑰匙、金幣，不出現「通關」「學會了全部」。
- 一節課完成後：該關標為 `completed`、下一關解鎖（沿用 `completeLevel`），**不論小檢查答對幾題**。`starsEarned` 傳 0、金幣傳 0。學習分鐘改用量測到的時間。
- 記錄每段落的秒數到 `tongxuan_lesson_log`（W2）。
- **階段檢核**（`StageQuizExamModal`）：題目改由 W3 產生，涵蓋該階段全部的字，每字一題，最多 20 題。拿掉 60 分及格線：做完就算完成並解鎖下一關。每題記錄作答。結果畫面陳述事實（答對幾題、哪些字要再練），不顯示星星與金幣。

**驗收**：
- 單元測試：狀態機在條件未滿足時不能前進；中途離開後能恢復；隔天重新開始；寫字失敗上限。
- e2e（更新既有的 `frontend/e2e/book1-foundation.spec.ts`，桌機與 iPad 尺寸）：
  1. 第 1 課：課文沒有全部播放時「繼續」不能按；
  2. 生字沒聽、沒答小確認時「下一個生字」不能按；
  3. 走完整節課後第 1 課完成、第 2 課解鎖，學習者金幣與星星不變；
  4. 重新整理後進度還在；離線重新整理後首頁能開。
  - 寫字可以沿用只存在於 `test-e2e` 建置的掛鉤。
- `grep -rn "test-e2e" frontend/dist` 在正式建置沒有結果。

### W5 複習排程

**要做**：
- 新增 `frontend/src/lib/learning/reviewScheduler.ts`（純函式）。
- 間隔表：`[1, 3, 7, 14, 30]` 天。答對：`intervalIndex` 加 1（最多到最後一格），`dueDay` 為今天加上該間隔。答錯：`intervalIndex` 歸 0，`dueDay` 為明天。新學的項目第一次記錄後 `dueDay` 為明天。
- 掌握程度（函式回傳，供之後的家長週報使用）：
  - `needs_help`：最近 5 次作答中錯 2 次以上；
  - `mastered`：曾在間隔 14 天以上的複習中答對（`intervalIndex` 到達最後兩格之一後又答對）；
  - `new`：只有學習當天的紀錄；
  - 其餘為 `practicing`。
- 選題：今天到期（`dueDay` 不晚於今天）的項目中最多選 10 個，順序為：前一次作答答錯的 → `needs_help` 的 → 其餘依到期日由早到晚。沒選到的留到下一節課。
  - `write` 的複習一節課最多 2 個，做法是一次「自己寫」。
  - 只選本課**之前**已學過的項目。
- `review` 段落（W4）用 W3 的產生器把選到的（項目、能力）變成題目。答錯同樣顯示答案、最後再問一次，記錄以第一次作答為準。
- 所有日期用本地日期，由參數傳入「今天」，測試不依賴系統時間。

**驗收**：
- 單元測試：間隔前進與歸零；到期判斷；10 題上限與優先順序；`write` 最多 2 個；四種掌握程度；跨月與跨年的日期計算。
- 模擬測試（單元測試即可）：一位學習者每天一課連續 14 天、每題有固定比例答錯，每天的複習題數都不超過 10，且第 1 課的字在這 14 天內至少被複習 3 次。
- e2e：完成第 1 課後，把「今天」往後撥一天（可用只存在於 `test-e2e` 建置的方式，或直接改儲存裡的 `dueDay`），開始第 2 課時先出現複習，且題目只含第 1 課的字。

## 3. 每個 commit 前的檢查

```bash
cd frontend && npm run test && npm run build && npm run test:e2e
python scripts/curriculum_check.py
python scripts/tbcl_coverage.py --check-order
python scripts/open_curriculum_rights_gate.py --check
cd backend && python -m pytest -q tests/test_open_curriculum_rights_gate.py tests/test_commercialization.py
```

工作目錄注意事項：
- 主資料夾目前在 `codex/m1-foundation`，有擁有者未提交的修改：`.claude/launch.json`、`shared/content-sources/public-repo-audit.json`、`資產/APP LOGO.png`，以及未追蹤的 `資產/APP LOGO 2.png`。**不要 commit、不要還原、不要刪除它們。**
- 如果切換分支時被 `public-repo-audit.json` 擋住，用 `git stash push -- shared/content-sources/public-repo-audit.json` 暫存它，並在報告中註明。不要用 `checkout --` 或 `reset --hard`。
- 權利檢查若只因 `資產/APP LOGO.png` 的雜湊不符而失敗，可以忽略並在報告註明。

## 4. 成果報告格式

`docs/codex-tasks/2026-11-learning-core-report.md`：

1. 每個工作包：commit 雜湊、改了哪些檔案、驗收項目逐條「通過／未通過＋證據」。
2. 資料格式：`tongxuan_skill_records`、`tongxuan_lesson_log`、`tongxuan_lesson_session`、同步檔 `version: 3` 各一份範例 JSON；版本 1 → 2 遷移前後的範例。
3. 新增或修改的 CSS 規則清單。
4. 新增、需要錄音的句子清單（繁體與簡體）。
5. 未決事項與假設；任務書與規格衝突的地方。
6. 已知限制。

## 5. Claude 驗收方式

Claude 會在乾淨的工作樹重跑第 3 節所有檢查，並另外：
- 以孩子的身分實際走完第 1、2 課，確認每一段都不能跳過、答案位置隨機、答錯會重問；
- 檢查儲存裡的作答紀錄與實際作答一致；
- 把日期往後撥，確認複習的內容、題數與優先順序；
- 用版本 1 的舊資料與兩台模擬裝置測遷移與同步合併；
- 逐條比對第 1 節規則，特別是沒有動到課程檔、音檔，也沒有新的視覺設計；
- 檢查 `dist/` 沒有 CDN、測試掛鉤。

全部通過才合併到 `rebuild/2026-10`；有問題會寫在 `docs/codex-tasks/2026-11-learning-core-review.md` 退回。
