# MingHub — 個人中控台（Personal Command Center）

以 **100% 原版 TreeCal 行事曆**為主入口，單一 Google 登入整合 **100% 原版 VitalPulse 健康監測（Garmin 自動同步五大分頁）**、**Bento 總覽**與**指令／Skill 快查表**的個人數位指揮中心（React 18 + Vite + TypeScript + Tailwind CSS + Recharts + PWA + Firebase）。

## 核心四大分頁
1. **📅 行事曆（100% 原版 TreeCal）**：滿版月／週／日視圖、拖曳改期、`Ctrl+拖曳` 複製、TimeTree 12 小時選擇器、RRULE 重複行程、活動留言板、動態牆、Keep 備忘、全域搜尋、12 碼邀請碼、`.ics` 匯入匯出、台灣人事總處補班日即時同步、4 款主題、FCM 推播與單頁橫向 A4 列印；頂部附可點擊生理遙測膠囊。
2. **🏠 Bento 總覽**：一頁整合今日行程、最新睡眠／心率／血氧／體重指標、進行中專案與常用指令捷徑。
3. **💓 健康監測（100% 原版 VitalPulse）**：完整五大深度分析分頁（總覽看板、睡眠實驗室、高壓過勞監控、減脂代謝追蹤、每週摘要與設定）與 50KB 統計引擎，對接 Garmin 每日 3 次自動同步（`08:13 / 14:17 / 22:37`）。
4. **⚡ 指令快查表**：9 大 Antigravity 斜線指令白話速查與一鍵複製、Skills 速查（含 `npm run sync-skills` 一鍵匯入）與雲端同步的常用指令盒。

## 本機開發與部署
```bash
npm install
npm run sync-skills   # 掃描本機 Antigravity Skills 匯出至 public/local-skills-export.json
npm run dev           # 啟動本機開發伺服器（無 .env.local 時自動啟用 Demo 模式）
npm run build         # TypeScript 檢查與 PWA 正式建置
```

> 安全提醒：`.env.local`、`.firebaserc` 與 `public/firebase-messaging-sw.js` 均含專案金鑰，請勿提交至公開或備份儲存庫；參考 `.env.example` 建立本機設定即可。
