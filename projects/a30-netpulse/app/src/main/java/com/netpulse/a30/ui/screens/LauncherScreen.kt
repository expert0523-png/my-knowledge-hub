package com.netpulse.a30.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.netpulse.a30.data.ConnectedWifiState
import com.netpulse.a30.data.NetworkTools
import com.netpulse.a30.ui.theme.NetColors
import com.netpulse.a30.ui.theme.StatusPill
import com.netpulse.a30.ui.theme.rssiColor
import kotlinx.coroutines.delay

enum class AppScreen {
    LAUNCHER,
    AUTOTEST,
    MAC_RADAR,
    HEATMAP,
    CHANNELS,
    LAN_SCAN,
    IPERF,
    ETHERNET
}

@Composable
fun LauncherScreen(
    connected: ConnectedWifiState,
    apCount: Int,
    rogueCount: Int,
    hasLocationPermission: Boolean,
    onRequestPermission: () -> Unit,
    onNavigate: (AppScreen) -> Unit,
    onLaunchOfficePaper: () -> Unit,
    onLaunchWifiman: () -> Unit,
    onLaunchCamera: () -> Unit,
    onLaunchSettings: () -> Unit,
    onSetDefaultLauncher: () -> Unit
) {
    var gwPingText by remember { mutableStateOf("-- ms") }

    LaunchedEffect(connected.gatewayIp, connected.isConnected) {
        while (true) {
            if (connected.isConnected && connected.gatewayIp != "--") {
                val stats = NetworkTools.pingHost(connected.gatewayIp, 1)
                gwPingText = if (stats.received > 0) String.format("%.1f ms", stats.avgMs) else "逾時"
            } else {
                gwPingText = "-- ms"
            }
            delay(4000L)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(NetColors.Canvas)
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        // 1. Top Telemetry Status Bar
        Surface(
            color = NetColors.Surface,
            border = BorderStroke(1.dp, NetColors.Border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(if (connected.isConnected) NetColors.Cyan else NetColors.Fail)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "NETPULSE A30",
                        color = NetColors.TextPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 1.sp,
                        modifier = Modifier.weight(1f)
                    )
                    StatusPill(
                        text = "${connected.batteryPercent}%",
                        color = if (connected.batteryPercent >= 25) NetColors.Pass else NetColors.Fail
                    )
                    Spacer(Modifier.width(4.dp))
                    IconButton(
                        onClick = onSetDefaultLauncher,
                        modifier = Modifier.size(34.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Home,
                            contentDescription = "設為預設主畫面",
                            tint = NetColors.TextSecondary,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                    IconButton(
                        onClick = onLaunchSettings,
                        modifier = Modifier.size(34.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Settings,
                            contentDescription = "系統設定",
                            tint = NetColors.Cyan,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }

                Spacer(Modifier.height(8.dp))

                // Live Connected Network Badge
                Surface(
                    color = NetColors.SurfaceElevated,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, NetColors.BorderStrong),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Default.Wifi,
                            contentDescription = null,
                            tint = if (connected.isConnected) NetColors.Cyan else NetColors.TextMuted,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = connected.ssid,
                            color = NetColors.TextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        if (connected.isConnected) {
                            Text(
                                text = "CH ${connected.channel} • ",
                                color = NetColors.TextSecondary,
                                fontSize = 12.sp,
                                fontFamily = FontFamily.Monospace
                            )
                            Text(
                                text = "${connected.rssi} dBm",
                                color = rssiColor(connected.rssi),
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace
                            )
                        } else {
                            Text(
                                text = "離線",
                                color = NetColors.TextMuted,
                                fontSize = 12.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    }
                }
            }
        }

        // Scrollable Body
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (!hasLocationPermission) {
                Surface(
                    color = NetColors.AmberDim,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, NetColors.Amber),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onRequestPermission() }
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.LocationOn, null, tint = NetColors.Amber)
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "點此授予定位權限以啟用即時 Wi-Fi 掃描與尋源",
                            color = NetColors.Amber,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }

            // 2. Live Quick-Metrics Strip (3 columns)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                MetricBox(
                    label = "GATEWAY PING",
                    value = gwPingText,
                    valueColor = NetColors.Cyan,
                    modifier = Modifier.weight(1f)
                )
                MetricBox(
                    label = "LOCAL IP",
                    value = connected.localIp,
                    valueColor = NetColors.TextPrimary,
                    modifier = Modifier.weight(1.25f)
                )
                MetricBox(
                    label = "SCANNED APS",
                    value = if (rogueCount > 0) "$apCount • ${rogueCount}警示" else "$apCount APs",
                    valueColor = if (rogueCount > 0) NetColors.Fail else NetColors.Pass,
                    modifier = Modifier.weight(1.05f)
                )
            }

            // 3. Primary Hero Action: 一鍵 AutoTest 健檢
            Surface(
                color = NetColors.Cyan,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onNavigate(AppScreen.AUTOTEST) }
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(NetColors.Canvas.copy(alpha = 0.16f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Speed,
                            contentDescription = null,
                            tint = NetColors.Canvas,
                            modifier = Modifier.size(26.dp)
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "一鍵 AutoTest 健檢",
                            color = NetColors.Canvas,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Text(
                            text = "Wi-Fi • DHCP • Gateway • DNS • 延遲抖動",
                            color = NetColors.Canvas.copy(alpha = 0.82f),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                    Surface(
                        color = NetColors.Canvas,
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Text(
                            text = "READY",
                            color = NetColors.Pass,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                }
            }

            // 4. Main Instrument Grid (2 columns x 3 rows)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ToolTile(
                    title = "MAC / AP 尋源雷達",
                    subtitle = "指定 MAC 逼近追蹤 • 流氓 AP",
                    icon = Icons.Default.TrackChanges,
                    accent = NetColors.Cyan,
                    badge = if (rogueCount > 0) "${rogueCount} 警示" else null,
                    badgeColor = NetColors.Fail,
                    onClick = { onNavigate(AppScreen.MAC_RADAR) },
                    modifier = Modifier.weight(1f)
                )
                ToolTile(
                    title = "平面圖熱力圖",
                    subtitle = "匯入平面圖 • 走點採樣報告",
                    icon = Icons.Default.Map,
                    accent = NetColors.Amber,
                    onClick = { onNavigate(AppScreen.HEATMAP) },
                    modifier = Modifier.weight(1f)
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ToolTile(
                    title = "Wi-Fi 頻道分析",
                    subtitle = "2.4G / 5G 干擾圖 • 漫遊紀錄",
                    icon = Icons.Default.ShowChart,
                    accent = NetColors.Violet24,
                    onClick = { onNavigate(AppScreen.CHANNELS) },
                    modifier = Modifier.weight(1f)
                )
                ToolTile(
                    title = "區網與 Port 掃描",
                    subtitle = "同網段裝置 • 常用服務 Port",
                    icon = Icons.Default.Radar,
                    accent = NetColors.Pass,
                    onClick = { onNavigate(AppScreen.LAN_SCAN) },
                    modifier = Modifier.weight(1f)
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ToolTile(
                    title = "iperf3 頻寬壓測",
                    subtitle = "內網真實吞吐量測試",
                    icon = Icons.Default.NetworkCheck,
                    accent = NetColors.Cyan,
                    onClick = { onNavigate(AppScreen.IPERF) },
                    modifier = Modifier.weight(1f)
                )
                ToolTile(
                    title = "RJ45 有線檢測",
                    subtitle = "USB-C 網卡 • Link / DHCP",
                    icon = Icons.Default.SettingsEthernet,
                    accent = NetColors.Amber,
                    onClick = { onNavigate(AppScreen.ETHERNET) },
                    modifier = Modifier.weight(1f)
                )
            }
        }

        // 5. Bottom Utility Dock
        Surface(
            color = NetColors.Surface,
            border = BorderStroke(1.dp, NetColors.Border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                DockButton(
                    label = "電子紙",
                    icon = Icons.Default.Newspaper,
                    onClick = onLaunchOfficePaper,
                    modifier = Modifier.weight(1f)
                )
                DockButton(
                    label = "WiFiman",
                    icon = Icons.Default.WifiFind,
                    onClick = onLaunchWifiman,
                    modifier = Modifier.weight(1f)
                )
                DockButton(
                    label = "拍照",
                    icon = Icons.Default.PhotoCamera,
                    onClick = onLaunchCamera,
                    modifier = Modifier.weight(0.9f)
                )
                DockButton(
                    label = "設定",
                    icon = Icons.Default.Tune,
                    onClick = onLaunchSettings,
                    modifier = Modifier.weight(0.9f)
                )
            }
        }
    }
}

@Composable
private fun MetricBox(
    label: String,
    value: String,
    valueColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        color = NetColors.Surface,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, NetColors.Border),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp)) {
            Text(
                text = label,
                color = NetColors.TextMuted,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                maxLines = 1
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = value,
                color = valueColor,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun ToolTile(
    title: String,
    subtitle: String,
    icon: ImageVector,
    accent: Color,
    badge: String? = null,
    badgeColor: Color = NetColors.Fail,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        color = NetColors.Surface,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, NetColors.Border),
        modifier = modifier
            .height(112.dp)
            .clickable { onClick() }
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(12.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(accent.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = accent,
                        modifier = Modifier.size(21.dp)
                    )
                }
                if (badge != null) {
                    StatusPill(text = badge, color = badgeColor)
                }
            }
            Column {
                Text(
                    text = title,
                    color = NetColors.TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = subtitle,
                    color = NetColors.TextSecondary,
                    fontSize = 11.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun DockButton(
    label: String,
    icon: ImageVector,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        color = NetColors.SurfaceElevated,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, NetColors.Border),
        modifier = modifier
            .height(44.dp)
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier.fillMaxSize(),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = NetColors.Cyan,
                modifier = Modifier.size(18.dp)
            )
            Spacer(Modifier.width(6.dp))
            Text(
                text = label,
                color = NetColors.TextPrimary,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}
