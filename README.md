# 📚 個人知識庫與資料整理中心 (Knowledge Hub)

歡迎！這裡用來系統化整理我的技術研究筆記、AI 工作流手冊、企業網路／機房維運 SOP，以及自建的實用網頁工具專案。

> 目前收錄：**8 篇主題筆記**（`topics/`）｜**5 個自建專案**（`projects/` 與獨立 Repo）

---

## 🤖 AI 工具與前沿架構

| 文件名稱 | 日期 | 重點摘要 |
| :--- | :---: | :--- |
| [✨ Antigravity 完整使用教學與靈感手冊](topics/antigravity-usage-guide.md) | 2026-12-08 | 四層使用心法、Slash Commands 決策流程、Rules/Skills/MCP/Hooks 客製化系統與 20 個實戰點子 |
| [🐧 Xubuntu 安裝與遷移 Antigravity CLI 完整筆記](topics/xubuntu-agy-installation-guide.md) | 2026-11-24 | 將 Snap 版 `agy` 遷移至官方獨立版、Remote Control vs Remote Agents 比較與排錯指南 |
| [🚀 Google Gemini 4 與 Decision 1 全解析報告](topics/google-gemini-4-and-decision-1-deep-dive.md) | 2026-11-13 | Gemini 4 化學元素命名、Hydrogen/Argon/Carbon 規格與非生成式 Decision 1 實戰架構 |

---

## 🛡️ 企業網路、資安與機房維運

| 文件名稱 | 日期 | 重點摘要 |
| :--- | :---: | :--- |
| [🛡️ Fortinet 鐵三角觀念轉換與實戰查修全集](topics/fortinet-security-fabric-guide.md) | 2026-11-24 | CCNA 無痛銜接 FortiGate/FortiSwitch/FortiAP、FG-201F HA + 448E MCLAG 與 SSL VPN 排錯手冊 |
| [🔗 FortiSwitch MCLAG 完整實戰手冊](topics/fortiswitch-mclag-architecture-setup-troubleshooting.md) | 2026-11-24 | MCLAG/ICL/ICCP 核心原理、Two-Tier 從無到有建置 SOP、雙網卡伺服器接入與 5 大踩坑排解 |
| [🪟 Windows 11 KB5132061 與資安維運筆記](topics/windows-11-2026-11-kb5132061-ops-notes.md) | 2026-11-12 | 2026 年 11 月更新、SMBv1/NTLM 斷線急救、已知 5 大災情、跳過更新技巧與同月資安清單 |
| [📋 HPE SimpliVity 叢集關開機 SOP](topics/hpe-simplivity-4node-shutdown-startup-sop.md) | 2026-11-10 | 4 節點 + 外部獨立 Arbiter/DC 環境之停復電安全關機與依序開機標準程序 |

---

## 🏠 家用伺服器與個人環境

| 文件名稱 | 日期 | 重點摘要 |
| :--- | :---: | :--- |
| [🚀 umbrelOS 完整指南：ASUS UX32L 實戰版](topics/umbrelos-asus-ux32l-guide.md) | 2026-11-08 | 舊筆電活化為個人雲端家庭伺服器之安裝、BIOS、必備設定與 App 推薦 |

---

## 🛠️ 自建工具與專案 (`projects/`)

| 專案名稱 | 技術棧 | 說明 |
| :--- | :--- | :--- |
| [📰 OfficePaper A30 辦公室類電子紙布告欄 (Android)](projects/a30-officepaper/) | Kotlin · Jetpack Compose · Android ICU Lunar · Yahoo Finance · Firestore | 專為 Samsung A30 直立式辦公桌支架打造的類電子紙資訊看板（支援與 `NETPULSE A30` 雙向一鍵切換）：內建 **AMOLED 暗黑墨水／Kindle 暖白電子紙日夜切換**、**台灣農曆**、**MingHub / TreeCal 行程與 Keep 便條同步**、**台股大盤／2330／0050 與 USD/JPY 低調行情板（3 分鐘靜默刷新）**、以及 **上班時段常亮與 AMOLED 防烙印像素微移** |
| [📡 NETPULSE A30 類 Fluke 手持網路檢測儀 (Android)](projects/a30-netpulse/) | Kotlin · Jetpack Compose · Material 3 · Android SDK · ADB | 免 Root 將 Samsung Galaxy A30 改造成 AMOLED 深色電信青黑手持網路檢測儀（可設為預設 Home Launcher）：整合 **一鍵 AutoTest 健檢**、**指定 MAC / AP 尋源雷達（逼近音效＋震動＋流氓 AP 白名單）**、**平面圖 Wi-Fi 熱力圖（相簿/拍照匯入＋IDW 渲染＋PNG/HTML 報告匯出）**、**2.4G/5G 頻道干擾與漫遊紀錄**、**區網/Port 掃描**、**iperf3 內網壓測** 與 **USB-C RJ45 有線檢測** |
| [🧭 MingHub 個人中控台 (PWA)](projects/ming-hub/) | React · TypeScript · Tailwind · Recharts · Firebase | 個人數位指揮中心（單一 Google 登入雙層權限隔離）：整合 **100% 滿血 TreeCal 共享行事曆**、**100% 滿血 VitalPulse 五大分頁健康監測（Garmin 自動同步）**、**Bento 總覽**與 **Antigravity 指令／Skill 快查表**，支援 Desktop／iPad／iPhone 16 Pro RWD 與 Demo 模式 |
| [💓 VitalPulse / Garmin 健康監測與自動同步系統](https://github.com/expert0523-png/garmin_health) | Python · GitHub Actions · React · Recharts · Firebase | 零月費個人健康監控與 Garmin Personal API 每日 3 次離峰自動同步引擎（含 50KB 生理統計分析、過勞紅黃綠燈號、睡眠歸因實驗室、減脂代謝追蹤與每週健康週報，已整合為 MingHub 健康核心） |
| [📅 TreeCal 響應式共享行事曆 (PWA)](projects/web-calendar/) | React · TypeScript · Tailwind · Firebase | 類 TimeTree 網頁版共享日曆：支援電腦／iPhone／iPad RWD、Google 登入即時同步、活動留言板、Keep 備忘清單、台灣人事總處補班／補假自動同步、農曆節氣、拖曳改期／`Ctrl` 複製、4 款主題＋深色模式、單頁橫向 A4 列印與 `.ics` 匯入匯出 |

---

## 📁 目錄結構

```text
my-knowledge-hub/
├── README.md        # 知識庫總索引（依主題分類）
├── topics/          # 各主題深度調研、SOP 與實戰筆記（統一含 YAML frontmatter）
├── projects/        # 自建網頁工具與專案歸檔（不含機密環境變數）
├── reports/         # （預留）資料分析與視覺化報告
└── resources/       # （預留）參考連結、收集素材與程式碼片段
```
