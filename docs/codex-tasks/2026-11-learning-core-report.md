# 學習核心交付報告

- 分支：`codex/learning-core`
- 基底：本機 `rebuild/2026-10` 最新提交 `50dc4a2846f1857d3bb27eb0ba950c4263c5149a`；建立時 `origin/rebuild/2026-10` 落後兩個提交。未從 `codex/m1-foundation` 或其提交建立。
- 範圍：W1–W5，各工作包各一個 Conventional Commit；成果報告另以文件提交。
- 規則核對：沒有修改 `shared/curriculum/**`、`shared/voice/**`、`frontend/public/audio/**`、`tools/audio/**`，也沒有新增第三方資料傳送。

## W1｜讓現有的課可信

- Commit：`c3d93f4c`（`feat(learning): make book one questions reliable`）
- 檔案：`frontend/e2e/book1-foundation.spec.ts`、`frontend/src/data/book1.test.ts`、`frontend/src/data/book1.ts`、`frontend/src/features/childPortal/CharacterInfoPanel.tsx`、`frontend/src/features/childPortal/ClassroomModeScreens.tsx`、`frontend/src/features/childPortal/modals/LearnerAchievementsModal.tsx`、`frontend/src/features/childPortal/modals/LearnerLoginModal.tsx`、`frontend/src/features/childPortal/modals/ParentLockModal.tsx`、`frontend/src/features/childPortal/modals/StageQuizExamModal.tsx`、`frontend/src/features/childPortal/uiText.ts`、`frontend/src/features/childPortal/useChildPortalController.tsx`、`frontend/src/lib/learning/shuffle.test.ts`、`frontend/src/lib/learning/shuffle.ts`、`frontend/src/lib/learning/vocabulary.test.ts`、`frontend/src/lib/learning/vocabulary.ts`、`frontend/src/pages/ChildPortalPage.tsx`、`shared/content-sources/public-repo-audit.json`。
- 驗收：
  - 通過：選項經亂序後仍保留正確答案；固定亂數可重現；64 題測試不再固定把正解放在同一位置（`book1.test.ts`、`shuffle.test.ts`）。
  - 通過：生字詞彙只收錄含目標字的詞；「我」不會錯列「你好／不好」（`vocabulary.test.ts`）。
  - 通過：注音／拼音顯示依學習者設定；新手引導進入課文；完成訊息改為事實描述。
  - 通過：重做已完成課程不重複加金幣、星星、分鐘或推進約定；統計讀 `book1Progress` 並對齊。
  - 通過：移除未使用的 `handleToggleRecordLine` 與語音辨識呼叫；`rg -n "SpeechRecognition" frontend/src` 無結果。
  - 通過：該提交前已跑第 3 節全套檢查，結果記錄於 W3–W5 檢查摘要；W1 的進度與獎勵行為另有單元／e2e 覆蓋。

## W2｜作答紀錄與同步 v3

- Commit：`d0bfd90c`（`feat(learning): record attempts and synchronize v3`）
- 檔案：`frontend/src/lib/googleDriveSync.test.ts`、`frontend/src/lib/googleDriveSync.ts`、`frontend/src/lib/learning/lessonLog.test.ts`、`frontend/src/lib/learning/lessonLog.ts`、`frontend/src/lib/learning/skillRecords.test.ts`、`frontend/src/lib/learning/skillRecords.ts`、`frontend/src/lib/storage/index.ts`、`frontend/src/lib/storage/storage.test.ts`、`frontend/src/lib/sync/merge.test.ts`、`frontend/src/lib/sync/merge.ts`、`shared/content-sources/public-repo-audit.json`。
- 驗收：
  - 通過：能力紀錄只保留最新 10 次；壞紀錄逐筆修復，不會丟掉其他學習者／項目（`skillRecords.test.ts`）。
  - 通過：課程段落秒數紀錄及最近 120 筆限制（`lessonLog.test.ts`）。
  - 通過：schema v1→v2 先備份；舊寫字進度保留並種入寫字紀錄；重跑遷移不重複種入（`storage.test.ts`）。金幣、星星及舊 `tongxuan_writing_progress_v2` 均保留。
  - 通過：同步檔輸出 `version: 3` 並含 `skillRecords`、`lessonLog`；讀取 v1/v2 舊檔、同項雙端合併去重、合併冪等（`merge.test.ts`、`googleDriveSync.test.ts`）。
  - 通過：該提交前完成第 3 節檢查；第 3 節所含後端兩個測試檔在 W3–W5 檢查均通過。

## W3｜題目產生器

- Commit：`3081b9a4793830c4821c481be565e6b7a4f7f4fb`（`feat(learning): generate skill-aware questions`）
- 檔案：`frontend/src/data/learningPathData.ts`、`frontend/src/features/childPortal/ClassroomModeScreens.tsx`、`frontend/src/features/childPortal/dayPlan.ts`、`frontend/src/features/childPortal/modals/StageQuizExamModal.tsx`、`frontend/src/features/childPortal/types.ts`、`frontend/src/features/childPortal/uiText.ts`、`frontend/src/lib/learning/questionBank.test.ts`、`frontend/src/lib/learning/questionBank.ts`、`frontend/src/pages/ChildPortalPage.tsx`、`shared/content-sources/public-repo-audit.json`。
- 驗收：
  - 通過：`listen-char`、`char-reading`、`cloze-sentence`、`listen-word` 四種題型的考查項目、能力及正解一致（`questionBank.test.ts`）。無合適填空時回退看字選讀音；略過 `stroke-count`。
  - 通過：干擾選項限於已學內容、同題不重複，優先同課；固定亂數結果可重現；第一課只有 6 字仍能出題。
  - 通過：第 1、2 階段共 8 課均可產生小檢查，沒有例外或空選項（單元測試）。
  - 通過：該提交前完成第 3 節全部檢查；驗證 TBCL 第 1 級 246 字各一次且按序。

## W4｜一節課的完整流程

- Commit：`d7182daa95244e6c0609dd95cc64afcd2017a101`（`feat(learning): complete the lesson flow and review queue`）
- 檔案：`frontend/e2e/book1-foundation.spec.ts`、`frontend/src/features/childPortal/ClassroomModeScreens.tsx`、`frontend/src/features/childPortal/InteractiveClassroom.tsx`、`frontend/src/features/childPortal/ReviewWritingCanvas.tsx`、`frontend/src/features/childPortal/modals/StageQuizExamModal.tsx`、`frontend/src/features/childPortal/types.ts`、`frontend/src/features/childPortal/uiText.ts`、`frontend/src/features/home/HomeScreen.test.tsx`、`frontend/src/features/home/HomeScreen.tsx`、`frontend/src/features/home/LevelContents.tsx`、`frontend/src/lib/learning/lessonSession.test.ts`、`frontend/src/lib/learning/lessonSession.ts`、`frontend/src/lib/learning/questionBank.ts`、`frontend/src/lib/learning/reviewScheduler.test.ts`、`frontend/src/lib/learning/reviewScheduler.ts`、`frontend/src/lib/storage/index.ts`、`frontend/src/pages/ChildPortalPage.tsx`、`frontend/src/styles/31-learning-shared.css`、`shared/content-sources/public-repo-audit.json`。
- 驗收：
  - 通過：純函式課程狀態機涵蓋段落順序、不能提前前進、同日恢復、隔日重開及寫字失敗上限（`lessonSession.test.ts`）。session 存於 `tongxuan_lesson_session`。
  - 通過：首頁不再提供獨立學習模式入口；課文須逐句播放並確認讀完；生字須聽音、小確認答對，`write: true` 須完成寫字或達失敗上限；階段檢核答錯會重問。流程由桌機與 iPad e2e 覆蓋。
  - 通過：完成後解鎖下一課，不因測驗分數阻擋；完成事實文字不宣稱學會全部；重做不增加獎勵；學習時間使用前景量測值。
  - 通過：段落計時不計背景時間並寫入 lesson log；e2e 驗證重新整理恢復、離線首頁、第 1 課完成、第 2 課複習範圍與金幣／星星不變。
  - 通過：階段題由 W3 產生且結果無星／金幣；`frontend/e2e/book1-foundation.spec.ts` 桌機、iPad 均通過；正式建置的測試掛鉤另於最終 build 後掃描。
  - 通過：該提交前完整跑完第 3 節檢查；前端 132 項單元測試、桌機與 iPad e2e、後端 41 項測試通過。

## W5｜複習排程

- Commit：`a9a4dfe4c74265cd8d8fc2361915955d443d8d7a`（`feat(learning): unify spaced review scheduling`）
- 檔案：`frontend/src/features/childPortal/InteractiveClassroom.tsx`、`frontend/src/features/childPortal/modals/StageQuizExamModal.tsx`、`frontend/src/lib/learning/reviewScheduler.test.ts`、`frontend/src/lib/learning/reviewScheduler.ts`、`shared/content-sources/public-repo-audit.json`。
- 驗收：
  - 通過：間隔為 1、3、7、14、30 天；答錯歸零並排明天；答對遞增；本地日期跨月／跨年測試通過。
  - 通過：needs-help、mastered、new、practicing 四種狀態及到期選題排序均有單元測試；最多 10 題、write 最多 2 題，且只選較早課程項目。
  - 通過：14 日模擬每日題數不逾 10，第 1 課字詞在 14 日內各至少複習 3 次；e2e 驗證第 2 課先複習且只含第 1 課內容。
  - 通過：小確認、課末檢查、複習與階段檢核共用排程紀錄入口；複習錯題會排回最後再問，紀錄只採第一次作答。
  - 通過：W5 提交前第 3 節全套檢查通過；前端 134 項單元測試、桌機與 iPad e2e、後端 41 項測試均通過。

## 資料格式範例

以下日期及 learner id 為示例。同步 JSON 省略學習者其餘個人欄位以便閱讀；實際 payload 仍包含完整 learner 和偏好／獎勵欄位。

### `tongxuan_skill_records`

```json
{
  "child-1::你::recognize": {
    "learnerId": "child-1",
    "item": "你",
    "ability": "recognize",
    "attempts": [
      { "correct": false, "at": "2026-11-10T09:00:00.000Z" },
      { "correct": true, "at": "2026-11-11T09:00:00.000Z" }
    ],
    "totalAttempts": 2,
    "totalCorrect": 1,
    "intervalIndex": 1,
    "dueDay": "2026-11-14",
    "firstLearnedDay": "2026-11-10",
    "updatedAt": "2026-11-11T09:00:00.000Z"
  }
}
```

### `tongxuan_lesson_log`

```json
[
  {
    "learnerId": "child-1",
    "levelNumber": 2,
    "day": "2026-11-11",
    "segments": { "review": 75, "text": 182, "chars": 540, "check": 96 },
    "completed": true
  }
]
```

### `tongxuan_lesson_session`

```json
{
  "learnerId": "child-1",
  "levelNumber": 2,
  "day": "2026-11-11",
  "segment": "chars",
  "charIndex": 2,
  "heardLines": [0, 1],
  "textAcknowledged": true,
  "heardCharacter": true,
  "characterCheckCorrect": true,
  "writeFailures": 0,
  "checkIndex": 0,
  "checkAnswers": {},
  "elapsedSeconds": 537,
  "segmentSeconds": { "review": 75, "text": 182 },
  "retryQuestionIds": [],
  "completed": false,
  "reviewIndex": 0,
  "reviewQueueKeys": [],
  "reviewAnswers": {},
  "reviewFirstAnswers": {}
}
```

### 同步檔 `version: 3`

```json
{
  "version": 3,
  "schemaVersion": 2,
  "updatedAt": "2026-11-11T09:00:00.000Z",
  "learners": [{ "id": "child-1", "name": "小安", "updatedAt": "2026-11-11T09:00:00.000Z", "levelsProgress": [], "book1Progress": [] }],
  "deletedLearnerIds": {},
  "activeLearnerId": "child-1",
  "writingProgress": {},
  "skillRecords": {
    "child-1::你::recognize": {
      "learnerId": "child-1", "item": "你", "ability": "recognize",
      "attempts": [{ "correct": true, "at": "2026-11-11T09:00:00.000Z" }],
      "totalAttempts": 1, "totalCorrect": 1, "intervalIndex": 0,
      "dueDay": "2026-11-12", "firstLearnedDay": "2026-11-11",
      "updatedAt": "2026-11-11T09:00:00.000Z"
    }
  },
  "lessonLog": [],
  "rewardsCatalog": null,
  "customRewardsCatalog": null,
  "rewardsUpdatedAt": "2026-11-11T09:00:00.000Z",
  "customRewardsUpdatedAt": "2026-11-11T09:00:00.000Z",
  "displayLang": "zh-Hant",
  "voiceGuide": false,
  "preferencesUpdatedAt": "2026-11-11T09:00:00.000Z"
}
```

### schema v1 → v2 遷移

遷移前的 local storage 摘要（舊寫字進度鍵不刪除）：

```json
{
  "tongxuan_schema_version": "1",
  "tongxuan_learners_list": [{ "id": "child-1", "points": { "coins": 7, "stars": 3 } }],
  "tongxuan_writing_progress_v2": {
    "child-1::你::trad": {
      "guidedSuccesses": 2, "reducedHintSuccesses": 1,
      "independentSuccesses": 1, "independentFailures": 0, "mastered": true
    }
  }
}
```

遷移後會先留下 `tongxuan_backup_1`（值是遷移前所有 `tongxuan*` 鍵的 JSON 快照），版本改為 2，舊 learners／寫字進度原樣保留，並建立以下寫字能力種子紀錄。種子時間由實際遷移日期提供；若該字舊資料為 mastered，初始 attempt 為答對。

```json
{
  "tongxuan_schema_version": "2",
  "tongxuan_skill_records": {
    "child-1::你::write": {
      "learnerId": "child-1", "item": "你", "ability": "write",
      "attempts": [{ "correct": true, "at": "2026-11-11T09:00:00.000Z" }],
      "totalAttempts": 4, "totalCorrect": 4, "intervalIndex": 0,
      "dueDay": "2026-11-12", "firstLearnedDay": "2026-11-11",
      "updatedAt": "2026-11-11T09:00:00.000Z"
    }
  },
  "tongxuan_writing_progress_v2": {
    "child-1::你::trad": {
      "guidedSuccesses": 2, "reducedHintSuccesses": 1,
      "independentSuccesses": 1, "independentFailures": 0, "mastered": true
    }
  }
}
```

## CSS 與錄音文案

新增／修改 CSS 規則：

- `frontend/src/styles/31-learning-shared.css`：`.lesson-text-stage { min-height: 0; overflow-y: auto; align-items: flex-start; }`。用於長課文可在段落內捲動，使固定操作區仍可使用。除此之外沒有新增或修改 CSS 規則。

新增題目語音說明；英文版亦供日、韓、西介面使用。以下每個題型各一句，尚需錄音：

| 題型 | 繁體中文 | 簡體中文 |
|---|---|---|
| 看字選讀音 | 請看著這個字，選出正確的讀音。 | 请看着这个字，选出正确的读音。 |
| 聽音選字 | 請聽發音，再選出聽到的字。 | 请听发音，再选出听到的字。 |
| 句子填空 | 請讀一讀句子，選出空格裡適合的字或詞。 | 请读一读句子，选出空格里合适的字或词。 |
| 聽詞選詞 | 請聽一聽，選出聽到的詞。 | 请听一听，选出听到的词。 |

英文音訊文案： “Look at the character and choose its correct reading.”; “Listen to the sound, then choose the character you heard.”; “Read the sentence and choose what fits in the blank.”; “Listen to the word, then choose the word you heard.” 沒有新錄音資產；缺少錄音時沿用既有瀏覽器語音退回行為。

## 未決事項、假設與限制

- 任務書優先於規格；實作中沒有發現必須用規格推翻任務書的衝突。規格仍定義第一冊為 TBCL 第 1 級 246 字、41 課、10 階段；本分支工作樹當下只有兩階段、8 課可供互動驗收，未在本任務擴寫課程資料，另外以 `tbcl_coverage.py --check-order` 確認 246 字覆蓋與順序。
- 階段檢核同時要求涵蓋階段全部新字且最多 20 題；階段 1 有 24 個字（4 課×6 字），兩項無法同時滿足。依題數上限，按課程順序取前 20 字。這是明示假設，待擁有者／Claude 決定要放寬題數或調整覆蓋規則。
- 第一次學習同一天的額外作答仍維持「明天到期」；避免新字在同日被錯誤排成多日後才複習。到期項目以任務所指的本地日鍵比較，測試由呼叫端傳日期。
- 複習寫字畫布記錄孩子按「完成」提交的一次自我書寫，不呼叫 AdaptiveWriting 筆畫分類器；當前課程新字的寫字環節仍沿用 AdaptiveWriting。這個複習自評只可證明完成提交，不能代表筆順或字形已被判定正確。
- 現有課程檔／錄音數量有限，未錄上述新增題目提示音；無錄音時預期使用瀏覽器語音。真實兒童使用時間與排程門檻仍需試用資料調整。
- 測試摘要：W4 提交前前端 132 項單元測試通過；W5 前端 134 項通過。兩次均完成 production build、桌機及 iPad e2e、課程檢查、TBCL 順序檢查、權利盤點與後端 41 項測試。build 有既存的大型 chunk 警告但成功；單元測試輸出有既存 React `act()`／jsdom canvas 警告，不影響通過結果。最終成果報告提交前會再跑完整第 3 節檢查，並單獨確認正式 `dist/` 沒有 `test-e2e`。
