package com.officepaper.a30

import android.os.Bundle
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.*
import androidx.compose.ui.graphics.toArgb
import com.officepaper.a30.data.DeskConfig
import com.officepaper.a30.data.DeskStore
import com.officepaper.a30.ui.OfficePaperScreen

class MainActivity : ComponentActivity() {
    private lateinit var store: DeskStore

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        store = DeskStore(this)

        setContent {
            var config by remember { mutableStateOf(store.loadConfig()) }

            // Sync keep-screen-on during office schedule + status bar colors
            LaunchedEffect(config) {
                if (store.isWithinOfficeHours(config)) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
                val barColor = if (config.darkMode) 0xFF0B0D10.toInt() else 0xFFF4F1EA.toInt()
                window.statusBarColor = barColor
                window.navigationBarColor = barColor
            }

            MaterialTheme(
                colorScheme = if (config.darkMode) darkColorScheme() else lightColorScheme()
            ) {
                OfficePaperScreen(
                    store = store,
                    config = config,
                    onConfigChange = { config = it },
                    onSwitchNetPulse = { launchNetPulse() }
                )
            }
        }
    }

    private fun launchNetPulse() {
        val intent = packageManager.getLaunchIntentForPackage("com.netpulse.a30")
        if (intent != null) {
            startActivity(intent)
        } else {
            Toast.makeText(this, "尚未安裝 NETPULSE A30", Toast.LENGTH_SHORT).show()
        }
    }
}
