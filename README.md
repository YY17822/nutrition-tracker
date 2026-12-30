# nutrition-tracker

增肌用的飲食與運動紀錄 App。純 HTML / CSS / JavaScript，不需要安裝或打包。

## 在電腦上預覽

不能直接雙擊 `index.html`（瀏覽器會擋下模組檔案），要先開一個本機伺服器：

```
cd 專案資料夾
python3 -m http.server 8000
```

再用瀏覽器開 http://localhost:8000

## 檔案結構

| 位置 | 負責什麼 |
|---|---|
| `index.html` | 頁面骨架 |
| `css/` | `theme.css` 深色與亮色的配色、`style.css` 共用樣式、`workout.css` 運動、運動種類與報告 |
| `icons/`、`manifest.webmanifest` | App 圖示與加入主畫面的設定 |
| `js/main.js` | 啟動、跨日檢查 |
| `js/config.js` | 預設值與常數 |
| `js/state.js` | 目前頁面、選取日期 |
| `js/logic/` | 純計算：日期、營養、運動 |
| `js/data/` | 資料讀寫：`tables.js` 手機上的資料表、`sync.js` 雲端同步、`migrate.js` 轉換舊格式；只有 `storage.js` 會碰 localStorage |
| `js/services/` | `supabase.js` 登入與雲端資料、`gemini.js` 拍照辨識、`image.js` 照片縮圖、`offline.js` 啟用離線快取 |
| `sw.js` | 離線快取，自動找出 App 用到的檔案 |
| `js/ui/` | 各頁畫面，一頁一個檔案；`icons.js` 是圖示 |
| `supabase/schema.sql` | 雲端資料庫的建表語法，貼到 Supabase 的 SQL Editor 執行 |
| `backup/` | 拆檔前的原始版本 |

## 寫法約定

- **頁面**：每頁匯出一個 `loadXxx()`，先載入資料，再回傳「畫出來」的函式。資料改變後呼叫 `refreshPage()`，由 `nav.js` 確保只畫最新的結果。
- **事件**：HTML 寫 `data-action="名稱"`，頁面用 `on({ 名稱() {} })` 登記。同一個按鈕處理完之前不會重複執行。
- **運動欄位**：新增和編輯共用 `ui/workout-form.js`，檢查規則在 `logic/workout.js` 的 `buildWorkoutFields`。
- **資料**：一律先存手機，再由 `sync.js` 在背景上傳。刪除只做標記（`is_deleted`），才能同步到其他裝置。
- **登入**：沒登入只顯示登入畫面。登入過就記在這台裝置，離線也能直接打開。
