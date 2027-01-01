package com.netpulse.a30.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.TrackChanges
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.netpulse.a30.data.ApInfo
import com.netpulse.a30.data.RoamingEvent
import com.netpulse.a30.data.TrustStatus
import com.netpulse.a30.data.WifiMonitor
import com.netpulse.a30.ui.theme.*

@Composable
fun ChannelAnalyzerScreen(
    monitor: WifiMonitor,
    aps: List<ApInfo>,
    roamingLog: List<RoamingEvent>,
    onBack: () -> Unit,
    onLocateAp: (String) -> Unit
) {
    var selectedTab by remember { mutableIntStateOf(0) } // 0 = 2.4GHz, 1 = 5GHz, 2 = 漫遊 & 白名單
    val strictMode by monitor.whitelistStrictMode.collectAsState()
    val filteredAps = remember(aps, selectedTab) {
        when (selectedTab) {
            0 -> aps.filter { it.band == "2.4GHz" }
            1 -> aps.filter { it.band == "5GHz" }
            else -> aps
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(NetColors.Canvas)
            .navigationBarsPadding()
    ) {
        InstrumentTopBar(
            title = "Wi-Fi 頻道分析",
            subtitle = "共偵測 ${aps.size} 個 AP • 點選可立即尋源",
            onBack = onBack
        )

        // Band & Roaming Tabs
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            listOf(
                Triple(0, "2.4 GHz (${aps.count { it.band == "2.4GHz" }})", NetColors.Violet24),
                Triple(1, "5 GHz (${aps.count { it.band == "5GHz" }})", NetColors.Cyan),
                Triple(2, "漫遊 / 安全", NetColors.Amber)
            ).forEach { (idx, label, col) ->
                val sel = selectedTab == idx
                Surface(
                    color = if (sel) col.copy(alpha = 0.2f) else NetColors.Surface,
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, if (sel) col else NetColors.Border),
                    modifier = Modifier
                        .weight(1f)
                        .height(38.dp)
                        .clickable { selectedTab = idx }
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = label,
                            color = if (sel) col else NetColors.TextSecondary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        if (selectedTab in 0..1) {
            // Parabolic Channel Overlap Graph
            Surface(
                color = NetColors.Surface,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, NetColors.Border),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp)
            ) {
                Column(modifier = Modifier.padding(10.dp)) {
                    Text(
                        text = if (selectedTab == 0) "2.4GHz 頻道重疊圖 (CH 1 – 14)" else "5GHz 頻道分佈圖 (CH 36 – 165)",
                        color = NetColors.TextSecondary,
                        fontSize = 11.sp,
                        fontFamily = FontFamily.Monospace
                    )
                    Spacer(Modifier.height(6.dp))
                    ChannelSpectrumCanvas(
                        aps = filteredAps,
                        is5Ghz = selectedTab == 1,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(150.dp)
                    )
                }
            }

            Spacer(Modifier.height(10.dp))

            // AP List
            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(bottom = 16.dp)
            ) {
                items(filteredAps, key = { it.bssid }) { ap ->
                    val trust = monitor.getTrustStatus(ap.bssid)
                    Surface(
                        color = NetColors.Surface,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(
                            1.dp,
                            when {
                                trust == TrustStatus.ROGUE -> NetColors.Fail
                                ap.isConnected -> NetColors.Cyan
                                else -> NetColors.Border
                            }
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onLocateAp(ap.bssid) }
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = ap.ssid,
                                        color = NetColors.TextPrimary,
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    if (ap.isConnected) {
                                        Spacer(Modifier.width(6.dp))
                                        StatusPill("已連線", NetColors.Cyan)
                                    }
                                    if (trust == TrustStatus.ROGUE) {
                                        Spacer(Modifier.width(6.dp))
                                        StatusPill("流氓", NetColors.Fail)
                                    } else if (trust == TrustStatus.WHITELIST) {
                                        Spacer(Modifier.width(6.dp))
                                        StatusPill("白名單", NetColors.Pass)
                                    }
                                }
                                Spacer(Modifier.height(3.dp))
                                Text(
                                    text = "${ap.bssid} • ${ap.vendor}",
                                    color = NetColors.TextSecondary,
                                    fontSize = 11.sp,
                                    fontFamily = FontFamily.Monospace
                                )
                                Text(
                                    text = "CH ${ap.channel} (${ap.widthMhz}MHz) • ${ap.securityShort}",
                                    color = NetColors.TextMuted,
                                    fontSize = 11.sp,
                                    fontFamily = FontFamily.Monospace
                                )
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                Text(
                                    text = "${ap.rssi} dBm",
                                    color = rssiColor(ap.rssi),
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontFamily = FontFamily.Monospace
                                )
                                Spacer(Modifier.height(4.dp))
                                Icon(
                                    imageVector = Icons.Default.TrackChanges,
                                    contentDescription = "尋源",
                                    tint = NetColors.Cyan,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }
                }
            }
        } else {
            // Roaming Log & Whitelist Strict Mode
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    color = NetColors.Surface,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, NetColors.Border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("嚴格白名單模式（流氓 AP 自動警示）", color = NetColors.TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                                Text("開啟後，非白名單內的 AP 將標記為流氓警示", color = NetColors.TextSecondary, fontSize = 11.sp)
                            }
                            Switch(
                                checked = strictMode,
                                onCheckedChange = { monitor.setWhitelistStrictMode(it) }
                            )
                        }
                        Spacer(Modifier.height(8.dp))
                        val connSsid = monitor.connected.collectAsState().value.ssid
                        Button(
                            onClick = { if (connSsid != "未連線") monitor.whitelistAllCurrentSsid(connSsid) },
                            enabled = connSsid != "未連線",
                            colors = ButtonDefaults.buttonColors(containerColor = NetColors.Pass, contentColor = NetColors.Canvas),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("將目前 SSID ($connSsid) 所有 AP 加入白名單", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    }
                }

                Text("BSSID 漫遊切換紀錄 (${roamingLog.size})", color = NetColors.TextSecondary, fontSize = 12.sp)
                if (roamingLog.isEmpty()) {
                    Surface(
                        color = NetColors.Surface,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, NetColors.Border),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "尚未發生 AP 漫遊切換（在多 AP 環境移動時會自動紀錄時間與 BSSID）",
                            color = NetColors.TextMuted,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                } else {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(roamingLog) { ev ->
                            Surface(
                                color = NetColors.Surface,
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, NetColors.Border),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text("${ev.timestamp} • ${ev.ssid} (CH ${ev.channel}, ${ev.rssi} dBm)", color = NetColors.Cyan, fontSize = 12.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                                    Text("${ev.fromBssid}  →  ${ev.toBssid}", color = NetColors.TextPrimary, fontSize = 12.sp, fontFamily = FontFamily.Monospace)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ChannelSpectrumCanvas(
    aps: List<ApInfo>,
    is5Ghz: Boolean,
    modifier: Modifier = Modifier
) {
    val palette = listOf(NetColors.Cyan, NetColors.Amber, NetColors.Violet24, NetColors.Pass, NetColors.Fail)
    Canvas(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(NetColors.Canvas)
    ) {
        val w = size.width
        val h = size.height
        val minCh = if (is5Ghz) 32f else 0f
        val maxCh = if (is5Ghz) 170f else 15f

        listOf(0.25f, 0.5f, 0.75f).forEach { frac ->
            drawLine(NetColors.Border, Offset(0f, h * frac), Offset(w, h * frac), strokeWidth = 1f)
        }

        aps.take(14).forEachIndexed { idx, ap ->
            if (ap.channel <= 0) return@forEachIndexed
            val cx = ((ap.channel - minCh) / (maxCh - minCh)).coerceIn(0.05f, 0.95f) * w
            val spanCh = when {
                is5Ghz -> (ap.widthMhz / 5f)
                ap.widthMhz >= 40 -> 4f
                else -> 2f
            }
            val halfW = (spanCh / (maxCh - minCh)) * w
            val normH = ((ap.rssi.coerceIn(-95, -30) + 95) / 65f)
            val topY = h - (normH * (h - 18f)) - 6f
            val color = if (ap.isConnected) NetColors.Cyan else palette[idx % palette.size]

            val path = Path().apply {
                moveTo(cx - halfW, h)
                quadraticTo(cx, topY - (h - topY) * 0.65f, cx + halfW, h)
            }
            drawPath(path, color = color.copy(alpha = 0.22f))
            drawPath(path, color = color, style = Stroke(width = if (ap.isConnected) 3.5f else 2f))
        }
    }
}
