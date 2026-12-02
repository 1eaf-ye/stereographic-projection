# 給學生與 AI 的架構導讀

先讀 conventions.md，再讀 geometry.ts。所有點只保存一個三維單位向量，2D 座標是投影結果，不另存為另一份答案。球面北極 Z、畫面上方與 Wulff 網 Y 軸端是三種不同概念。

| 模組 | 責任 |
|---|---|
| src/math/geometry.ts | 向量、投影／反投影、角距、大圓、小圓、交點、半球分段；無 DOM、Three.js |
| src/math/wulff.ts | 每 2° 生成 Wulff 網的球面曲線 |
| src/state/store.ts | 題目方向、描圖層、底網、鏡頭、模式分開管理；手勢歷史與快照 |
| src/state/selectors.ts | 從同一狀態產生跨視圖物件及曲線；決定模式可見資訊 |
| src/views/projection.ts | 有半球標記的 SVG 投影路徑 |
| src/views/desk.ts | SVG 網格與描圖層、2D 拖點及手動標解 |
| src/views/sphere.ts | Three.js 球面、射線、角弧、平面與圓錐；ray/sphere 拖點與鏡頭分離 |
| src/curriculum/tasks.ts | 四單元的教學文字與分層提示 |
| src/curriculum/feedback.ts | 檢查幾何條件及人工／數值容差，不綁定唯一操作順序 |
| src/ui.ts / main.ts | 控制項模板、事件轉譯、讀值、回饋、回放，不另建數學真值 |
| tests/ | 獨立數值基準、退化測試、狀態測試、可共用瀏覽器流程 |

## 一次拖曳如何傳遞

2D pointer → 反投影 → movePole → 套用 φ／ρ 鎖定 → 寫入向量 → 更新數字控制項、SVG 與 Three.js。3D 用相機 ray 與單位球求交，再走相同 movePole。鏡頭與底網的事件不呼叫 movePole。

`Store.begin()` 保存手勢前狀態，連續 `mutate()` 更新，最後 `commit()` 記錄一次。歷史保存幾何及操作狀態，沒有保存 Three.js 物件。回放以快照繪圖，不改正在作答的資料。

## 公式的幾何意義

投影不是壓扁球：在上半球，從 S=(0,0,-1) 指向 v，射線與 Z=0 相交；消去參數即可得到 (X,Y)/(1+Z)。反過來把平面座標放回射線並和單位球相交，就得到反投影公式。下半球使用另一投影中心，始終保留半球標記。

大圓的 n·v=0 意味方向落在過球心的平面。小圓的 a·v=cosα 意味與 a 的角度固定。解兩個點積條件時，先找兩平面的交線，再與球相交，因此自然有 0、1、2 解；相依平面另分類。

## 如何請 AI 協助

可以給 AI 這段需求：

> 請先閱讀 AGENTS.md、SPEC.md、docs/conventions.md 與 docs/testing.md，再解釋 src/math/geometry.ts 如何與狀態及兩個視圖連動。修改前提出不改變座標慣例的方法，修改後執行獨立數值測試與共用瀏覽器流程。不要把教材近似讀值直接當成精確答案。

新增晶系時必須建立直接晶格與倒晶格的換算；一般 `(hkl)` 的法線是倒晶格組合，不能直接用 `[hkl]`。先新增不依賴視圖的測試，再增加題目。

## 有意保留的第一版限制

- 曲線採 1° 球面參數取樣，底網採 2° 取樣；赤道交點由相鄰方向插值、正規化並分段。單元測試真值不依賴 SVG 線段近似。
- 底網使用連續旋轉、候選網線及描線按鈕；不是自由手繪辨識或虛擬圓規。
- 3D 拖點使用射線前側球交點；背面點應先旋轉鏡頭到前側，再切回移動極點。
- 歷史僅存在當前頁面記憶體；重新整理即清除。沒有學生身份或成績上傳。
- 本版不加入完整晶系題庫、晶體外形展示或 AI API。

## 1.1 新增模組

math/interaction.ts：角度量化、逆轉紙、投影刻度與遲滯；math/observation.ts：Arcball及鏡頭約束；state/drawing.ts：候選、確認及量測平面；views/paper-controller.ts：中鍵與觸控替代手勢；ui-drawing.ts：流程控制。Store新增paper/drawing/results及分工作區快取。參閱 clarified-workflow.md 了解最終分層，勿沿用早期同步轉網描述。

## 1.2 關聯與教學

state/relations.ts集中baseId解析、刪除依賴、選定Zone、共晶帶判別與教學驗證。ui-lessons.ts只渲染學生作答控制。lesson.phi/rho/answer/annotations與Pole向量分開，半球及角距仍由geometry.ts計算。state/drawing.ts的rotatePaperState是右鍵、數值與歸零的單一入口；math/interaction.ts的guidance是所有動畫方向的單一來源。

新增固定角物件時保存baseId，不把axis快照當成永久方向。移動點後所有視圖透過constructionAxis解析。deletePole在同一歷史交易刪除相依圓與註記。閱讀新版邏輯請先看interaction-1.2.md，舊1.0/1.1操作描述只供歷史追溯。
