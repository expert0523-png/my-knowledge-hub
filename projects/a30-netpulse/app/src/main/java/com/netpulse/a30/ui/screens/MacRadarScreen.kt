package com.netpulse.a30.ui.screens

import android.content.Context
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.netpulse.a30.data.ApInfo
import com.netpulse.a30.data.OuiLookup
import com.netpulse.a30.data.TrustStatus
import com.netpulse.a30.data.WifiMonitor
import com.netpulse.a30.ui.theme.*
import kotlinx.coroutines.delay

@Composable
fun MacRadarScreen(
    monitor: WifiMonitor,
    aps: List<ApInfo>,
    initialTargetBssid: String?,
    onBack: () -> Unit,
    onJumpHeatmapWithMac: (String) -> Unit
) {
    val context = LocalContext.current
    var trackSingleBssid by remember { mutableStateOf(true) }
    var targetMacQuery by remember {
        mutableStateOf(initialTargetBssid ?: aps.firstOrNull { it.isConnected }?.bssid ?: aps.firstOrNull()?.bssid ?: "")
    }
    var targetSsid by remember {
        mutableStateOf(aps.firstOrNull { it.bssid.equals(targetMacQuery, true) }?.ssid ?: aps.firstOrNull()?.ssid ?: "")
    }
    var soundEnabled by remember { mutableStateOf(false) }
    var vibrateEnabled by remember { mutableStateOf(true) }
    var showPickerDialog by remember { mutableStateOf(false) }
    var manualInput by remember { mutableStateOf(targetMacQuery) }
    val history = remember { mutableStateListOf<Int>() }
    val whitelist by monitor.whitelist.collectAsState()
    val rogueList by monitor.rogueList.collectAsState()

    // Resolve matched AP(s)
    val matchedAps = remember(aps, targetMacQuery, targetSsid, trackSingleBssid) {
        if (trackSingleBssid) {
            val q = OuiLookup.normalizeMac(targetMacQuery)
            if (q.isBlank()) listOfNotNull(aps.firstOrNull())
            else aps.filter { it.bssid.contains(q, ignoreCase = true) || it.bssid.replace(":", "").contains(q.replace(":", ""), ignoreCase = true) }
        } else {
            if (targetSsid.isBlank()) aps.take(1)
            else aps.filter { it.ssid.equals(targetSsid, ignoreCase = true) }
        }
    }
    val primaryAp = matchedAps.maxByOrNull { it.rssi }
    val currentRssi = primaryAp?.rssi ?: -100

    // Keep history updated every second
    LaunchedEffect(primaryAp?.bssid, currentRssi) {
        if (primaryAp != null) {
            history.add(currentRssi)
            if (history.size > 30) history.removeAt(0)
        }
    }

    // Geiger-counter beep & vibration loop
    DisposableEffect(Unit) {
        onDispose { }
    }
    LaunchedEffect(soundEnabled, vibrateEnabled, currentRssi, primaryAp != null) {
        if ((!soundEnabled && !vibrateEnabled) || primaryAp == null) return@LaunchedEffect
        val tone = try { ToneGenerator(AudioManager.STREAM_MUSIC, 80) } catch (_: Exception) { null }
        @Suppress("DEPRECATION")
        val vib = context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        try {
            while (soundEnabled || vibrateEnabled) {
                val r = currentRssi.coerceIn(-95, -30)
                // Closer signal = faster beep interval (180ms at -35dBm, 1300ms at -85dBm)
                val norm = ((r + 90).coerceIn(0, 60)) / 60f
                val intervalMs = (1300L - (norm * 1100f).toLong()).coerceIn(180L, 1400L)
                if (soundEnabled) {
                    val toneType = if (r >= -50) ToneGenerator.TONE_PROP_BEEP2 else ToneGenerator.TONE_PROP_BEEP
                    tone?.startTone(toneType, 60)
                }
                if (vibrateEnabled && vib != null) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vib.vibrate(VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE))
                    } else {
                        @Suppress("DEPRECATION")
                        vib.vibrate(40)
                    }
                }
                delay(intervalMs)
            }
        } finally {
            tone?.release()
        }
    }

    val peakRssi = history.maxOrNull() ?: currentRssi
    val trust = primaryAp?.let { monitor.getTrustStatus(it.bssid) } ?: TrustStatus.NEUTRAL

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(NetColors.Canvas)
            .navigationBarsPadding()
    ) {
        InstrumentTopBar(
            title = "MAC / AP 尋源雷達",
            subtitle = if (trackSingleBssid) "單一 BSSID 追蹤" else "同 SSID 全部 AP (${matchedAps.size})",
            onBack = onBack
        )

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 14.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Segmented Mode Toggle
            Surface(
                color = NetColors.Surface,
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, NetColors.Border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(modifier = Modifier.padding(4.dp)) {
                    SegmentTab(
                        text = "單一 BSSID",
                        selected = trackSingleBssid,
                        onClick = { trackSingleBssid = true },
                        modifier = Modifier.weight(1f)
                    )
                    SegmentTab(
                        text = "同 SSID 全部",
                        selected = !trackSingleBssid,
                        onClick = {
                            trackSingleBssid = false
                            if (primaryAp != null) targetSsid = primaryAp.ssid
                        },
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            // Target AP Identity Card
            Surface(
                color = NetColors.Surface,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(
                    1.dp,
                    if (trust == TrustStatus.ROGUE) NetColors.Fail else NetColors.Border
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = primaryAp?.ssid ?: "未偵測到目標 AP",
                            color = NetColors.TextPrimary,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        val (tLabel, tColor) = when (trust) {
                            TrustStatus.WHITELIST -> "白名單" to NetColors.Pass
                            TrustStatus.ROGUE -> "流氓 AP 警示" to NetColors.Fail
                            TrustStatus.NEUTRAL -> "未標記" to NetColors.TextSecondary
                        }
                        StatusPill(text = tLabel, color = tColor)
                    }
                    Spacer(Modifier.height(6.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = primaryAp?.bssid ?: targetMacQuery.ifBlank { "--:--:--:--:--:--" },
                                color = NetColors.Cyan,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace
                            )
                            Text(
                                text = if (primaryAp != null) "${primaryAp.vendor} • CH ${primaryAp.channel} • ${primaryAp.band} • ${primaryAp.widthMhz}MHz"
                                else "請點右側按鈕輸入 MAC 或從清單挑選",
                                color = NetColors.TextSecondary,
                                fontSize = 12.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                        OutlinedButton(
                            onClick = {
                                manualInput = targetMacQuery
                                showPickerDialog = true
                            },
                            border = BorderStroke(1.dp, NetColors.Cyan),
                            shape = RoundedCornerShape(8.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
                        ) {
                            Text("輸入 / 切換", color = NetColors.Cyan, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            // Primary Signal Homing Gauge (Hero)
            Surface(
                color = NetColors.Surface,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, NetColors.Border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    val col = if (primaryAp != null) rssiColor(currentRssi) else NetColors.TextMuted
                    Text(
                        text = if (primaryAp != null) "$currentRssi dBm" else "-- dBm",
                        color = col,
                        fontSize = 54.sp,
                        fontWeight = FontWeight.ExtraBold,
                        fontFamily = FontFamily.Monospace
                    )
                    Text(
                        text = if (primaryAp != null) rssiQualityLabel(currentRssi) else "目標訊號遺失，請移動位置或重新掃描",
                        color = col,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold
                    )

                    Spacer(Modifier.height(12.dp))

                    // Segmented LED Signal Meter (16 segments)
                    val filledSegments = if (primaryAp == null) 0
                    else (((currentRssi + 95).coerceIn(0, 65) / 65f) * 16f).toInt().coerceIn(1, 16)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        for (i in 1..16) {
                            val segColor = when {
                                i > filledSegments -> NetColors.SurfaceElevated
                                i <= 5 -> NetColors.Fail
                                i <= 10 -> NetColors.Amber
                                else -> NetColors.Pass
                            }
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(16.dp)
                                    .clip(RoundedCornerShape(3.dp))
                                    .background(segColor)
                            )
                        }
                    }

                    Spacer(Modifier.height(14.dp))

                    // Peak / Current header
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("30 秒即時訊號走勢", color = NetColors.TextSecondary, fontSize = 11.sp)
                        Text(
                            text = "Peak: $peakRssi dBm  |  Now: $currentRssi dBm",
                            color = NetColors.Amber,
                            fontSize = 11.sp,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Spacer(Modifier.height(6.dp))

                    // 30-Second Scrolling Signal Trend Chart
                    Canvas(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(120.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(NetColors.Canvas)
                    ) {
                        val w = size.width
                        val h = size.height
                        // Horizontal gridlines (-40, -60, -80)
                        listOf(0.2f, 0.5f, 0.8f).forEach { frac ->
                            drawLine(
                                color = NetColors.Border,
                                start = Offset(0f, h * frac),
                                end = Offset(w, h * frac),
                                strokeWidth = 1f
                            )
                        }
                        if (history.size >= 2) {
                            val path = Path()
                            val stepX = w / 29f
                            history.forEachIndexed { idx, r ->
                                val x = idx * stepX
                                val normY = ((r.coerceIn(-95, -30) + 95) / 65f)
                                val y = h - (normY * (h - 16f)) - 8f
                                if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
                            }
                            drawPath(path, color = NetColors.Cyan, style = Stroke(width = 3.5f))
                            val lastX = (history.size - 1) * stepX
                            val lastY = h - (((history.last().coerceIn(-95, -30) + 95) / 65f) * (h - 16f)) - 8f
                            drawCircle(color = NetColors.Amber, radius = 6f, center = Offset(lastX, lastY))
                        }
                    }
                }
            }

            // Audio & Haptic Feedback Controls + Rogue/Whitelist actions
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ToggleActionButton(
                    label = if (soundEnabled) "逼近音效 ON" else "逼近音效 OFF",
                    icon = Icons.Default.VolumeUp,
                    active = soundEnabled,
                    activeColor = NetColors.Cyan,
                    onClick = { soundEnabled = !soundEnabled },
                    modifier = Modifier.weight(1f)
                )
                ToggleActionButton(
                    label = if (vibrateEnabled) "震動提示 ON" else "震動提示 OFF",
                    icon = Icons.Default.Vibration,
                    active = vibrateEnabled,
                    activeColor = NetColors.Cyan,
                    onClick = { vibrateEnabled = !vibrateEnabled },
                    modifier = Modifier.weight(1f)
                )
            }

            if (primaryAp != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val isWl = whitelist.contains(primaryAp.bssid)
                    val isRg = rogueList.contains(primaryAp.bssid)
                    OutlinedButton(
                        onClick = { monitor.toggleWhitelist(primaryAp.bssid) },
                        border = BorderStroke(1.dp, if (isWl) NetColors.Pass else NetColors.BorderStrong),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.VerifiedUser, null, tint = NetColors.Pass, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(if (isWl) "已白名單" else "加入白名單", color = NetColors.Pass, fontSize = 12.sp)
                    }
                    OutlinedButton(
                        onClick = { monitor.toggleRogue(primaryAp.bssid) },
                        border = BorderStroke(1.dp, if (isRg) NetColors.Fail else NetColors.BorderStrong),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Warning, null, tint = NetColors.Fail, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(if (isRg) "已標記流氓" else "標記流氓 AP", color = NetColors.Fail, fontSize = 12.sp)
                    }
                }
            }
        }

        // Bottom Action Bar
        Surface(
            color = NetColors.Surface,
            border = BorderStroke(1.dp, NetColors.Border),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedButton(
                    onClick = { showPickerDialog = true },
                    border = BorderStroke(1.dp, NetColors.BorderStrong),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Text("AP 掃描清單", color = NetColors.TextPrimary, fontWeight = FontWeight.Bold)
                }
                Button(
                    onClick = {
                        primaryAp?.bssid?.let { onJumpHeatmapWithMac(it) }
                    },
                    enabled = primaryAp != null,
                    colors = ButtonDefaults.buttonColors(containerColor = NetColors.Cyan, contentColor = NetColors.Canvas),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1.2f).height(48.dp)
                ) {
                    Text("切換至熱力圖", fontWeight = FontWeight.ExtraBold)
                }
            }
        }
    }

    // Manual MAC input + AP Picker Dialog
    if (showPickerDialog) {
        AlertDialog(
            onDismissRequest = { showPickerDialog = false },
            containerColor = NetColors.Surface,
            title = { Text("輸入 MAC 或選擇目標 AP", color = NetColors.TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(modifier = Modifier.fillMaxWidth()) {
                    OutlinedTextField(
                        value = manualInput,
                        onValueChange = { manualInput = it },
                        label = { Text("完整 MAC 或末幾碼 (例: 90:E4)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    Button(
                        onClick = {
                            targetMacQuery = manualInput.trim()
                            history.clear()
                            showPickerDialog = false
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = NetColors.Cyan, contentColor = NetColors.Canvas),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("鎖定此 MAC 過濾", fontWeight = FontWeight.Bold)
                    }
                    Spacer(Modifier.height(10.dp))
                    Text("附近偵測到的 AP (${aps.size})", color = NetColors.TextSecondary, fontSize = 12.sp)
                    Spacer(Modifier.height(6.dp))
                    LazyColumn(modifier = Modifier.height(240.dp)) {
                        items(aps, key = { it.bssid }) { ap ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        targetMacQuery = ap.bssid
                                        targetSsid = ap.ssid
                                        history.clear()
                                        showPickerDialog = false
                                    }
                                    .padding(vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(ap.ssid, color = NetColors.TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text("${ap.bssid} • ${ap.vendor}", color = NetColors.TextSecondary, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
                                }
                                Text(
                                    text = "${ap.rssi} dBm",
                                    color = rssiColor(ap.rssi),
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace
                                )
                            }
                            HorizontalDivider(color = NetColors.Border)
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showPickerDialog = false }) {
                    Text("關閉", color = NetColors.TextSecondary)
                }
            }
        )
    }
}

@Composable
private fun SegmentTab(
    text: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        color = if (selected) NetColors.Cyan else Color.Transparent,
        shape = RoundedCornerShape(8.dp),
        modifier = modifier
            .height(38.dp)
            .clickable { onClick() }
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(
                text = text,
                color = if (selected) NetColors.Canvas else NetColors.TextSecondary,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

@Composable
private fun ToggleActionButton(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    active: Boolean,
    activeColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        color = if (active) activeColor.copy(alpha = 0.16f) else NetColors.Surface,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, if (active) activeColor else NetColors.Border),
        modifier = modifier
            .height(48.dp)
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier.fillMaxSize(),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(icon, null, tint = if (active) activeColor else NetColors.TextMuted, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(6.dp))
            Text(
                text = label,
                color = if (active) activeColor else NetColors.TextSecondary,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold
            )
        }
    }
}
