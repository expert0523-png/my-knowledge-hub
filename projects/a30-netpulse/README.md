# 📡 NETPULSE A30 — 類 Fluke 手持 Wi-Fi 與網路檢測儀 (Android)

將免 Root 的 **Samsung Galaxy A30 (`SM-A305GN`, Android 11, Super AMOLED)** 改造成專屬離線手持現場網路檢測儀，採用 **Variant B — Tactical Telemetry（電信青黑深色 AMOLED）** 設計風格。

## 主要功能模組
1. **單頁大按鈕儀器主控台（Home Launcher）**：即時 SSID / CH / dBm / 電量、Gateway Ping / Local IP / AP 數與流氓警示、6 大儀器功能即按即切，底部快速呼叫 **WiFiman / 現場拍照 / 系統設定**，可設為預設主畫面。
2. **一鍵 AutoTest 健檢**：Wi-Fi 射頻 → DHCP / IP → Gateway Ping（丟包＋抖動）→ DNS 解析 → 外網連通性（綠／黃／紅燈總判）。
3. **MAC / AP 尋源雷達**：單一 BSSID / 同 SSID 切換、手動輸入完整或末幾碼 MAC、超大 dBm ＋ 分段 LED 訊號條 ＋ 30 秒即時走勢圖 ＋ 越近嗶越快音效與震動 ＋ 白名單／流氓 AP 標記。
4. **平面圖熱力圖（Site Survey）**：相簿匯入 PNG/JPG 或直接相機拍現場圖 → 雙指縮放與點擊採樣 → 即時 IDW 熱力圖層切換（整體 / SSID / 單一 MAC / 5GHz / 2.4GHz）＋ 死角標記 ＋ 一鍵匯出 PNG 與 HTML 報告。
5. **Wi-Fi 頻道分析**：2.4GHz / 5GHz 頻道重疊圖、離線 OUI 廠商辨識、嚴格白名單模式與 BSSID 漫遊切換紀錄。
6. **區網與 Port 掃描**：同網段存活主機並發掃描與常用服務 Port 探測（22, 53, 80, 443, 445, 554, 3389, 8080）。
7. **iperf3 頻寬壓測**：內網 TCP 真實吞吐量測試（Mbps / 累計 MB）。
8. **RJ45 有線檢測**：插上 USB-C 轉 RJ45 網卡自動偵測 `TRANSPORT_ETHERNET`、Link 狀態、IP / Gateway / DNS 與即時 Ping。

## 文件與建置
- 專案憲法：[SITE.md](SITE.md)
- 視覺設計系統：[DESIGN.md](DESIGN.md)
- Phase 0 安全可逆瘦身紀錄：[phase0_debloat_log.txt](phase0_debloat_log.txt)

```bash
# 使用本機 OpenJDK 17 + Android SDK 34 + Gradle 8.9 編譯與部署
ANDROID_HOME=~/Android/Sdk gradle assembleDebug --no-daemon
adb install -r app/build/outputs/apk/debug/app-debug.apk
```
