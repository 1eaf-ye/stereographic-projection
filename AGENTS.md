# 工作規則

- 本專案為繁體中文、純前端礦物學赤平投影教具；現行1.3範圍以 SPEC.md 與 docs/interaction-1.3.md 為準。
- 先讀 docs/conventions.md。所有方向以同一個三維單位向量表示；顯示、網格、鏡頭不可改變方向。
- 數學核心不得依賴 DOM 或 Three.js。退化條件必須明確回傳分類。
- 不得以平面距離代替角距，不得以平面圓心代替固定夾角條件。
- 修訂後執行 npm test、npm run build；互動修改需在實際瀏覽器執行 tests/browser-flows.mjs。一般環境用 npm run test:e2e；Codex 電腦操作環境使用 CUA Playwright API 執行相同流程。分別記錄執行器、觸控及實機驗收範圍。
- 不得刪除失敗測試或放寬標準來掩蓋錯誤。
- PDF 與掃描圖僅供本機核對，不納入版本庫、發布包或網站。
- 未取得明確帳號、儲存庫與授權，不上傳或公開發布。
- 持續更新 PLAN.md、STATUS.md、docs/source-audit.md；不要擴張到完整晶系題庫。

- 描圖紙只綁右鍵旋轉；底網固定。所有捕捉不超過±1°，角度range步距0.5°。
- 固定角軌跡必須解析baseId；判讀答案與原始方向分開，提交前不可洩漏完整答案。
