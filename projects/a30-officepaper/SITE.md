# SITE.md — OfficePaper A30 Project Constitution

## 1. Product Identity
- **App Name**: OfficePaper A30
- **Package ID**: `com.officepaper.a30`
- **Target Device**: Samsung Galaxy A30 (`SM-A305GN`, Android 11, 1080×2340 Super AMOLED, upright desk stand)
- **Companion App**: `NETPULSE A30` (`com.netpulse.a30`) — manual one-tap bidirectional switching.

## 2. Core Features
1. **Editorial Date & Taiwan Lunar Header**: Oversized day-of-month, year/month/weekday, native Android ICU `ChineseCalendar` Traditional Chinese lunar date, live clock, and TreeCal sync indicator.
2. **TreeCal Schedule & Keep Memos**: Displays upcoming events and interactive Keep checklist items; supports MingHub/TreeCal Firestore sync (matching `calendars/{calId}/events` & `calendars/{calId}/memos`) with instant local offline editing and realistic Demo fallback.
3. **Stealth Office Market Ticker**: Live Taiwan TAIEX (`^TWII`), TSMC (`2330`), Yuanta 0050 (`0050`) + user-customizable TWSE/OTC tickers + `USD/TWD` & `JPY/TWD` FX rates via Yahoo Finance v8 JSON API. Default calm monochrome `▲`/`▼` e-ink styling (toggleable to Taiwan Red-Up/Green-Down), auto-refresh every 3 minutes during trading hours.
4. **AMOLED Office Schedule & Burn-In Protection**: Configurable weekday keep-screen-on window (default `08:30–18:30`, Mon–Fri) + automatic `±3dp` pixel shift every 3 minutes.
5. **Dual E-Paper Styles**: Default **Variant B (AMOLED Night E-Ink)** with one-tap toggle to **Variant A (Kindle Warm E-Paper)**.
6. **Manual Project Switcher**: Bottom control bar with `日/夜紙感`, `設定`, and `切換 NETPULSE` (launches `com.netpulse.a30`).
