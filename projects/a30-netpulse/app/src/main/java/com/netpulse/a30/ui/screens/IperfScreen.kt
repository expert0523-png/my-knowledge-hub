package com.netpulse.a30.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.NetworkCheck
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.netpulse.a30.data.ConnectedWifiState
import com.netpulse.a30.data.NetworkTools
import com.netpulse.a30.ui.theme.InstrumentTopBar
import com.netpulse.a30.ui.theme.NetColors
import kotlinx.coroutines.launch

@Composable
fun IperfScreen(
    connected: ConnectedWifiState,
    onBack: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var targetHost by remember { mutableStateOf(connected.gatewayIp.takeIf { it != "--" } ?: "192.168.1.1") }
    var targetPort by remember { mutableStateOf("5201") }
    var durationSec by remember { mutableStateOf("10") }
    var running by remember { mutableStateOf(false) }
    var currentMbps by remember { mutableDoubleStateOf(0.0) }
    var totalMb by remember { mutableDoubleStateOf(0.0) }
    val logs = remember { mutableStateListOf<String>() }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(NetColors.Canvas)
            .navigationBarsPadding()
    ) {
        InstrumentTopBar(
            title = "iperf3 頻寬壓測",
            subtitle = "內網 TCP 吞吐量客戶端",
            onBack = onBack
        )

        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Surface(
                color = NetColors.Surface,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, NetColors.Border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("即時吞吐量", color = NetColors.TextSecondary, fontSize = 12.sp)
                    Text(
                        text = String.format("%.1f Mbps", currentMbps),
                        color = NetColors.Cyan,
                        fontSize = 44.sp,
                        fontWeight = FontWeight.ExtraBold,
                        fontFamily = FontFamily.Monospace
                    )
                    Text(
                        text = String.format("已傳輸 %.2f MB • Link %d Mbps", totalMb, connected.linkSpeedMbps),
                        color = NetColors.Amber,
                        fontSize = 12.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = targetHost,
                    onValueChange = { targetHost = it },
                    label = { Text("伺服器 IP") },
                    singleLine = true,
                    modifier = Modifier.weight(1.6f)
                )
                OutlinedTextField(
                    value = targetPort,
                    onValueChange = { targetPort = it },
                    label = { Text("Port") },
                    singleLine = true,
                    modifier = Modifier.weight(0.8f)
                )
                OutlinedTextField(
                    value = durationSec,
                    onValueChange = { durationSec = it },
                    label = { Text("秒數") },
                    singleLine = true,
                    modifier = Modifier.weight(0.7f)
                )
            }

            Button(
                onClick = {
                    val port = targetPort.toIntOrNull() ?: 5201
                    val dur = (durationSec.toIntOrNull() ?: 10).coerceIn(3, 60)
                    scope.launch {
                        running = true
                        currentMbps = 0.0
                        totalMb = 0.0
                        logs.clear()
                        logs.add("連線 $targetHost:$port (TCP 壓測 ${dur}s)...")
                        val res = NetworkTools.runTcpThroughputTest(targetHost.trim(), port, dur) { sec, mbps, mb ->
                            currentMbps = mbps
                            totalMb = mb
                            logs.add(String.format("[%2ds] %.1f Mbps (累計 %.1f MB)", sec, mbps, mb))
                        }
                        res.onSuccess { (avg, mb) ->
                            currentMbps = avg
                            totalMb = mb
                            logs.add(String.format("✓ 完成！平均 %.2f Mbps，總傳輸 %.2f MB", avg, mb))
                        }.onFailure { err ->
                            logs.add("✗ 連線失敗: ${err.message}")
                            logs.add("提示：請在內網伺服器啟動 nc -lk -p $port >/dev/null 或 iperf3 -s")
                        }
                        running = false
                    }
                },
                enabled = !running,
                colors = ButtonDefaults.buttonColors(containerColor = NetColors.Cyan, contentColor = NetColors.Canvas),
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Icon(Icons.Default.NetworkCheck, null)
                Spacer(Modifier.width(8.dp))
                Text(if (running) "壓測進行中..." else "開始內網頻寬壓測", fontWeight = FontWeight.ExtraBold)
            }

            Surface(
                color = NetColors.Surface,
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, NetColors.Border),
                modifier = Modifier.weight(1f).fillMaxWidth()
            ) {
                LazyColumn(
                    modifier = Modifier.padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    items(logs) { line ->
                        Text(
                            text = line,
                            color = if (line.startsWith("✗")) NetColors.Fail else if (line.startsWith("✓")) NetColors.Pass else NetColors.TextPrimary,
                            fontSize = 12.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                }
            }
        }
    }
}
