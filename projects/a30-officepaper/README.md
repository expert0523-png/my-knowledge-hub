# 📰 OfficePaper A30 — 辦公室類電子紙資訊布告欄 (Android)

專為 **Samsung Galaxy A30 (`SM-A305GN`, Super AMOLED)** 直立式辦公桌支架打造的「類電子紙資訊布告欄」，與 **`NETPULSE A30`** 支援雙向一鍵手動切換。

## 核心功能
1. **編輯風日期與台灣農曆**：特大日期、年月星期、Android ICU 原生繁體農曆，右側即時時鐘與同步狀態。
2. **TreeCal 行程 ＋ Keep 便條清單**：對齊 `MingHub / TreeCal` Firestore 結構（`calendars/{calId}/events` 與 `memos`），支援設定同步與本機即時新增／勾選便條。
3. **上班低調行情看板**：預設追蹤 **加權大盤 (`^TWII`)、台積電 (`2330`)、元大台灣50 (`0050`)** 與 **USD/TWD、JPY/TWD** 匯率（可在設定自訂增刪代號），預設單色 `▲/▼` 類電子墨水顯示（可切換台灣紅漲綠跌），每 3 分鐘靜默刷新。
4. **AMOLED 防烙印與上班排程**：預設平日 `08:30–18:30` 常亮（可自訂），搭配每 3 分鐘自動 `±3dp` 像素微移。
5. **雙電子紙風格一鍵切換**：預設 **AMOLED 暗黑墨水反白（Variant B）**，一鍵切換 **Kindle 暖白電子紙（Variant A）**。
6. **雙向專案切換**：底部一鍵切換至 `NETPULSE A30`（網路檢測儀），`NETPULSE A30` 底部亦可一鍵切回 `OfficePaper A30`。

## 文件與建置
- 專案憲法：[SITE.md](SITE.md)
- 視覺設計系統：[DESIGN.md](DESIGN.md)

```bash
ANDROID_HOME=~/Android/Sdk gradle assembleDebug --no-daemon
adb install -r app/build/outputs/apk/debug/app-debug.apk
```
