# TreeCal 共享行事曆（類 TimeTree 響應式網頁版 + PWA）

支援電腦、iPhone 16 Pro 與 iPad 流暢操作（RWD + PWA）的多人共享行事曆，採用 **React + TypeScript + Tailwind CSS + Firebase（Hosting / Auth / Firestore Realtime）**。

## 核心功能
- **電腦／手機／平板響應式設計**：電腦端大月曆／週／日視圖 + 右側活動詳情抽屜 + 可收合左側欄與「近 7 天行程」；手機端兩列清爽工具列 + 上方月曆 + 下方當日行程清單 + 浮動新增按鈕。
- **多人共享日曆與完整管理**：建立／編輯／刪除多個共享日曆、12 碼加密邀請碼連結加入（支援一鍵重設使舊連結失效）、自訂／編輯／刪除顏色分類標籤。
- **活動專屬留言板 & Keep 備忘清單**：每個行程底下內建即時聊天留言區；另提供共享 Keep 待辦清單並可一鍵轉成行程。
- **台灣在地化與人事總處同步**：週一為第一天、農曆與 24 節氣、節日專屬動態浮水印 Icon、支援台灣人事行政總處補班／補假自動與手動同步。
- **高效互動與列印匯出**：電腦端點一下高亮選取、點兩下檢視／編輯、拖曳改期、`Ctrl+拖曳` 複製、全域 `Esc` 逐層關閉；支援 4 款主題＋深色模式、單頁橫向 A4 列印／存 PDF、以及 `.ics` 匯入／匯出。
- **PWA 安裝**：iOS Safari / Android Chrome「加入主畫面」後可像原生 App 全螢幕操作。

---

## 本機開發啟動

```bash
npm install
npm run dev
```

> 未設定 `.env.local` 時，系統會自動啟用 **本機試用模式（Demo Mode）**，立即體驗完整功能。

---

## 部署至 Firebase（免費 Spark 方案）

1. 到 [Firebase Console](https://console.firebase.google.com/) 建立專案。
2. 啟用 **Authentication**（開啟 Google 登入）。
3. 啟用 **Firestore Database**（建議選 `asia-east1` 台灣機房）。
4. 新增一個 **Web App**，把取得的配置值複製到 `.env.local`（參考 `.env.example`）。
5. 登入 Firebase CLI 後一鍵部署（同時部署 Hosting 與加固後的 `firestore.rules`）：
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   npm run build
   firebase deploy
   ```
