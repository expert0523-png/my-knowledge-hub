package com.netpulse.a30.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.netpulse.a30.data.*
import com.netpulse.a30.ui.theme.InstrumentTopBar
import com.netpulse.a30.ui.theme.NetColors
import com.netpulse.a30.ui.theme.StatusPill
import kotlinx.coroutines.launch

@Composable
fun AutoTestScreen(
    connected: ConnectedWifiState,
    onBack: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var running by remember { mutableStateOf(false) }
    var steps by remember {
        mutableStateOf(
            listOf(
                AutoTestStep("wifi", "1. Wi-Fi 射頻連線與訊號強度"),
                AutoTestStep("dhcp", "2. DHCP / IPv4 與預設閘道"),
                AutoTestStep("gw_ping", "3. Gateway Ping 延遲與抖動"),
                AutoTestStep("dns", "4. DNS 網域解析測試"),
                AutoTestStep("inet", "5. 外網連通性 (1.1.1.1)")
            )
        )
    }

    fun updateStep(id: String, transform: (AutoTestStep) -> AutoTestStep) {
        steps = steps.map { if (it.id == id) transform(it) else it }
    }

    fun runAll() {
        if (running) return
        scope.launch {
            running = true
            steps = steps.map { it.copy(state = CheckState.PENDING, summary = "排隊中...", detail = "") }

            // 1. Wi-Fi RF
            updateStep("wifi") { it.copy(state = CheckState.RUNNING, summary = "檢測中...") }
            if (!connected.isConnected) {
                updateStep("wifi") {
                    it.copy(state = CheckState.FAIL, summary = "未連線 Wi-Fi", detail = "請先連上目標 SSID")
                }
                running = false
                return@launch
            } else {
                val st = when {
                    connected.rssi >= -65 -> CheckState.PASS
                    connected.rssi >= -75 -> CheckState.WARN
                    else -> CheckState.FAIL
                }
                updateStep("wifi") {
                    it.copy(
                        state = st,
                        summary = "${connected.ssid} • ${connected.rssi} dBm",
                        detail = "BSSID ${connected.bssid} • CH ${connected.channel} • Link ${connected.linkSpeedMbps} Mbps"
                    )
                }
            }

            // 2. DHCP / IP
            updateStep("dhcp") { it.copy(state = CheckState.RUNNING, summary = "檢查 IP 配置...") }
            val hasIp = connected.localIp != "--" && connected.gatewayIp != "--"
            updateStep("dhcp") {
                it.copy(
                    state = if (hasIp) CheckState.PASS else CheckState.FAIL,
                    summary = if (hasIp) "IP ${connected.localIp}" else "無法取得 IPv4",
                    detail = "GW ${connected.gatewayIp} • DNS ${connected.dnsServers.joinToString(", ").ifBlank { "--" }}"
                )
            }

            // 3. Gateway Ping
            updateStep("gw_ping") { it.copy(state = CheckState.RUNNING, summary = "Ping ${connected.gatewayIp} (4 封包)...") }
            if (connected.gatewayIp != "--") {
                val gw = NetworkTools.pingHost(connected.gatewayIp, 4)
                val st = when {
                    gw.received == 0 -> CheckState.FAIL
                    gw.lossPercent > 0 || gw.avgMs > 30.0 -> CheckState.WARN
                    else -> CheckState.PASS
                }
                updateStep("gw_ping") {
                    it.copy(
                        state = st,
                        summary = if (gw.received > 0) String.format("平均 %.1f ms • 丟包 %d%%", gw.avgMs, gw.lossPercent) else "無回應 (100% 丟包)",
                        detail = String.format("Min %.1f / Max %.1f ms • Jitter %.1f ms", gw.minMs, gw.maxMs, gw.jitterMs)
                    )
                }
            } else {
                updateStep("gw_ping") { it.copy(state = CheckState.FAIL, summary = "無預設閘道") }
            }

            // 4. DNS
            updateStep("dns") { it.copy(state = CheckState.RUNNING, summary = "解析 www.google.com...") }
            val (ip, dnsMs) = NetworkTools.resolveDns("www.google.com")
            updateStep("dns") {
                it.copy(
                    state = when {
                        ip == null -> CheckState.FAIL
                        dnsMs > 150 -> CheckState.WARN
                        else -> CheckState.PASS
                    },
                    summary = if (ip != null) "解析成功 (${dnsMs} ms)" else "DNS 解析失敗",
                    detail = if (ip != null) "www.google.com → $ip" else "請確認 DNS 伺服器設定"
                )
            }

            // 5. Internet Ping
            updateStep("inet") { it.copy(state = CheckState.RUNNING, summary = "測試 1.1.1.1 連通性...") }
            val ext = NetworkTools.pingHost("1.1.1.1", 4)
            val tcpOk = if (ext.received == 0) NetworkTools.checkTcpPort("1.1.1.1", 443, 1500) else true
            updateStep("inet") {
                it.copy(
                    state = when {
                        ext.received > 0 && ext.lossPercent == 0 && ext.avgMs <= 60 -> CheckState.PASS
                        ext.received > 0 || tcpOk -> CheckState.WARN
                        else -> CheckState.FAIL
                    },
                    summary = when {
                        ext.received > 0 -> String.format("平均 %.1f ms • 丟包 %d%%", ext.avgMs, ext.lossPercent)
                        tcpOk -> "TCP:443 可達 (ICMP 被防火牆阻擋)"
                        else -> "外網無法連線"
                    },
                    detail = if (ext.received > 0) String.format("Jitter %.1f ms • Max %.1f ms", ext.jitterMs, ext.maxMs) else ""
                )
            }
            running = false
        }
    }

    LaunchedEffect(Unit) { runAll() }

    val overall = when {
        running -> "執行中..." to NetColors.Cyan
        steps.any { it.state == CheckState.FAIL } -> "發現異常 (FAIL)" to NetColors.Fail
        steps.any { it.state == CheckState.WARN } -> "部分警示 (WARN)" to NetColors.Warn
        steps.all { it.state == CheckState.PASS } -> "全項通過 (PASS)" to NetColors.Pass
        else -> "準備就緒" to NetColors.TextSecondary
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(NetColors.Canvas)
            .navigationBarsPadding()
    ) {
        InstrumentTopBar(
            title = "一鍵 AutoTest 健檢",
            subtitle = connected.ssid,
            onBack = onBack,
            actions = {
                IconButton(onClick = { runAll() }, enabled = !running) {
                    Icon(Icons.Default.Refresh, "重新執行", tint = NetColors.Cyan)
                }
            }
        )

        // Overall verdict banner
        Surface(
            color = overall.second.copy(alpha = 0.14f),
            border = BorderStroke(1.dp, overall.second),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp)
        ) {
            Row(
                modifier = Modifier.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text("綜合健檢判定", color = NetColors.TextSecondary, fontSize = 11.sp)
                    Text(
                        text = overall.first,
                        color = overall.second,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                }
                Button(
                    onClick = { runAll() },
                    enabled = !running,
                    colors = ButtonDefaults.buttonColors(containerColor = NetColors.Cyan, contentColor = NetColors.Canvas),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Icon(Icons.Default.PlayArrow, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("重測", fontWeight = FontWeight.Bold)
                }
            }
        }

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .padding(horizontal = 14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            contentPadding = PaddingValues(bottom = 16.dp)
        ) {
            items(steps, key = { it.id }) { step ->
                val (badgeText, badgeColor) = when (step.state) {
                    CheckState.PENDING -> "WAIT" to NetColors.TextMuted
                    CheckState.RUNNING -> "RUN" to NetColors.Cyan
                    CheckState.PASS -> "PASS" to NetColors.Pass
                    CheckState.WARN -> "WARN" to NetColors.Warn
                    CheckState.FAIL -> "FAIL" to NetColors.Fail
                }
                Surface(
                    color = NetColors.Surface,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, NetColors.Border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = step.title,
                                color = NetColors.TextPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.weight(1f)
                            )
                            StatusPill(text = badgeText, color = badgeColor)
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = step.summary,
                            color = badgeColor,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = FontFamily.Monospace
                        )
                        if (step.detail.isNotBlank()) {
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = step.detail,
                                color = NetColors.TextSecondary,
                                fontSize = 12.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    }
                }
            }
        }
    }
}
