# 赤平投影作圖 2.1.2

**線上版：** [https://1eaf-ye.github.io/stereographic-projection/](https://1eaf-ye.github.io/stereographic-projection/)

## GitHub Pages

在已確認發布權限的 GitHub 儲存庫中，將 **Settings → Pages → Source** 設為 **GitHub Actions**，再從 **Actions** 手動執行 **Deploy Pages**。工作流程會驗證測試、重建單檔 HTML，再以該檔案作為網站首頁。公開範圍見 [NOTICE.md](NOTICE.md)。

## 離線使用

雙擊發行資料夾的 `Stereographic-Projection-2.1.2.html`，或以 Chrome、Edge 開啟。整個工具都在這一個檔案裡，可以複製到隨身碟。3D 需要瀏覽器支援 WebGL。手機或平板可在圖上點按預覽，使用圖下方的確認按鈕與描圖紙旋轉滑桿。

繁體中文、純前端。固定 Wulff 底網上覆蓋可旋轉的描圖紙，並以同一組三維方向繪製 3D 球面。

## 開發啟動

需要 Node.js 22.12 以上。在專案目錄執行：

```powershell
npm ci
npm run dev
```

以瀏覽器開啟終端機顯示的本機網址。

標題旁的語言選單可切換繁體中文／English，開啟頁面時預設繁體中文。切換時保留圖形與選取。

## 作圖

- **標點**　在紙上圓周選 φ，按住滑鼠右鍵拖曳，將紅標對準固定的 φ 0°。進入 ±1° 時吸附，再沿藍色非等距尺選 ρ。需要原始座標的小數精度時，展開「精確座標」。
- **大圓**　從紙上或物件列表依序選兩點。共同大圓依序命名 Zone M、Zone N，也可展開手動候選大圓並保存。
- **小圓**　選擇基準點，右鍵轉紙將紅標對準正上方，再沿刻度選固定夾角 α。也可直接輸入 α。
- **連線及量角**　連線選兩點畫球面短弧。量角先選大圓，再選同圓的兩點以標示夾角。「選取」可更名。連線工具預設隱藏，可在左下「設定」開啟。
- **Face**　選點後，右鍵轉紙將其方位對準固定 φ 0° 或 180°。藍色的 90° 大圓是候選 Face，按「標出晶帶面」保存為 Face 加點名，例如 Face A。
- **晶帶軸及 Antipole**　選大圓後右鍵轉紙對齊固定網，沿 90° 引線標出晶帶軸。Zone M 的晶帶軸命名為 Zone Axis M。Antipole 選點即加入對極，描圖紙以空心點標記，3D 保留實際球面位置。
- **3D**　切換視圖或並排比較，拖曳球面改變觀察角度。「投影線」顯示所選方向的球面點、投影中心與平面交點。

按「描圖紙歸位」將紙角設回 0°。新畫記依建立順序循環配色，兩個視圖與物件列表共用顏色。紙上物件可逐一刪除，也可復原或重做。重新整理頁面會清空圖紙。觸控裝置可預覽並確認刻度，非零方位可用精確座標輸入。轉紙使用滑鼠右鍵。

自編晶帶案例的作圖步驟與檢查見 [操作規格](docs/drawing-workspace.md)。

## 驗證

```powershell
npm test
npm run build
npm run test:e2e
```

以 `npm run release` 重建原始碼 ZIP、網站 ZIP、單檔離線版與 SHA-256 校驗清單。

如需用已安裝的 Chrome 或 Chromium，請將 BROWSER_EXECUTABLE 設為該執行檔的絕對路徑。
