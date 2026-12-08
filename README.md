# 📚 個人知識庫與資料整理中心 (Knowledge Hub)

歡迎！這個空間專門用來存放感興趣的主題、架構研究、自動化腳本與機房維運 SOP。

---

## 📁 主題筆記索引 (`topics/`)

| 主題 / 文件名稱 | 分類 | 說明 |
| :--- | :--- | :--- |
| [🚀 umbrelOS 完整指南：ASUS UX32L 實戰版](topics/umbrelos-asus-ux32l-guide.md) | 家用伺服器 | 舊筆電活化為個人雲端家庭伺服器之安裝、BIOS、必備設定與 App 推薦 |
| [📋 HPE SimpliVity 叢集關開機 SOP](topics/hpe-simplivity-4node-shutdown-startup-sop.md) | 企業機房維運 | 4 節點 + 外部獨立 Arbiter/DC 環境之停復電安全關機與依序開機標準程序 |
| [🪟 Windows 11 KB5132061 與資安維運筆記](topics/windows-11-2026-11-kb5132061-ops-notes.md) | 系統與資安更新 | 2026年11月更新、SMBv1/NTLM 斷線急救、已知 5 大災情、跳過更新技巧與同月資安清單 |
| [🚀 Google Gemini 4 與 Decision 1 全解析報告](topics/google-gemini-4-and-decision-1-deep-dive.md) | AI 前沿與架構 | Gemini 4 化學元素命名、Hydrogen/Argon/Carbon 規格與非生成式 Decision 1 實戰架構 |
| [🐧 Xubuntu 安裝與遷移 Antigravity CLI 完整筆記](topics/xubuntu-agy-installation-guide.md) | Linux 與開發環境 | 將 Snap 版 agy 遷移至官方獨立版、Remote Control vs Remote Agents 比較與排錯指南 |
| [🛡️ Fortinet 鐵三角觀念轉換與實戰查修全集](topics/fortinet-security-fabric-guide.md) | 企業網路與資安 | CCNA 無痛銜接 FortiGate/FortiSwitch/FortiAP、FG-201F HA + 448E MCLAG 與 SSL VPN 排錯手冊 |
| [🔗 FortiSwitch MCLAG 完整實戰手冊](topics/fortiswitch-mclag-architecture-setup-troubleshooting.md) | 企業網路與資安 | MCLAG/ICL/ICCP 核心原理、Two-Tier 從無到有建置 SOP、雙網卡伺服器接入與 5 大踩坑排解 |
| [✨ Antigravity 完整使用教學與靈感手冊](topics/antigravity-usage-guide.md) | AI 工具與工作流 | 四層心法、Slash Commands 決策流程、Rules/Skills/MCP/Hooks 客製化系統與 20 個實戰點子 |

---

## 🛠️ 自建工具與專案 (`projects/`)

| 專案名稱 | 技術棧 | 說明 |
| :--- | :--- | :--- |
| [📅 TreeCal 響應式共享行事曆 (PWA)](projects/web-calendar/) | React + TypeScript + Tailwind + Firebase | 類 TimeTree 網頁版共享日曆：支援電腦／iPhone／iPad RWD、多人即時同步、活動留言板、Keep 備忘清單、台灣人事總處補班／補假自動同步、農曆節氣、拖曳改期／Ctrl 複製、單頁 A4 列印與 `.ics` 匯入匯出 |

---

## 📁 目錄結構規劃
- `topics/`：各個主題的深度調研、SOP 與知識筆記
- `projects/`：自建的實用網頁工具與開源專案歸檔
- `reports/`：資料分析與視覺化報告
- `resources/`：參考連結、收集的素材與程式碼片段
