# 1.0.0 發布候選說明

2026-11-11。本機第一版完成後凍結範圍，不再擴張功能。

## 本版內容

- φ／ρ 滑桿、精確輸入、鍵盤微調、2D／3D 拖點、單變量鎖定與每 10° 標記。
- 可倒退暫停的投影射線示範，球體不變形。
- 同一狀態驅動 2D、3D、並排；鏡頭／底網／題目方向／描圖層分離。
- 手動標點、旋轉 Wulff 網、候選大圓描線、量角及幾何回饋。
- 固定角圓錐、小圓、雙條件交點分類，完整球面與顯示半球分開。
- 探索、練習、無提示，分層提示與明確自動示範。
- 兩種可操作錯誤實驗、輔助線管理、撤銷重做、唯讀回放。
- 依賴鎖定、測試、原始碼／網站 ZIP、相對資產與 GitHub Pages 手動工作流程。

## 重現指定版本

`package.json` 的版本為 1.0.0，直接依賴固定版本，轉接依賴由 package-lock.json 固定。交付 ZIP 以 SHA256SUMS.txt 驗證；manifest.json 同時列出逐檔內容雜湊。ZIP 使用固定時間及排序，同樣輸入會得到同樣 ZIP。

解壓 source.zip，執行 `npm ci`、`npm test`、`npm run build`。執行 `npm run release` 重新打包。Windows 例：

```powershell
Get-FileHash .\crystal-stereographic-lab-1.0.0-source.zip -Algorithm SHA256
```

將結果與 SHA256SUMS.txt 比對。未建立 Git remote 或 tag；取得發布授權後才建立 `v1.0.0`。來源 ZIP 與 Git tag 都應指向同一個完整版本，勿只交付最新分支的浮動內容。

## 發布前仍需外部資訊

- 明確 GitHub 帳號、儲存庫及上傳／公開發布授權。
- A/B 教材題目公開再利用確認；原 PDF、掃描圖始終不納入。
- 設定 GitHub Pages 為 GitHub Actions，手動觸發 Deploy Pages。

這些條件尚未提供，因此本次交付可建置的發布候選包與工作流程，沒有已發布網址或遠端執行成功紀錄。

## 驗證邊界

詳見 testing.md。已完成獨立數學及狀態單元測試、實際內建 Chromium 的共用端到端流程、桌面原生拖曳及窄螢幕操作。未宣稱實機 iPhone Safari、Android 或完整跨瀏覽器驗收。標準 Playwright 執行器與其 CDP touch 案例另備於 CI，尚未在本環境執行。

## 後續，不列入本版

完整晶帶綜合題、等軸／正方晶系題庫、倒晶格及軸比教學；實機 Safari 與 Android 驗證；必要時加入可匯出作圖紀錄。這些不應藉機修改現有座標慣例或放寬測試。
