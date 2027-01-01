package com.officepaper.a30.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.officepaper.a30.data.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.*

data class PaperPalette(
    val canvas: Color,
    val surface: Color,
    val border: Color,
    val inkPrimary: Color,
    val inkSecondary: Color,
    val inkMuted: Color,
    val tagBg: Color
)

private val NightEInkPalette = PaperPalette(
    canvas = Color(0xFF0B0D10),
    surface = Color(0xFF13171D),
    border = Color(0xFF27303D),
    inkPrimary = Color(0xFFE8E6E1),
    inkSecondary = Color(0xFF94A3B8),
    inkMuted = Color(0xFF64748B),
    tagBg = Color(0xFF1C232E)
)

private val WarmPaperPalette = PaperPalette(
    canvas = Color(0xFFF4F1EA),
    surface = Color(0xFFECE8DF),
    border = Color(0xFFC8C3B8),
    inkPrimary = Color(0xFF141414),
    inkSecondary = Color(0xFF4A4A46),
    inkMuted = Color(0xFF7A766C),
    tagBg = Color(0xFFE2DDD1)
)

@Composable
fun OfficePaperScreen(
    store: DeskStore,
    config: DeskConfig,
    onConfigChange: (DeskConfig) -> Unit,
    onSwitchNetPulse: () -> Unit
) {
    val palette = if (config.darkMode) NightEInkPalette else WarmPaperPalette
    val scope = rememberCoroutineScope()

    var now by remember { mutableStateOf(Date()) }
    var events by remember { mutableStateOf(store.defaultDemoEvents()) }
    var memos by remember { mutableStateOf(store.loadLocalMemos()) }
    var syncStatus by remember { mutableStateOf("本機 / Demo 模式") }
    var market by remember { mutableStateOf(MarketSnapshot()) }
    var pixelShiftIndex by remember { mutableIntStateOf(0) }

    var showSettings by remember { mutableStateOf(false) }
    var showAddMemo by remember { mutableStateOf(false) }
    var newMemoText by remember { mutableStateOf("") }

    // Clock tick every 15 seconds + AMOLED burn-in pixel shift every 3 minutes
    LaunchedEffect(Unit) {
        var ticks = 0
        while (true) {
            now = Date()
            if (ticks % 12 == 0) {
                pixelShiftIndex = (pixelShiftIndex + 1) % 5
            }
            ticks++
            delay(15_000L)
        }
    }

    // Quiet 3-minute Market Ticker refresh
    LaunchedEffect(config.stockCodes) {
        while (true) {
            market = MarketRepository.fetchAll(config.stockCodes)
            delay(180_000L)
        }
    }

    // Optional MingHub / TreeCal Firestore sync
    LaunchedEffect(config.firebaseProjectId, config.firebaseCalendarId) {
        if (config.firebaseProjectId.isNotBlank() && config.firebaseCalendarId.isNotBlank()) {
            while (true) {
                val res = store.syncTreeCalFirestore(config.firebaseProjectId, config.firebaseCalendarId)
                res.onSuccess { (ev, mm) ->
                    if (ev.isNotEmpty()) events = ev
                    if (mm.isNotEmpty()) memos = mm
                    syncStatus = "TreeCal 已同步"
                }.onFailure {
                    syncStatus = "TreeCal 同步需登入/權限"
                }
                delay(300_000L)
            }
        } else {
            syncStatus = "本機 / Demo 模式"
        }
    }

    // Subtle AMOLED burn-in pixel shift (±3dp)
    val shiftX = when (pixelShiftIndex) { 1 -> 2.dp; 2 -> (-2).dp; 3 -> 3.dp; 4 -> (-3).dp; else -> 0.dp }
    val shiftY = when (pixelShiftIndex) { 1 -> 2.dp; 2 -> 2.dp; 3 -> (-2).dp; 4 -> (-2).dp; else -> 0.dp }

    val cal = remember(now) { Calendar.getInstance().apply { time = now } }
    val dayStr = remember(now) { SimpleDateFormat("dd", Locale.getDefault()).format(now) }
    val ymStr = remember(now) { SimpleDateFormat("yyyy年M月", Locale.getDefault()).format(now) }
    val clockStr = remember(now) { SimpleDateFormat("HH:mm", Locale.getDefault()).format(now) }
    val weekdayStr = remember(now) { TaiwanLunar.formatWeekday(cal) }
    val lunarStr = remember(now) { TaiwanLunar.formatLunarDate(now) }
    val isOfficeOn = remember(now, config) { store.isWithinOfficeHours(config, cal) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(palette.canvas)
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        // Main scrollable e-paper canvas with subtle burn-in pixel shift
        Column(
            modifier = Modifier
                .weight(1f)
                .offset(x = shiftX, y = shiftY)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // 1. Editorial Date & Clock Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = dayStr,
                        color = palette.inkPrimary,
                        fontSize = 56.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Serif,
                        lineHeight = 56.sp
                    )
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text(
                            text = "$ymStr • $weekdayStr",
                            color = palette.inkPrimary,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Spacer(Modifier.height(3.dp))
                        Text(
                            text = lunarStr,
                            color = palette.inkSecondary,
                            fontSize = 13.sp
                        )
                    }
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        text = clockStr,
                        color = palette.inkPrimary,
                        fontSize = 28.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                    Text(
                        text = "$syncStatus ${if (isOfficeOn) "• 常亮" else "• 休眠時段"}",
                        color = palette.inkMuted,
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }

            HorizontalDivider(thickness = 1.5.dp, color = palette.inkPrimary.copy(alpha = 0.7f))

            // 2. Schedule & Agenda Section
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SectionHeader("今日與近期行程", Icons.Default.CalendarToday, palette)
                events.forEach { ev ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = ev.timeLabel,
                            color = palette.inkSecondary,
                            fontSize = 13.sp,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.width(84.dp)
                        )
                        Text(
                            text = ev.title,
                            color = palette.inkPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Spacer(Modifier.width(6.dp))
                        Surface(
                            color = palette.tagBg,
                            shape = RoundedCornerShape(4.dp),
                            border = BorderStroke(1.dp, palette.border)
                        ) {
                            Text(
                                text = ev.tag,
                                color = palette.inkSecondary,
                                fontSize = 10.sp,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                    HorizontalDivider(thickness = 0.6.dp, color = palette.border)
                }
            }

            // 3. Pinned Keep Memos Section
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    SectionHeader("Keep 便條清單", Icons.Default.CheckBox, palette)
                    Text(
                        text = "+ 新增",
                        color = palette.inkSecondary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .clickable { showAddMemo = true }
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
                memos.forEach { memo ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                val updated = memos.map {
                                    if (it.id == memo.id) it.copy(done = !it.done) else it
                                }
                                memos = updated
                                store.saveLocalMemos(updated)
                            }
                            .padding(vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = if (memo.done) Icons.Default.CheckBox else Icons.Default.CheckBoxOutlineBlank,
                            contentDescription = null,
                            tint = if (memo.done) palette.inkMuted else palette.inkPrimary,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(10.dp))
                        Text(
                            text = memo.title,
                            color = if (memo.done) palette.inkMuted else palette.inkPrimary,
                            fontSize = 14.sp,
                            textDecoration = if (memo.done) TextDecoration.LineThrough else TextDecoration.None,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            HorizontalDivider(thickness = 1.dp, color = palette.border)

            // 4. Stealth Office Market Ticker (大盤, 2330, 0050 + USD/JPY)
            Surface(
                color = palette.surface,
                shape = RoundedCornerShape(8.dp),
                border = BorderStroke(1.dp, palette.border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        SectionHeader("行情看板", Icons.Default.TrendingUp, palette)
                        Text(
                            text = "${market.updatedAt} 更新 • 3m",
                            color = palette.inkMuted,
                            fontSize = 11.sp,
                            fontFamily = FontFamily.Monospace,
                            modifier = Modifier.clickable {
                                scope.launch { market = MarketRepository.fetchAll(config.stockCodes) }
                            }
                        )
                    }

                    if (market.stocks.isEmpty()) {
                        Text("讀取台股行情中...", color = palette.inkMuted, fontSize = 12.sp, fontFamily = FontFamily.Monospace)
                    } else {
                        market.stocks.forEach { q ->
                            val pct = q.changePercent
                            val isUp = (pct ?: 0.0) >= 0.0
                            val deltaColor = when {
                                pct == null -> palette.inkMuted
                                config.stealthTicker -> palette.inkPrimary
                                isUp -> Color(0xFFEF4444) // Taiwan Red Up
                                else -> Color(0xFF22C55E) // Taiwan Green Down
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "${q.code} ${q.name}",
                                    color = palette.inkPrimary,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.weight(1.2f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = q.price?.let { String.format(Locale.US, "%,.2f", it) } ?: "--",
                                    color = palette.inkPrimary,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    modifier = Modifier.width(88.dp)
                                )
                                Text(
                                    text = pct?.let {
                                        val tri = if (it >= 0) "▲" else "▼"
                                        String.format(Locale.US, "%s %+.2f%%", tri, it)
                                    } ?: "--",
                                    color = deltaColor,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace
                                )
                            }
                        }
                    }

                    HorizontalDivider(thickness = 0.8.dp, color = palette.border)

                    // 2-Column FX Strip
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        market.fx.forEach { fx ->
                            val digits = if (fx.pair.startsWith("JPY")) "%.4f" else "%.2f"
                            Text(
                                text = "${fx.pair}  ${fx.rate?.let { String.format(Locale.US, digits, it) } ?: "--"}",
                                color = palette.inkSecondary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    }
                }
            }
        }

        // 5. Minimal Bottom Control Bar
        HorizontalDivider(thickness = 1.dp, color = palette.border)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(palette.surface)
                .padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            FooterButton(
                label = if (config.darkMode) "暖白紙感" else "暗黑墨水",
                icon = if (config.darkMode) Icons.Default.LightMode else Icons.Default.DarkMode,
                palette = palette,
                onClick = {
                    val next = config.copy(darkMode = !config.darkMode)
                    store.saveConfig(next)
                    onConfigChange(next)
                },
                modifier = Modifier.weight(1f)
            )
            FooterButton(
                label = "設定",
                icon = Icons.Default.Tune,
                palette = palette,
                onClick = { showSettings = true },
                modifier = Modifier.weight(0.8f)
            )
            FooterButton(
                label = "切換 NETPULSE",
                icon = Icons.Default.Radar,
                palette = palette,
                emphasize = true,
                onClick = onSwitchNetPulse,
                modifier = Modifier.weight(1.3f)
            )
        }
    }

    // Add Memo Dialog
    if (showAddMemo) {
        AlertDialog(
            onDismissRequest = { showAddMemo = false },
            containerColor = palette.surface,
            title = { Text("新增便條待辦", color = palette.inkPrimary, fontWeight = FontWeight.Bold) },
            text = {
                OutlinedTextField(
                    value = newMemoText,
                    onValueChange = { newMemoText = it },
                    label = { Text("便條內容") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    if (newMemoText.isNotBlank()) {
                        val updated = listOf(DeskMemo(UUID.randomUUID().toString(), newMemoText.trim(), false)) + memos
                        memos = updated
                        store.saveLocalMemos(updated)
                        newMemoText = ""
                    }
                    showAddMemo = false
                }) { Text("加入", color = palette.inkPrimary, fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { showAddMemo = false }) { Text("取消", color = palette.inkSecondary) }
            }
        )
    }

    // Settings Dialog (Stocks, Stealth Color Toggle, Office Schedule, MingHub Firestore Sync)
    if (showSettings) {
        var stocksInput by remember { mutableStateOf(config.stockCodes.joinToString(", ")) }
        var stealth by remember { mutableStateOf(config.stealthTicker) }
        var fbProject by remember { mutableStateOf(config.firebaseProjectId) }
        var fbCal by remember { mutableStateOf(config.firebaseCalendarId) }
        var startH by remember { mutableStateOf(config.officeStartHour.toString()) }
        var endH by remember { mutableStateOf(config.officeEndHour.toString()) }

        AlertDialog(
            onDismissRequest = { showSettings = false },
            containerColor = palette.surface,
            title = { Text("OfficePaper 設定", color = palette.inkPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = stocksInput,
                        onValueChange = { stocksInput = it },
                        label = { Text("自選代號 (逗號分隔，如 ^TWII, 2330, 0050)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("上班低調單色行情（關閉則紅漲綠跌）", color = palette.inkPrimary, fontSize = 12.sp, modifier = Modifier.weight(1f))
                        Switch(checked = stealth, onCheckedChange = { stealth = it })
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = startH,
                            onValueChange = { startH = it },
                            label = { Text("常亮開始(時)") },
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = endH,
                            onValueChange = { endH = it },
                            label = { Text("常亮結束(時)") },
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    OutlinedTextField(
                        value = fbProject,
                        onValueChange = { fbProject = it },
                        label = { Text("MingHub Firebase Project ID (選填)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = fbCal,
                        onValueChange = { fbCal = it },
                        label = { Text("TreeCal Calendar ID (選填)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    val parsedCodes = stocksInput.split(",").map { it.trim() }.filter { it.isNotBlank() }
                    val next = config.copy(
                        stockCodes = if (parsedCodes.isEmpty()) listOf("^TWII", "2330", "0050") else parsedCodes,
                        stealthTicker = stealth,
                        officeStartHour = (startH.toIntOrNull() ?: 8).coerceIn(0, 23),
                        officeEndHour = (endH.toIntOrNull() ?: 18).coerceIn(0, 23),
                        firebaseProjectId = fbProject.trim(),
                        firebaseCalendarId = fbCal.trim()
                    )
                    store.saveConfig(next)
                    onConfigChange(next)
                    showSettings = false
                }) { Text("儲存", color = palette.inkPrimary, fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { showSettings = false }) { Text("取消", color = palette.inkSecondary) }
            }
        )
    }
}

@Composable
private fun SectionHeader(
    title: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    palette: PaperPalette
) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, null, tint = palette.inkSecondary, modifier = Modifier.size(14.dp))
        Spacer(Modifier.width(6.dp))
        Text(
            text = title,
            color = palette.inkSecondary,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 0.6.sp
        )
    }
}

@Composable
private fun FooterButton(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    palette: PaperPalette,
    emphasize: Boolean = false,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        color = if (emphasize) palette.inkPrimary else palette.canvas,
        shape = RoundedCornerShape(8.dp),
        border = BorderStroke(1.dp, if (emphasize) palette.inkPrimary else palette.border),
        modifier = modifier
            .height(42.dp)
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
                tint = if (emphasize) palette.canvas else palette.inkPrimary,
                modifier = Modifier.size(16.dp)
            )
            Spacer(Modifier.width(5.dp))
            Text(
                text = label,
                color = if (emphasize) palette.canvas else palette.inkPrimary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1
            )
        }
    }
}
