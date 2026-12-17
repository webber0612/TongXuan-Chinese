# Codex 修改單：課文畫面把「對話」和「句子」分開

- **狀態：暫緩（2026-11-12）。先不要執行。** 編課規則正在重訂（`docs/curriculum-authoring-rules.md`），課文結構確定後再決定這張單要不要改。
- 開立：2026-11-12，Claude（方向與驗收）
- 分支：從 **`rebuild/2026-10` 最新版**（含這份修改單的 commit 或更新）開 **`codex/lesson-text-sections`**。不要從你之前的任何分支開。
- 成果報告：完成後寫 `docs/codex-tasks/2026-11-lesson-text-sections-report.md`
- 規模：小。一個畫面、一個資料轉換函式、測試。預期 2 個 commit。
- 不在這次範圍：課程內容、音檔、其他畫面、學習規則、畫面風格。

## 0. 問題（擁有者實機試用的回饋）

課文畫面把課程檔的 `dialogue`（一段對話）和 `sentences`（各自獨立的練習句）接成一張清單，沒有任何區隔。孩子看到的是：

> A 你好嗎？／B 我很好，謝謝。你呢？／…／B 不是，他六歲。／你好嗎？／我很好，你呢？／那是誰？／那是我的哥哥。／她是你妹妹吧？／我們都是一家人。

結果是：

1. 同一句話出現兩次（「你好嗎？」在對話裡一次、句子裡又一次）。
2. 後半段的練習句被當成對話的延續來讀，讀起來前後不通。

來源：`frontend/src/data/book1.ts` 的 `lessonLevel()` 用 `[...lesson.dialogue, ...lesson.sentences]` 當 `lessonText`；`frontend/src/features/childPortal/ClassroomModeScreens.tsx` 的課文段落（`screen === "text"`）把它畫成單一個 `<ol>`。

句子本身的用語由 Claude 另外修改（第 1、9 課已改），**不是這次的工作**。

## 1. 先讀

1. `docs/project-handoff.md`、`docs/learning-core-spec.md` 第 4 節（課文段落）
2. `frontend/src/data/book1.ts`、`frontend/src/data/book1.test.ts`
3. `frontend/src/features/childPortal/ClassroomModeScreens.tsx`（課文段落）、`useLessonSession.ts`（`text.heardLines`、`lineCount`）
4. `frontend/src/features/childPortal/uiText/`、`frontend/src/styles/31-learning-shared.css` 的 `.tx-lesson-*`
5. `frontend/e2e/book1-foundation.spec.ts`、`lesson-three-script-variants.spec.ts`

## 2. 規則（違反任何一條，整包退回）

1. 只在 `codex/lesson-text-sections` 工作。不推、不合併到 `main` 或 `rebuild/2026-10`。
2. **不改**：`shared/curriculum/**`、`shared/voice/**`、`frontend/public/audio/**`、`tools/audio/**`、`frontend/src/lib/learning/**`。
3. 不做新的視覺設計。小標題沿用畫面上既有的文字樣式；CSS 最多新增 2 條規則，並在報告逐條列出。
4. 新增的畫面文字走既有 i18n（`uiText/`）：繁中、簡中、英文要完整，日、韓、西用英文。這次順便把課文畫面裡寫死的三段中文（「📖 讀課文」「點一句就能聽…」「全部聽一次」）與 `aria-label="課文"` 一起搬進 i18n，文字內容不變。
5. 前進的條件不變：畫面上**每一句**都播放到結束、並按下「我讀完了」，才能進入生字。只是「每一句」現在指去掉重複後的句子。
6. 每個 commit 都要能單獨建置並通過測試；commit 前跑第 4 節的全部檢查，**包含只改文件的 commit**（上次漏了 `--sync-inventory`）。
7. 報告只寫你實際驗證過的事；沒有驗證的列在「沒有驗證到的部分」。
8. 不確定的地方寫在「未決事項」，不要擴大範圍。

## 3. 工作包

### W1 資料：練習句不重複對話

在 `frontend/src/data/book1.ts`：

- 新增一個純函式（可匯出供測試），輸入一課的 `dialogue` 與 `sentences`，回傳要顯示的練習句：**去掉標點與空白後，內容完整出現在任何一句對話裡的練習句要剔除**（等於某一句對話，或是某一句對話的一部分）。
  - 例：第 3 課對話有「你好！你幾歲？」，練習句「你幾歲？」要剔除；對話有「我七歲。」，練習句「我七歲。」要剔除。
  - 例：第 8 課對話「謝謝您！再見！」與練習句「謝謝您，再見！」去掉標點後相同，要剔除。
  - 例：第 9 課練習句「那是你姐姐吧？」沒有出現在對話裡，保留。
  - 比對用繁體的 `text`。
- `lessonText` 改為「對話 + 剔除後的練習句」。每一行仍然要分得出是對話還是練習句（目前靠有沒有 `speaker`，可以沿用）。
- `lessonStory` 跟著 `lessonText`。
- 生字的例句（`firstContaining(lines, …)`）與生詞的 `exampleSentence` **維持用完整的對話＋全部練習句來找**，不要因為剔除而找不到例句。
- 某一課的練習句全部被剔除時，該課只顯示對話，不能出錯。

**測試**（`book1.test.ts`）：
- 上面三個例子各一個斷言。
- 對 `BOOK1_LEVELS` 的每一課：`lessonText` 裡沒有任何一句練習句在去標點後包含於某一句對話；對話的句數與課程檔相同、順序不變。
- 每一課每個生字、生詞原本找得到例句的，現在仍然找得到（前後結果相同）。

### W2 畫面：分成兩段

在 `ClassroomModeScreens.tsx` 的課文段落：

- 對話一段、練習句一段，各有一個小標題：
  - 繁中「對話」／「句子練習」；簡中「对话」／「句子练习」；英文 "Dialogue"／"Practice sentences"。
- 練習句那一段為空時，不顯示它的標題。
- 兩段都要是語意正確的清單（不要把標題塞進 `<ol>` 當 `<li>`）；標題用標題元素，讓螢幕閱讀器讀得出分段。
- 「全部聽一次」仍然從第一句播到最後一句（先對話、後練習句），中間不停。
- 每一句的「已聽」狀態（`data-heard`）、`.tx-lesson-line-button` 這個 class、點一句播一句的行為都不變（既有 e2e 依賴它們）。
- 進行到一半離開再回來：已聽的句子仍然對得上。若這次改動讓舊的進度（`tongxuan_lesson_session` 裡的 `heardLines` 是索引）對不上新的句數，處理方式是把超出範圍的索引丟掉，不要讓畫面卡住。請在報告說明你怎麼處理。

**測試**：
- 元件或 e2e 測試：第 9 課的課文畫面有兩個小標題；「你好嗎？」只出現一次。
- 既有 e2e 三個檔案在 desktop 與 ipad 兩個專案都通過，不改它們的斷言（確實因句數改變而必須調整時，在報告逐一說明）。
- 一個沒有練習句的情況（可用測試資料）不顯示「句子練習」標題。

## 4. 每個 commit 前的檢查

```bash
cd frontend && npm run test && npm run build && npm run test:e2e
python scripts/curriculum_check.py
python scripts/tbcl_coverage.py --check-order
python scripts/open_curriculum_rights_gate.py --sync-inventory
python scripts/open_curriculum_rights_gate.py --check
cd backend && python -m pytest -q tests/test_open_curriculum_rights_gate.py tests/test_commercialization.py
```

`npm run build` 會改掉 `frontend/public/hanzi/LICENSE` 的換行，commit 前還原它（`git checkout -- frontend/public/hanzi/LICENSE`）。

## 5. 成果報告格式

1. 每個 commit 的雜湊與一句話說明
2. 第 4 節每項檢查的實際結果（在哪一個 commit 上跑的）
3. 新增、修改的 CSS 規則（逐條）
4. 每一課剔除了哪些練習句（列表），以及剔除後每課剩幾句
5. 舊進度的處理方式
6. 沒有驗證到的部分
7. 未決事項

## 6. Claude 驗收方式

在乾淨的工作樹重跑第 4 節；逐課核對剔除清單；在瀏覽器走第 1、3、9 課的課文畫面（含中途重新整理）；確認第 2 節的「不改」範圍沒有被動到。通過後合併到 `rebuild/2026-10`。
