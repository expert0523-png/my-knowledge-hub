# DESIGN.md — Variant B: Tactical Telemetry

- **Stitch Reference**: `projects/16218598327741417770` (`Variant B - Tactical Telemetry`)
- **Theme Mode**: Dark-only AMOLED instrument mode (maximizes battery life and contrast in dark server rooms and bright hallways).

## Color Tokens
| Role | Hex | Usage |
| :--- | :--- | :--- |
| `Canvas` | `#090E14` | Primary AMOLED deep slate background |
| `Surface` | `#111822` | Instrument cards, tool tiles, top/bottom bars |
| `SurfaceElevated` | `#16202D` | Active badges, dialogs, segmented controls |
| `Border` | `#1E2B3A` | Crisp 1dp structural card & divider borders |
| `PrimaryCyan` | `#00D4FF` | Primary CTA, active tab/chip, radar sweep, 5GHz band |
| `SecondaryAmber` | `#FFB020` | Warning badges, peak metric callouts, moderate status |
| `Band24Violet` | `#A78BFA` | 2.4GHz frequency band indicator & curves |
| `StatusPass` | `#22C55E` | Strong signal (>= -55 dBm), AutoTest Pass, Whitelist |
| `StatusWarn` | `#FBBF24` | Moderate signal (-56 to -70 dBm), AutoTest Warn |
| `StatusFail` | `#F43F5E` | Weak signal (< -70 dBm), Dead zone, Rogue AP alert |
| `TextPrimary` | `#F1F5F9` | High-contrast labels and primary telemetry |
| `TextSecondary` | `#94A3B8` | Subtitles, units, secondary metadata |

## Typography & Geometry
- **Headlines**: Bold Sans-Serif (`20sp–24sp`, tight tracking).
- **Telemetry Numbers**: Monospace (`FontFamily.Monospace`, `tnum` tabular numerals) for dBm, MAC addresses, IP addresses, channels, and ms latencies. Oversized `56sp` bold readout for MAC Radar dBm.
- **Corner Radius**: `12dp` for instrument tiles and cards; `8dp` for chips and segmented buttons; `999dp` for LED status dots.
- **Touch Ergonomics**: Minimum `52dp` primary action buttons, oversized 2-column Launcher tiles (`>= 104dp` height) for reliable one-handed field operation.
