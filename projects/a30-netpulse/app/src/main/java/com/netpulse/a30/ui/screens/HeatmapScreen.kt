package com.netpulse.a30.ui.screens

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas as AndroidCanvas
import android.graphics.Color as AndroidColor
import android.graphics.Paint
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import com.netpulse.a30.data.ApInfo
import com.netpulse.a30.data.ConnectedWifiState
import com.netpulse.a30.ui.theme.InstrumentTopBar
import com.netpulse.a30.ui.theme.NetColors
import com.netpulse.a30.ui.theme.rssiColor
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.*
import kotlin.math.hypot
import kotlin.math.pow

data class SurveyPoint(
    val id: Int,
    val normX: Float, // 0f..1f on floor plan
    val normY: Float, // 0f..1f on floor plan
    val timestamp: String,
    val connectedBssid: String,
    val connectedRssi: Int,
    val readings: List<ApInfo>
)

enum class HeatmapLayer(val label: String) {
    OVERALL("整體覆蓋"),
    SSID("指定 SSID"),
    SINGLE_MAC("單一 MAC"),
    BAND_5G("5GHz"),
    BAND_24G("2.4GHz")
}

@Composable
fun HeatmapScreen(
    connected: ConnectedWifiState,
    aps: List<ApInfo>,
    initialTargetMac: String?,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    var floorPlanBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var projectTitle by remember { mutableStateOf("未命名平面圖 (點擊匯入或直接採樣)") }
    var selectedLayer by remember {
        mutableStateOf(if (!initialTargetMac.isNullOrBlank()) HeatmapLayer.SINGLE_MAC else HeatmapLayer.OVERALL)
    }
    var filterSsid by remember { mutableStateOf(connected.ssid.takeIf { it != "未連線" } ?: aps.firstOrNull()?.ssid ?: "") }
    var filterMac by remember { mutableStateOf(initialTargetMac ?: connected.bssid.takeIf { it != "--:--:--:--:--:--" } ?: aps.firstOrNull()?.bssid ?: "") }
    var markDeadZones by remember { mutableStateOf(true) }
    val points = remember { mutableStateListOf<SurveyPoint>() }

    // Pan & Zoom state
    var scale by remember { mutableFloatStateOf(1f) }
    var offset by remember { mutableStateOf(Offset.Zero) }
    var canvasSize by remember { mutableStateOf(IntSize.Zero) }
    var cursorNorm by remember { mutableStateOf(Offset(0.5f, 0.5f)) }

    // Camera capture URI
    var pendingCameraFile by remember { mutableStateOf<File?>(null) }
    var showImportSheet by remember { mutableStateOf(false) }

    val galleryLauncher = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) {
            try {
                context.contentResolver.openInputStream(uri)?.use { stream ->
                    val bmp = BitmapFactory.decodeStream(stream)
                    if (bmp != null) {
                        floorPlanBitmap = downscaleBitmap(bmp, 1400)
                        projectTitle = "已匯入平面圖"
                        scale = 1f
                        offset = Offset.Zero
                    }
                }
            } catch (e: Exception) {
                Toast.makeText(context, "無法讀取圖片: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    val cameraLauncher = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        if (ok && pendingCameraFile != null && pendingCameraFile!!.exists()) {
            val bmp = BitmapFactory.decodeFile(pendingCameraFile!!.absolutePath)
            if (bmp != null) {
                floorPlanBitmap = downscaleBitmap(bmp, 1400)
                projectTitle = "現場拍攝平面圖"
                scale = 1f
                offset = Offset.Zero
            }
        }
    }

    fun rssiForPoint(pt: SurveyPoint): Int {
        val list = pt.readings
        if (list.isEmpty()) return pt.connectedRssi
        return when (selectedLayer) {
            HeatmapLayer.OVERALL -> list.maxOfOrNull { it.rssi } ?: pt.connectedRssi
            HeatmapLayer.SSID -> list.filter { it.ssid.equals(filterSsid, true) }.maxOfOrNull { it.rssi } ?: -95
            HeatmapLayer.SINGLE_MAC -> list.firstOrNull { it.bssid.equals(filterMac, true) }?.rssi ?: -95
            HeatmapLayer.BAND_5G -> list.filter { it.band == "5GHz" }.maxOfOrNull { it.rssi } ?: -95
            HeatmapLayer.BAND_24G -> list.filter { it.band == "2.4GHz" }.maxOfOrNull { it.rssi } ?: -95
        }
    }

    // Recompute smooth IDW heatmap bitmap whenever points or layer changes
    val heatmapOverlay by remember(points.size, selectedLayer, filterSsid, filterMac) {
        derivedStateOf {
            if (points.isEmpty()) null
            else renderIdwHeatmap(
                width = 160,
                height = 200,
                points = points.map { Triple(it.normX, it.normY, rssiForPoint(it)) }
            )
        }
    }

    fun addSampleAt(nx: Float, ny: Float) {
        val timeFmt = SimpleDateFormat("HH:mm:ss", Locale.getDefault())
        val nextId = (points.maxOfOrNull { it.id } ?: 0) + 1
        points.add(
            SurveyPoint(
                id = nextId,
                normX = nx.coerceIn(0.02f, 0.98f),
                normY = ny.coerceIn(0.02f, 0.98f),
                timestamp = timeFmt.format(Date()),
                connectedBssid = connected.bssid,
                connectedRssi = connected.rssi,
                readings = aps.toList()
            )
        )
    }

    fun exportReport() {
        if (points.isEmpty()) {
            Toast.makeText(context, "請至少先採樣 1 個測點再匯出報告", Toast.LENGTH_SHORT).show()
            return
        }
        try {
            val exportDir = File(context.cacheDir, "exports").apply { mkdirs() }
            val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.getDefault()).format(Date())
            val pngFile = File(exportDir, "NetPulse_Heatmap_$stamp.png")
            val htmlFile = File(exportDir, "NetPulse_Report_$stamp.html")

            // Render composite PNG (floor plan + heatmap + numbered points)
            val baseW = floorPlanBitmap?.width ?: 1000
            val baseH = floorPlanBitmap?.height ?: 1200
            val outBmp = Bitmap.createBitmap(baseW, baseH, Bitmap.Config.ARGB_8888)
            val c = AndroidCanvas(outBmp)
            if (floorPlanBitmap != null) {
                c.drawBitmap(floorPlanBitmap!!, 0f, 0f, null)
            } else {
                drawBlueprintGrid(c, baseW, baseH)
            }
            heatmapOverlay?.let { hm ->
                val scaledHm = Bitmap.createScaledBitmap(hm, baseW, baseH, true)
                c.drawBitmap(scaledHm, 0f, 0f, Paint().apply { alpha = 185 })
            }
            val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG)
            val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = AndroidColor.WHITE
                textSize = (baseW * 0.024f).coerceAtLeast(22f)
                textAlign = Paint.Align.CENTER
                isFakeBoldText = true
            }
            points.forEach { pt ->
                val px = pt.normX * baseW
                val py = pt.normY * baseH
                val r = rssiForPoint(pt)
                dotPaint.color = when {
                    r >= -55 -> AndroidColor.rgb(34, 197, 94)
                    r >= -70 -> AndroidColor.rgb(251, 191, 36)
                    else -> AndroidColor.rgb(244, 63, 94)
                }
                c.drawCircle(px, py, baseW * 0.022f, dotPaint)
                c.drawText(pt.id.toString(), px, py + textPaint.textSize * 0.35f, textPaint)
            }
            FileOutputStream(pngFile).use { outBmp.compress(Bitmap.CompressFormat.PNG, 95, it) }

            // Write single-page HTML report
            val rows = points.joinToString("\n") { pt ->
                val r = rssiForPoint(pt)
                val status = if (r < -70) "<span style='color:#f43f5e;font-weight:bold'>弱訊號死角</span>" else "正常"
                "<tr><td>#${pt.id}</td><td>${pt.timestamp}</td><td>${r} dBm</td><td>${pt.readings.size} APs</td><td>$status</td></tr>"
            }
            val html = """
                <!DOCTYPE html>
                <html lang="zh-Hant"><head><meta charset="utf-8"><title>NETPULSE A30 巡檢報告</title>
                <style>body{font-family:sans-serif;background:#090E14;color:#F1F5F9;padding:24px}
                table{width:100%;border-collapse:collapse;margin-top:16px}
                th,td{border:1px solid #1E2B3A;padding:8px;text-align:left}th{background:#111822;color:#00D4FF}</style>
                </head><body>
                <h1>NETPULSE A30 — Wi-Fi 平面圖巡檢報告</h1>
                <p>時間：$stamp ｜ 圖層：${selectedLayer.label} ｜ 總測點：${points.size}</p>
                <table><thead><tr><th>點位</th><th>時間</th><th>訊號 (dBm)</th><th>掃描 AP 數</th><th>狀態</th></tr></thead>
                <tbody>$rows</tbody></table>
                </body></html>
            """.trimIndent()
            htmlFile.writeText(html)

            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", pngFile)
            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                type = "image/png"
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_SUBJECT, "NETPULSE A30 熱力圖報告 ($stamp)")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(Intent.createChooser(shareIntent, "匯出分享熱力圖 PNG"))
            Toast.makeText(context, "已產出 PNG 與 HTML 報告 (${points.size} 測點)", Toast.LENGTH_LONG).show()
        } catch (e: Exception) {
            Toast.makeText(context, "匯出失敗: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(NetColors.Canvas)
            .navigationBarsPadding()
    ) {
        InstrumentTopBar(
            title = "平面圖熱力圖",
            subtitle = "$projectTitle • ${points.size} 個測點",
            onBack = onBack,
            actions = {
                IconButton(onClick = { showImportSheet = true }) {
                    Icon(Icons.Default.AddPhotoAlternate, "匯入/拍平面圖", tint = NetColors.Cyan)
                }
                IconButton(onClick = { exportReport() }) {
                    Icon(Icons.Default.IosShare, "匯出報告", tint = NetColors.Amber)
                }
            }
        )

        // Filter & Layer Selector Strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            HeatmapLayer.entries.forEach { layer ->
                val sel = selectedLayer == layer
                val label = when (layer) {
                    HeatmapLayer.SSID -> if (filterSsid.isNotBlank()) "SSID: $filterSsid" else layer.label
                    HeatmapLayer.SINGLE_MAC -> if (filterMac.length >= 5) "MAC: ..${filterMac.takeLast(5)}" else layer.label
                    else -> layer.label
                }
                Surface(
                    color = if (sel) NetColors.Cyan else NetColors.Surface,
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, if (sel) NetColors.Cyan else NetColors.Border),
                    modifier = Modifier.clickable { selectedLayer = layer }
                ) {
                    Text(
                        text = label,
                        color = if (sel) NetColors.Canvas else NetColors.TextSecondary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }
            }
        }

        // Interactive Floor Plan Heatmap Canvas (Hero)
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 12.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(NetColors.Surface)
                .onSizeChanged { canvasSize = it }
                .pointerInput(Unit) {
                    detectTransformGestures { _, pan, zoom, _ ->
                        scale = (scale * zoom).coerceIn(1f, 4f)
                        offset = if (scale > 1f) offset + pan else Offset.Zero
                    }
                }
                .pointerInput(aps, connected) {
                    detectTapGestures { tap ->
                        if (canvasSize.width > 0 && canvasSize.height > 0) {
                            val nx = (tap.x / canvasSize.width.toFloat()).coerceIn(0.02f, 0.98f)
                            val ny = (tap.y / canvasSize.height.toFloat()).coerceIn(0.02f, 0.98f)
                            cursorNorm = Offset(nx, ny)
                            addSampleAt(nx, ny)
                        }
                    }
                }
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer(
                        scaleX = scale,
                        scaleY = scale,
                        translationX = offset.x,
                        translationY = offset.y
                    )
            ) {
                // Base Floor Plan or Blueprint Grid
                if (floorPlanBitmap != null) {
                    Image(
                        bitmap = floorPlanBitmap!!.asImageBitmap(),
                        contentDescription = "平面圖",
                        contentScale = ContentScale.FillBounds,
                        modifier = Modifier.fillMaxSize()
                    )
                } else {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val step = 48f
                        var x = 0f
                        while (x < size.width) {
                            drawLine(NetColors.Border, Offset(x, 0f), Offset(x, size.height), 1f)
                            x += step
                        }
                        var y = 0f
                        while (y < size.height) {
                            drawLine(NetColors.Border, Offset(0f, y), Offset(size.width, y), 1f)
                            y += step
                        }
                        // Sample room outlines
                        drawRect(
                            color = NetColors.BorderStrong,
                            topLeft = Offset(size.width * 0.08f, size.height * 0.08f),
                            size = androidx.compose.ui.geometry.Size(size.width * 0.84f, size.height * 0.84f),
                            style = androidx.compose.ui.graphics.drawscope.Stroke(width = 3f)
                        )
                        drawLine(
                            NetColors.BorderStrong,
                            Offset(size.width * 0.08f, size.height * 0.48f),
                            Offset(size.width * 0.92f, size.height * 0.48f),
                            strokeWidth = 2.5f
                        )
                        drawLine(
                            NetColors.BorderStrong,
                            Offset(size.width * 0.50f, size.height * 0.08f),
                            Offset(size.width * 0.50f, size.height * 0.92f),
                            strokeWidth = 2.5f
                        )
                    }
                }

                // Translucent IDW Thermal Heatmap Overlay
                heatmapOverlay?.let { hm ->
                    Image(
                        bitmap = hm.asImageBitmap(),
                        contentDescription = "熱力圖層",
                        contentScale = ContentScale.FillBounds,
                        alpha = 0.62f,
                        modifier = Modifier.fillMaxSize()
                    )
                }

                // Sample Point Markers
                Canvas(modifier = Modifier.fillMaxSize()) {
                    points.forEach { pt ->
                        val px = pt.normX * size.width
                        val py = pt.normY * size.height
                        val r = rssiForPoint(pt)
                        val col = rssiColor(r)
                        if (markDeadZones && r < -70) {
                            drawCircle(NetColors.Fail.copy(alpha = 0.25f), radius = 34f, center = Offset(px, py))
                        }
                        drawCircle(NetColors.Canvas, radius = 16f, center = Offset(px, py))
                        drawCircle(col, radius = 12f, center = Offset(px, py))
                    }
                }
            }

            // Hint overlay when empty
            if (points.isEmpty()) {
                Surface(
                    color = NetColors.Canvas.copy(alpha = 0.82f),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, NetColors.Cyan),
                    modifier = Modifier.align(Alignment.Center).padding(20.dp)
                ) {
                    Text(
                        text = "直接點擊平面圖任意位置\n即可開始走點採樣並即時繪製熱力圖",
                        color = NetColors.TextPrimary,
                        fontSize = 13.sp,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }

            // Live Current-Location Crosshair Badge (Top-Left)
            Surface(
                color = NetColors.Canvas.copy(alpha = 0.86f),
                shape = RoundedCornerShape(8.dp),
                border = BorderStroke(1.dp, NetColors.Cyan),
                modifier = Modifier.align(Alignment.TopStart).padding(8.dp)
            ) {
                Text(
                    text = "${connected.rssi} dBm • CH ${connected.channel}",
                    color = rssiColor(connected.rssi),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                )
            }

            // Compact dBm Color Legend (Bottom-Right)
            Surface(
                color = NetColors.Canvas.copy(alpha = 0.86f),
                shape = RoundedCornerShape(8.dp),
                border = BorderStroke(1.dp, NetColors.Border),
                modifier = Modifier.align(Alignment.BottomEnd).padding(8.dp)
            ) {
                Column(modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)) {
                    Box(
                        modifier = Modifier
                            .width(108.dp)
                            .height(8.dp)
                            .clip(CircleShape)
                            .background(
                                Brush.horizontalGradient(
                                    listOf(NetColors.Pass, NetColors.Warn, NetColors.Fail)
                                )
                            )
                    )
                    Spacer(Modifier.height(2.dp))
                    Row(
                        modifier = Modifier.width(108.dp),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("-35", color = NetColors.Pass, fontSize = 9.sp, fontFamily = FontFamily.Monospace)
                        Text("-65", color = NetColors.Warn, fontSize = 9.sp, fontFamily = FontFamily.Monospace)
                        Text("-85 dBm", color = NetColors.Fail, fontSize = 9.sp, fontFamily = FontFamily.Monospace)
                    }
                }
            }
        }

        // Live Sampling Status Strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = "偵測 ${aps.size} APs • ${connected.bssid.takeLast(8)}",
                color = NetColors.TextSecondary,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("標記死角", color = NetColors.TextSecondary, fontSize = 11.sp)
                Spacer(Modifier.width(4.dp))
                Switch(
                    checked = markDeadZones,
                    onCheckedChange = { markDeadZones = it },
                    modifier = Modifier.height(28.dp)
                )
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
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = { if (points.isNotEmpty()) points.removeAt(points.lastIndex) },
                    enabled = points.isNotEmpty(),
                    border = BorderStroke(1.dp, NetColors.BorderStrong),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(0.9f).height(48.dp),
                    contentPadding = PaddingValues(horizontal = 6.dp)
                ) {
                    Text("撤銷一點", color = NetColors.TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
                Button(
                    onClick = { addSampleAt(cursorNorm.x, cursorNorm.y) },
                    colors = ButtonDefaults.buttonColors(containerColor = NetColors.Cyan, contentColor = NetColors.Canvas),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1.3f).height(48.dp),
                    contentPadding = PaddingValues(horizontal = 8.dp)
                ) {
                    Text("採樣標記 (+1 點)", fontSize = 13.sp, fontWeight = FontWeight.ExtraBold)
                }
                OutlinedButton(
                    onClick = { exportReport() },
                    border = BorderStroke(1.dp, NetColors.Amber),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f).height(48.dp),
                    contentPadding = PaddingValues(horizontal = 6.dp)
                ) {
                    Text("匯出報告", color = NetColors.Amber, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }

    if (showImportSheet) {
        AlertDialog(
            onDismissRequest = { showImportSheet = false },
            containerColor = NetColors.Surface,
            title = { Text("匯入或拍攝平面圖", color = NetColors.TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = {
                            showImportSheet = false
                            galleryLauncher.launch("image/*")
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = NetColors.Cyan, contentColor = NetColors.Canvas),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.PhotoLibrary, null)
                        Spacer(Modifier.width(8.dp))
                        Text("從相簿匯入平面圖 (PNG / JPG)", fontWeight = FontWeight.Bold)
                    }
                    OutlinedButton(
                        onClick = {
                            showImportSheet = false
                            val camDir = File(context.cacheDir, "camera").apply { mkdirs() }
                            val f = File(camDir, "floorplan_${System.currentTimeMillis()}.jpg")
                            pendingCameraFile = f
                            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", f)
                            cameraLauncher.launch(uri)
                        },
                        border = BorderStroke(1.dp, NetColors.Amber),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.PhotoCamera, null, tint = NetColors.Amber)
                        Spacer(Modifier.width(8.dp))
                        Text("相機直接拍現場逃生圖／施工圖", color = NetColors.Amber, fontWeight = FontWeight.Bold)
                    }
                    if (points.isNotEmpty()) {
                        TextButton(
                            onClick = {
                                points.clear()
                                showImportSheet = false
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("清除所有採樣測點", color = NetColors.Fail)
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showImportSheet = false }) {
                    Text("取消", color = NetColors.TextSecondary)
                }
            }
        )
    }
}

private fun downscaleBitmap(src: Bitmap, maxDim: Int): Bitmap {
    val maxSide = maxOf(src.width, src.height)
    if (maxSide <= maxDim) return src
    val ratio = maxDim.toFloat() / maxSide.toFloat()
    return Bitmap.createScaledBitmap(src, (src.width * ratio).toInt(), (src.height * ratio).toInt(), true)
}

private fun drawBlueprintGrid(c: AndroidCanvas, w: Int, h: Int) {
    c.drawColor(AndroidColor.rgb(9, 14, 20))
    val p = Paint().apply { color = AndroidColor.rgb(30, 43, 58); strokeWidth = 2f }
    var x = 0f
    while (x < w) { c.drawLine(x, 0f, x, h.toFloat(), p); x += 64f }
    var y = 0f
    while (y < h) { c.drawLine(0f, y, w.toFloat(), y, p); y += 64f }
}

private fun renderIdwHeatmap(
    width: Int,
    height: Int,
    points: List<Triple<Float, Float, Int>>
): Bitmap {
    val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val pixels = IntArray(width * height)
    for (py in 0 until height) {
        val ny = py.toFloat() / height
        for (px in 0 until width) {
            val nx = px.toFloat() / width
            var weightSum = 0.0
            var rssiSum = 0.0
            var minDist = 10.0
            for ((ptX, ptY, rssi) in points) {
                val d = hypot((nx - ptX).toDouble(), (ny - ptY).toDouble())
                if (d < minDist) minDist = d
                val w = 1.0 / (d.pow(2.4) + 0.0012)
                weightSum += w
                rssiSum += w * rssi
            }
            val estRssi = (rssiSum / weightSum).toFloat().coerceIn(-92f, -32f)
            // Fade alpha gently far from sampled areas
            val alphaFactor = (1.0 - (minDist / 0.55).coerceIn(0.0, 0.85))
            val alpha = (alphaFactor * 215).toInt().coerceIn(30, 215)
            pixels[py * width + px] = rssiToThermalArgb(estRssi, alpha)
        }
    }
    bmp.setPixels(pixels, 0, width, 0, 0, width, height)
    return bmp
}

private fun rssiToThermalArgb(rssi: Float, alpha: Int): Int {
    // -35 (green) -> -62 (yellow/amber) -> -85 (red)
    val t = ((rssi + 85f) / 50f).coerceIn(0f, 1f)
    val r: Int
    val g: Int
    val b: Int
    if (t >= 0.5f) {
        val k = (t - 0.5f) * 2f
        r = (251 * (1f - k) + 34 * k).toInt()
        g = (191 * (1f - k) + 197 * k).toInt()
        b = (36 * (1f - k) + 94 * k).toInt()
    } else {
        val k = t * 2f
        r = (244 * (1f - k) + 251 * k).toInt()
        g = (63 * (1f - k) + 191 * k).toInt()
        b = (94 * (1f - k) + 36 * k).toInt()
    }
    return AndroidColor.argb(alpha, r, g, b)
}
