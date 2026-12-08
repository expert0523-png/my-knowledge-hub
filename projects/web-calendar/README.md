# TreeCal 共享行事曆（類 TimeTree 響應式網頁版 + PWA）

支援電腦與手機流暢操作（RWD + PWA）的多人共享行事曆，採用 **React + TypeScript + Tailwind CSS + Firebase（Hosting / Auth / Firestore Realtime）**。

## 核心功能
- **電腦／手機雙端響應式設計**：電腦端大月曆／週／日視圖 + 右側活動詳情抽屜；手機端上方緊湊月曆 + 下方當日行程清單 + 浮動新增按鈕。
- **多人共享日曆**：建立多個共享日曆、一鍵複製邀請連結／6 碼邀請碼邀請家人或團隊成員加入。
- **顏色分類標籤**：自訂標籤名稱與顏色，支援側邊欄即時篩選。
- **活動專屬留言板**：每個行程底下內建即時聊天留言區（Firestore `onSnapshot` 即時同步）。
- **重複行程與搜尋**：支援每日／每週／每月／每年（含截止日期）重複規則與關鍵字即時搜尋。
- **PWA 安裝**：手機瀏覽器「加入主畫面」後可像原生 App 全螢幕操作。

---

## 本機開發啟動

```bash
npm install
npm run dev
```

> 未設定 `.env.local` 時，系統會自動啟用 **本機試用模式（Demo Mode）**，立即體驗完整功能。

---

## 部署至 Firebase（方案 B）

1. 到 [Firebase Console](https://console.firebase.google.com/) 建立專案。
2. 啟用 **Authentication**（開啟 Google 與／或 Email/Password 登入）。
3. 啟用 **Firestore Database**（選擇 `asia-east1` 台灣機房）。
4. 新增一個 **Web App**，把取得的配置值複製到 `.env.local`（可參考 `.env.example`）。
5. 安裝並登入 Firebase CLI，初始化專案 ID 後一鍵部署：
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add   # 選擇你剛建好的 Firebase 專案
   npm run build
   firebase deploy      # 同時部署 Hosting 與 firestore.rules
   ```
