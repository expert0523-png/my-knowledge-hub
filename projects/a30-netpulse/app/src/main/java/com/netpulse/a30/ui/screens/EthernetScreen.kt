package com.netpulse.a30.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.SettingsEthernet
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.netpulse.a30.data.EthernetStatus
import com.netpulse.a30.data.NetworkTools
import com.netpulse.a30.ui.theme.InstrumentTopBar
import com.netpulse.a30.ui.theme.NetColors
import com.netpulse.a30.ui.theme.StatusPill
import kotlinx.coroutines.delay

@Composable
fun EthernetScreen(onBack: () -> Unit) {
    val context = LocalContext.current
    var status by remember { mutableStateOf(EthernetStatus()) }
    var pingSummary by remember { mutableStateOf("等待有線網路連線...") }

    LaunchedEffect(Unit) {
        while (true) {
            status = NetworkTools.readEthernetStatus(context)
            if (status.connected && status.gateway != "--") {
                val p = NetworkTools.pingHost(status.gateway, 2)
                pingSummary = if (p.received > 0) {
                    String.format("GW %s → 平均 %.1f ms (Jitter %.1f ms, 丟包 %d%%)", status.gateway, p.avgMs, p.jitterMs, p.lossPercent)
                } else {
                    "GW ${status.gateway} Ping 逾時"
                }
            } else {
                pingSummary = "請插入 USB-C 轉 RJ45 有線網卡並接上網路線"
            }
            delay(2500L)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(NetColors.Canvas)
            .navigationBarsPadding()
    ) {
        InstrumentTopBar(
            title = "RJ45 有線檢測",
            subtitle = "USB-C OTG 乙太網路介面監測",
            onBack = onBack
        )

        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Surface(
                color = if (status.connected) NetColors.PassDim else NetColors.Surface,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, if (status.connected) NetColors.Pass else NetColors.Border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.SettingsEthernet,
                            contentDescription = null,
                            tint = if (status.connected) NetColors.Pass else NetColors.TextMuted,
                            modifier = Modifier.size(32.dp)
                        )
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(
                                text = if (status.connected) "LINK UP (${status.interfaceName})" else "未偵測到有線網卡",
                                color = if (status.connected) NetColors.Pass else NetColors.TextPrimary,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.ExtraBold
                            )
                            Text(
                                text = if (status.connected) "下行 ${status.downKbps / 1000} Mbps / 上行 ${status.upKbps / 1000} Mbps" else "支援 Realtek / ASIX USB-C RJ45 網卡",
                                color = NetColors.TextSecondary,
                                fontSize = 12.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    }
                    StatusPill(
                        text = if (status.connected) "ONLINE" else "NO LINK",
                        color = if (status.connected) NetColors.Pass else NetColors.Fail
                    )
                }
            }

            Surface(
                color = NetColors.Surface,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, NetColors.Border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    InfoRow("介面名稱", status.interfaceName)
                    InfoRow("IPv4 位址", if (status.prefixLength > 0) "${status.ipAddress}/${status.prefixLength}" else status.ipAddress)
                    InfoRow("預設閘道 (GW)", status.gateway)
                    InfoRow("DNS 伺服器", status.dnsServers.joinToString(", ").ifBlank { "--" })
                }
            }

            Surface(
                color = NetColors.Surface,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, NetColors.Cyan),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text("即時 Gateway Ping", color = NetColors.TextSecondary, fontSize = 11.sp)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = pingSummary,
                        color = NetColors.Cyan,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
        }
    }
}

@Composable
private fun InfoRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, color = NetColors.TextSecondary, fontSize = 13.sp)
        Text(value, color = NetColors.TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace)
    }
}
