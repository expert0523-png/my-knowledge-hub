package com.netpulse.a30.ui.theme

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object NetColors {
    val Canvas = Color(0xFF090E14)
    val Surface = Color(0xFF111822)
    val SurfaceElevated = Color(0xFF16202D)
    val Border = Color(0xFF1E2B3A)
    val BorderStrong = Color(0xFF2D4056)

    val Cyan = Color(0xFF00D4FF)
    val CyanDim = Color(0x2600D4FF)
    val Amber = Color(0xFFFFB020)
    val AmberDim = Color(0x26FFB020)
    val Violet24 = Color(0xFFA78BFA)
    val VioletDim = Color(0x26A78BFA)

    val Pass = Color(0xFF22C55E)
    val PassDim = Color(0x2622C55E)
    val Warn = Color(0xFFFBBF24)
    val WarnDim = Color(0x26FBBF24)
    val Fail = Color(0xFFF43F5E)
    val FailDim = Color(0x26F43F5E)

    val TextPrimary = Color(0xFFF1F5F9)
    val TextSecondary = Color(0xFF94A3B8)
    val TextMuted = Color(0xFF64748B)
}

private val DarkColorScheme = darkColorScheme(
    primary = NetColors.Cyan,
    onPrimary = NetColors.Canvas,
    secondary = NetColors.Amber,
    onSecondary = NetColors.Canvas,
    tertiary = NetColors.Violet24,
    background = NetColors.Canvas,
    onBackground = NetColors.TextPrimary,
    surface = NetColors.Surface,
    onSurface = NetColors.TextPrimary,
    surfaceVariant = NetColors.SurfaceElevated,
    onSurfaceVariant = NetColors.TextSecondary,
    outline = NetColors.Border,
    error = NetColors.Fail
)

@Composable
fun NetPulseTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = DarkColorScheme,
        content = content
    )
}

fun rssiColor(rssi: Int): Color = when {
    rssi >= -55 -> NetColors.Pass
    rssi >= -70 -> NetColors.Warn
    else -> NetColors.Fail
}

fun rssiQualityLabel(rssi: Int): String = when {
    rssi >= -48 -> "極強 • 非常接近 (約 1–3m)"
    rssi >= -58 -> "優良 • 距離接近 (約 3–7m)"
    rssi >= -68 -> "良好 • 中等距離 (約 7–15m)"
    rssi >= -78 -> "偏弱 • 訊號邊緣 (約 15–25m)"
    else -> "極弱 • 訊號死角 (> 25m)"
}

@Composable
fun InstrumentTopBar(
    title: String,
    subtitle: String? = null,
    onBack: () -> Unit,
    actions: @Composable RowScope.() -> Unit = {}
) {
    Surface(
        color = NetColors.Surface,
        border = BorderStroke(1.dp, NetColors.Border),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 8.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "返回",
                    tint = NetColors.Cyan
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    color = NetColors.TextPrimary,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold
                )
                if (!subtitle.isNullOrBlank()) {
                    Text(
                        text = subtitle,
                        color = NetColors.TextSecondary,
                        fontSize = 12.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                content = actions
            )
        }
    }
}

@Composable
fun StatusPill(
    text: String,
    color: Color,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(color.copy(alpha = 0.16f))
            .padding(horizontal = 8.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Box(
            modifier = Modifier
                .size(6.dp)
                .clip(CircleShape)
                .background(color)
        )
        Text(
            text = text,
            color = color,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = FontFamily.Monospace
        )
    }
}
