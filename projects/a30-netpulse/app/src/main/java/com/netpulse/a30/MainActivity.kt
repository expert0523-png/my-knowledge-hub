package com.netpulse.a30

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.provider.Settings
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.netpulse.a30.data.WifiMonitor
import com.netpulse.a30.ui.screens.*
import com.netpulse.a30.ui.theme.NetPulseTheme

class MainActivity : ComponentActivity() {

    private lateinit var wifiMonitor: WifiMonitor
    private var hasLocationPermission by mutableStateOf(false)

    private val permLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        hasLocationPermission = results[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            checkLocationPerm()
        if (hasLocationPermission) {
            wifiMonitor.triggerScan()
            wifiMonitor.refreshNow()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        wifiMonitor = WifiMonitor(this)
        hasLocationPermission = checkLocationPerm()
        if (!hasLocationPermission) {
            requestPermissionsNow()
        }
        wifiMonitor.start(lifecycleScope)

        setContent {
            NetPulseTheme {
                var currentScreen by remember { mutableStateOf(AppScreen.LAUNCHER) }
                var selectedMacForRadar by remember { mutableStateOf<String?>(null) }
                var selectedMacForHeatmap by remember { mutableStateOf<String?>(null) }

                val connected by wifiMonitor.connected.collectAsState()
                val aps by wifiMonitor.aps.collectAsState()
                val roamingLog by wifiMonitor.roamingLog.collectAsState()
                val whitelist by wifiMonitor.whitelist.collectAsState()
                val rogueList by wifiMonitor.rogueList.collectAsState()
                val strictMode by wifiMonitor.whitelistStrictMode.collectAsState()
                val rogueCount = remember(aps, whitelist, rogueList, strictMode) {
                    wifiMonitor.countRogueAlerts()
                }

                BackHandler(enabled = currentScreen != AppScreen.LAUNCHER) {
                    currentScreen = AppScreen.LAUNCHER
                }

                when (currentScreen) {
                    AppScreen.LAUNCHER -> LauncherScreen(
                        connected = connected,
                        apCount = aps.size,
                        rogueCount = rogueCount,
                        hasLocationPermission = hasLocationPermission,
                        onRequestPermission = { requestPermissionsNow() },
                        onNavigate = { currentScreen = it },
                        onLaunchOfficePaper = { launchOfficePaper() },
                        onLaunchWifiman = { launchWifiman() },
                        onLaunchCamera = { launchCamera() },
                        onLaunchSettings = { startActivity(Intent(Settings.ACTION_SETTINGS)) },
                        onSetDefaultLauncher = { startActivity(Intent(Settings.ACTION_HOME_SETTINGS)) }
                    )
                    AppScreen.AUTOTEST -> AutoTestScreen(
                        connected = connected,
                        onBack = { currentScreen = AppScreen.LAUNCHER }
                    )
                    AppScreen.MAC_RADAR -> MacRadarScreen(
                        monitor = wifiMonitor,
                        aps = aps,
                        initialTargetBssid = selectedMacForRadar,
                        onBack = { currentScreen = AppScreen.LAUNCHER },
                        onJumpHeatmapWithMac = { mac ->
                            selectedMacForHeatmap = mac
                            currentScreen = AppScreen.HEATMAP
                        }
                    )
                    AppScreen.HEATMAP -> HeatmapScreen(
                        connected = connected,
                        aps = aps,
                        initialTargetMac = selectedMacForHeatmap,
                        onBack = { currentScreen = AppScreen.LAUNCHER }
                    )
                    AppScreen.CHANNELS -> ChannelAnalyzerScreen(
                        monitor = wifiMonitor,
                        aps = aps,
                        roamingLog = roamingLog,
                        onBack = { currentScreen = AppScreen.LAUNCHER },
                        onLocateAp = { mac ->
                            selectedMacForRadar = mac
                            currentScreen = AppScreen.MAC_RADAR
                        }
                    )
                    AppScreen.LAN_SCAN -> LanScannerScreen(
                        connected = connected,
                        onBack = { currentScreen = AppScreen.LAUNCHER }
                    )
                    AppScreen.IPERF -> IperfScreen(
                        connected = connected,
                        onBack = { currentScreen = AppScreen.LAUNCHER }
                    )
                    AppScreen.ETHERNET -> EthernetScreen(
                        onBack = { currentScreen = AppScreen.LAUNCHER }
                    )
                }
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        wifiMonitor.stop()
    }

    private fun checkLocationPerm(): Boolean =
        ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED

    private fun requestPermissionsNow() {
        permLauncher.launch(
            arrayOf(
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.CAMERA
            )
        )
    }

    private fun launchOfficePaper() {
        val intent = packageManager.getLaunchIntentForPackage("com.officepaper.a30")
        if (intent != null) {
            startActivity(intent)
        } else {
            Toast.makeText(this, "尚未安裝 OfficePaper A30", Toast.LENGTH_SHORT).show()
        }
    }

    private fun launchWifiman() {
        val intent = packageManager.getLaunchIntentForPackage("com.ubnt.usurvey")
        if (intent != null) {
            startActivity(intent)
        } else {
            Toast.makeText(this, "尚未安裝 WiFiman，正在開啟 Play 商店", Toast.LENGTH_SHORT).show()
            try {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.ubnt.usurvey")))
            } catch (_: Exception) {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=com.ubnt.usurvey")))
            }
        }
    }

    private fun launchCamera() {
        try {
            val intent = Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)
            startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(this, "無法開啟相機", Toast.LENGTH_SHORT).show()
        }
    }
}
