package com.netpulse.a30.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Radar
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.netpulse.a30.data.ConnectedWifiState
import com.netpulse.a30.data.LanHost
import com.netpulse.a30.data.NetworkTools
import com.netpulse.a30.ui.theme.InstrumentTopBar
import com.netpulse.a30.ui.theme.NetColors
import com.netpulse.a30.ui.theme.StatusPill
import kotlinx.coroutines.launch

@Composable
fun LanScannerScreen(
    connected: ConnectedWifiState,
    onBack: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var scanning by remember { mutableStateOf(false) }
    var progressDone by remember { mutableIntStateOf(0) }
    var progressTotal by remember { mutableIntStateOf(254) }
    val hosts = remember { mutableStateListOf<LanHost>() }

    fun startScan() {
        if (scanning || connected.localIp == "--") return
        scope.launch {
            scanning = true
            hosts.clear()
            progressDone = 0
            NetworkTools.scanSubnet(
                localIp = connected.localIp,
                onProgress = { d, t ->
                    progressDone = d
                    progressTotal = t
                },
                onHostFound = { h ->
                    hosts.add(h)
                    hosts.sortBy { it.ip.substringAfterLast('.').toIntOrNull() ?: 999 }
                }
            )
            scanning = false
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(NetColors.Canvas)
            .navigationBarsPadding()
    ) {
        InstrumentTopBar(
            title = "區網與 Port 掃描",
            subtitle = "網段 ${connected.localIp.substringBeforeLast('.', "--")}.0/24 • 存活 ${hosts.size} 台",
            onBack = onBack
        )

        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Button(
                onClick = { startScan() },
                enabled = !scanning && connected.localIp != "--",
                colors = ButtonDefaults.buttonColors(containerColor = NetColors.Cyan, contentColor = NetColors.Canvas),
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Icon(Icons.Default.Radar, null)
                Spacer(Modifier.width(8.dp))
                Text(
                    text = if (scanning) "掃描中... ($progressDone / $progressTotal)" else "開始掃描同網段裝置與常用 Port",
                    fontWeight = FontWeight.ExtraBold
                )
            }
            if (scanning) {
                LinearProgressIndicator(
                    progress = { (progressDone.toFloat() / progressTotal.coerceAtLeast(1)).coerceIn(0f, 1f) },
                    color = NetColors.Cyan,
                    trackColor = NetColors.SurfaceElevated,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        LazyColumn(
            modifier = Modifier.weight(1f).padding(horizontal = 14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            contentPadding = PaddingValues(bottom = 16.dp)
        ) {
            items(hosts, key = { it.ip }) { host ->
                Surface(
                    color = NetColors.Surface,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, if (host.ip == connected.gatewayIp) NetColors.Amber else NetColors.Border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = host.ip,
                                    color = NetColors.Cyan,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace
                                )
                                if (host.ip == connected.gatewayIp) {
                                    Spacer(Modifier.width(6.dp))
                                    StatusPill("GATEWAY", NetColors.Amber)
                                }
                                if (host.ip == connected.localIp) {
                                    Spacer(Modifier.width(6.dp))
                                    StatusPill("本機 A30", NetColors.Pass)
                                }
                            }
                            Text(
                                text = "${host.latencyMs} ms",
                                color = NetColors.Pass,
                                fontSize = 12.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                        if (host.hostname.isNotBlank()) {
                            Text(host.hostname, color = NetColors.TextSecondary, fontSize = 12.sp)
                        }
                        if (host.openPorts.isNotEmpty()) {
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "開放 Port: ${host.openPorts.joinToString(", ")}",
                                color = NetColors.Amber,
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    }
                }
            }
        }
    }
}
