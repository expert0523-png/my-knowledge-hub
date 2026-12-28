# SITE.md — MingHub 個人中控台（Personal Command Center）

## 1. Core Identity
- **Project Name**: MingHub（個人中控台）
- **Stitch Project ID**: `7969448156576937247`
- **Mission**: 以高頻使用的 TreeCal 行事曆為主入口，單一登入整合個人健康監測（VitalPulse Garmin 自動同步）、AI／個人 Skill 看板與雙模式指令產生器，打造跨 Desktop、iPad 與 iPhone 16 Pro 的個人數位指揮中心。
- **Target Audience**:
  - **Owner (`expert0523@gmail.com`)**: 享有完整五大模組（行事曆、Bento 總覽、健康監測、Skill 看板、指令產生器）。
  - **Shared Calendar Members**: 透過既有 `treecal-ming-2026` 共享日曆加入之家人／夥伴，僅可見並協作共享行事曆，個人私密模組在 UI 與 `firestore.rules` 雙層隔離。
- **Voice**: 精準、克制、高效率、清晰易讀（繁體中文 zh-TW 在地化）。

## 2. Visual Language
- **Vibe (Adjectives)**: Crisp Modern Emerald（清爽現代翡翠綠）、Precision Cockpit（精準儀表感）、Calm Dual-Mode（白天高清晰行事曆 × 夜晚護眼高對比深色模式）。

## 3. Architecture & File Structure
- **Project Directory**: `/home/ming/.gemini/antigravity-cli/scratch/ming-hub`（獨立新建專案，驗證完成前不動現有 `web-calendar` 與 `vitalpulse`）
- **Tech Stack**: React 18 + Vite + TypeScript + Tailwind CSS + Recharts + Lucide Icons + `vite-plugin-pwa` + Firebase (`treecal-ming-2026` Auth + Firestore + Hosting)
- **Data Convergence & Isolation (`treecal-ming-2026`)**:
  - Shared Collections (existing TreeCal schema): `calendars/{id}`, `events`, `labels`, `memos`, `activities`, `comments`, `invites/{code}`, `users/{uid}/fcmTokens`
  - Owner-Only Collections (`email == 'expert0523@gmail.com'`): `garmin_daily/{YYYY-MM-DD}`, `user_checkins/{YYYY-MM-DD}`, `user_settings/profile`, `skills/{id}`, `personal_skills/{id}`, `prompt_templates/{id}`, `prompt_history/{id}`
  - Demo Mode Fallback: 無 `.env.local` 時自動啟用完整 `localStorage` 擬真資料（行事曆、60 天 Garmin 健康數據、AI/個人 Skills、常用指令模板）
- **Navigation Strategy**:
  - Desktop (`>= 768px`): 可收合左側導覽欄（5 大模組切換 ＋ 日曆清單／快捷狀態）＋ 單列精簡工具列（`xl:` 顯示 2 字繁中標籤）
  - Mobile (`< 768px`, iPhone 16 Pro): 兩列式頂部工具列（避免擁擠）＋ 底部固定導覽列（`safe-bottom` 與 `100dvh`）

## 4. Live Sitemap
- `[x]` `/` — **行事曆（100% 原版 TreeCal 主入口）**：滿版月／週／日視圖、拖曳改期、`Ctrl+拖曳` 複製、TimeTree 12 小時浮動選擇器、RRULE 重複行程、活動留言板、動態牆、Keep 備忘、全域搜尋、12 碼邀請碼、`.ics` 匯入匯出、台灣補班日即時同步、4 款主題、FCM 推播、單頁橫向 A4 列印；頂部附可點擊生理遙測膠囊
- `[x]` `/overview` — **Bento 總覽首頁**：非對稱 Bento Grid，整合今日行程、最新睡眠／心率／血氧／體重指標卡、進行中個人專案與常用指令捷徑
- `[x]` `/health` — **健康監測（100% 原版 VitalPulse 五大分頁）**：總覽看板、睡眠實驗室、高壓過勞監控、減脂代謝追蹤、每週摘要與設定，對接 Garmin 每日 3 次自動同步
- `[x]` `/prompts` — **指令與 Skill 快查表**：9 大 Antigravity 斜線指令白話速查卡（一鍵複製指令與範例）、Skills 速查（含展開全部與本機 `sync-skills` 一鍵同步）與雲端同步的常用指令盒

## 5. The Roadmap (Backlog)
- **High Priority**:
  - 專案骨架、統一設計系統 Token（Light/Dark）、RWD App Shell（Desktop/iPad/iPhone 16 Pro）與 Demo Mode 資料層
  - 行事曆（TreeCal）主入口核心視圖、台灣節氣／補班日、迷你健康膠囊與快捷指令入口
  - Bento 總覽首頁與健康監測（VitalPulse）核心指標卡片與 Recharts 趨勢圖
  - Skill 看板（AI Skills ＋ 個人技能）與雙模式指令產生器（含 Skill 連動勾選與一鍵複製）
- **Medium Priority**:
  - Firebase Auth（單一 Google 登入）與 `treecal-ming-2026` 雙層權限 `firestore.rules`
  - 本機 `~/.gemini/config/skills/` 掃描匯出至 JSON 的同步腳本
  - 指令產生器選配本機 Gemini API Key 即時潤飾、模板收藏與歷史使用次數排序
- **Low Priority**:
  - Firebase Preview Channel 部署與 `/browser` 跨裝置驗證（`1440px` / `820px` / `393px`）
  - VitalPulse GitHub Actions 金鑰切換至 `treecal-ming-2026` 並執行 90 天歷史補抓

## 6. Creative Freedom Guidelines
- 嚴格遵守 `DESIGN.md`：清爽現代翡翠綠（Modern Emerald）單一主強調色，明確可見的結構邊框（禁止過淡隱形格線），無純黑 `#000000`、無 AI 霓虹紫藍漸層、無多餘 Emoji 裝飾。
- 所有多欄格線採用 `minmax(0, 1fr)` 與 `min-w-0 overflow-hidden`，確保 iPad 與 iPhone 16 Pro 零水平溢位。
- 互動細節嚴守分層 `Esc` 關閉、點擊遮罩關閉、彈窗置中浮動卡片（`z-[60]`）與零重複設定項。
