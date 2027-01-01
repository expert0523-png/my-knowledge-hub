# SITE.md — NETPULSE A30 Project Constitution

## 1. Product Identity
- **App Name**: NETPULSE A30
- **Package ID**: `com.netpulse.a30`
- **Target Device**: Samsung Galaxy A30 (`SM-A305GN`, Exynos 7904, Android 11 / SDK 30, 1080×2340 Super AMOLED, 4GB RAM)
- **Mission**: Turn a debloated, non-root Samsung Galaxy A30 into a dedicated Fluke AirCheck / LinkRunner–class handheld Wi-Fi & network diagnostic instrument.

## 2. Core Architecture & Navigation
- **Entry Point**: Single-page big-button Instrument Home Launcher (`CATEGORY_HOME` capable) with instant tap-to-switch navigation and bottom quick-launch dock (`WiFiman`, `現場拍照`, `系統設定`).
- **Module Map**:
  1. **Home Launcher (`launcher`)**: Top telemetry bar (SSID, CH, RSSI, battery), 3-col quick metrics (Gateway Ping, Local IP, AP/Rogue count), Hero `一鍵 AutoTest 健檢` button, 6-tile instrument grid, bottom quick dock.
  2. **AutoTest (`autotest`)**: Sequential pass/warn/fail check — Wi-Fi link & RSSI → DHCP/IP/Gateway → Gateway Ping & Jitter → DNS resolution → External Internet reachability.
  3. **MAC / AP 尋源雷達 (`mac_radar`)**: Lock onto a single BSSID or all BSSIDs of an SSID; manual full/suffix MAC filter; oversized dBm readout + LED meter + 30s live trend chart + Geiger-counter audio beep & haptic feedback + Whitelist/Rogue AP tagging.
  4. **平面圖熱力圖 (`heatmap`)**: Import floor plan PNG/JPG or capture via camera → pinch/zoom/pan canvas → walk-and-tap sampling capturing all visible APs → IDW smooth thermal overlay switchable by Overall / SSID / Single MAC / 5GHz / 2.4GHz → auto dead-zone marking → export high-res PNG & single-page HTML inspection report.
  5. **Wi-Fi 頻道分析 (`channels`)**: 2.4GHz & 5GHz parabolic channel overlap graph (20/40/80MHz), full AP list with offline OUI vendor lookup, security badges, and roaming history log.
  6. **區網與 Port 掃描 (`lan_scan`)**: Parallel subnet host discovery (IP, latency, hostname) + common port probe (`22, 53, 80, 443, 445, 554, 3389, 8080`).
  7. **iperf3 頻寬壓測 (`iperf`)**: Internal network TCP throughput & latency/jitter benchmark client (supports iperf3 server or raw TCP benchmark endpoint).
  8. **RJ45 有線檢測 (`ethernet`)**: Auto-detect USB-C to RJ45 adapter (`TRANSPORT_ETHERNET`), displaying link status, interface name, IP/netmask, Gateway, DNS, and live continuous Ping.

## 3. Operational Constraints
- **100% Offline-First & Zero Ads**: No login, no cloud dependency, no telemetry.
- **Non-Root Android 11**: Relies strictly on standard Android SDK APIs (`WifiManager`, `ConnectivityManager`, `AudioTrack`, `Vibrator`, `Canvas`) paired with ADB `wifi_scan_throttle_enabled = 0`.
