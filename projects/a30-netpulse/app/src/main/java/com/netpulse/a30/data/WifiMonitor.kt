package com.netpulse.a30.data

import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.NetworkCapabilities
import android.net.wifi.ScanResult
import android.net.wifi.WifiManager
import android.os.BatteryManager
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.net.Inet4Address
import java.text.SimpleDateFormat
import java.util.*

data class ApInfo(
    val bssid: String,
    val ssid: String,
    val rssi: Int,
    val frequency: Int,
    val channel: Int,
    val band: String,
    val widthMhz: Int,
    val capabilities: String,
    val vendor: String,
    val isConnected: Boolean = false
) {
    val securityShort: String
        get() = when {
            capabilities.contains("WPA3", true) || capabilities.contains("SAE", true) -> "WPA3"
            capabilities.contains("WPA2", true) -> "WPA2"
            capabilities.contains("WPA", true) -> "WPA"
            capabilities.contains("WEP", true) -> "WEP"
            else -> "OPEN"
        }
}

data class ConnectedWifiState(
    val isConnected: Boolean = false,
    val ssid: String = "未連線",
    val bssid: String = "--:--:--:--:--:--",
    val rssi: Int = -100,
    val frequency: Int = 0,
    val channel: Int = 0,
    val linkSpeedMbps: Int = 0,
    val localIp: String = "--",
    val gatewayIp: String = "--",
    val dnsServers: List<String> = emptyList(),
    val batteryPercent: Int = 100
)

data class RoamingEvent(
    val timestamp: String,
    val ssid: String,
    val fromBssid: String,
    val toBssid: String,
    val rssi: Int,
    val channel: Int
)

enum class TrustStatus { NEUTRAL, WHITELIST, ROGUE }

class WifiMonitor(private val context: Context) {
    private val wifiManager =
        context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
    private val connectivityManager =
        context.applicationContext.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    private val prefs = context.getSharedPreferences("netpulse_prefs", Context.MODE_PRIVATE)

    private val _aps = MutableStateFlow<List<ApInfo>>(emptyList())
    val aps: StateFlow<List<ApInfo>> = _aps.asStateFlow()

    private val _connected = MutableStateFlow(ConnectedWifiState())
    val connected: StateFlow<ConnectedWifiState> = _connected.asStateFlow()

    private val _whitelist = MutableStateFlow<Set<String>>(loadSet("whitelist"))
    val whitelist: StateFlow<Set<String>> = _whitelist.asStateFlow()

    private val _rogueList = MutableStateFlow<Set<String>>(loadSet("rogue_list"))
    val rogueList: StateFlow<Set<String>> = _rogueList.asStateFlow()

    private val _whitelistStrictMode = MutableStateFlow(prefs.getBoolean("whitelist_strict", false))
    val whitelistStrictMode: StateFlow<Boolean> = _whitelistStrictMode.asStateFlow()

    private val _roamingLog = MutableStateFlow<List<RoamingEvent>>(emptyList())
    val roamingLog: StateFlow<List<RoamingEvent>> = _roamingLog.asStateFlow()

    private val _lastScanTime = MutableStateFlow("--:--:--")
    val lastScanTime: StateFlow<String> = _lastScanTime.asStateFlow()

    private var lastBssid: String? = null
    private var receiverRegistered = false
    private val timeFmt = SimpleDateFormat("HH:mm:ss", Locale.getDefault())

    private val scanReceiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
            refreshNow()
        }
    }

    fun start(scope: CoroutineScope) {
        if (!receiverRegistered) {
            try {
                context.registerReceiver(
                    scanReceiver,
                    IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION)
                )
                receiverRegistered = true
            } catch (_: Exception) {
            }
        }
        refreshNow()
        scope.launch(Dispatchers.IO) {
            while (isActive) {
                triggerScan()
                refreshNow()
                delay(2000L)
            }
        }
    }

    fun stop() {
        if (receiverRegistered) {
            try {
                context.unregisterReceiver(scanReceiver)
            } catch (_: Exception) {
            }
            receiverRegistered = false
        }
    }

    @Suppress("DEPRECATION")
    fun triggerScan() {
        try {
            wifiManager.startScan()
        } catch (_: Exception) {
        }
    }

    @SuppressLint("MissingPermission")
    @Suppress("DEPRECATION")
    fun refreshNow() {
        val battery = readBatteryPercent()
        val info = try { wifiManager.connectionInfo } catch (_: Exception) { null }
        val activeWifiNet = connectivityManager.allNetworks.firstOrNull { net ->
            connectivityManager.getNetworkCapabilities(net)
                ?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
        }
        val lp: LinkProperties? = activeWifiNet?.let { connectivityManager.getLinkProperties(it) }
        val localIp = lp?.linkAddresses
            ?.firstOrNull { it.address is Inet4Address }
            ?.address?.hostAddress ?: intToIp(info?.ipAddress ?: 0)
        val gatewayIp = lp?.routes
            ?.firstOrNull { it.isDefaultRoute && it.gateway is Inet4Address }
            ?.gateway?.hostAddress
            ?: intToIp(try { wifiManager.dhcpInfo?.gateway ?: 0 } catch (_: Exception) { 0 })
        val dns = lp?.dnsServers
            ?.mapNotNull { it.hostAddress }
            ?.distinct() ?: emptyList()

        val rawSsid = info?.ssid?.trim('"') ?: ""
        val connectedBssid = info?.bssid?.let { OuiLookup.normalizeMac(it) } ?: "--:--:--:--:--:--"
        val isConn = info != null && info.networkId != -1 && rawSsid.isNotBlank() && rawSsid != "<unknown ssid>"
        val freq = info?.frequency ?: 0
        val ch = freqToChannel(freq)

        val state = ConnectedWifiState(
            isConnected = isConn,
            ssid = if (isConn) rawSsid else "未連線",
            bssid = if (isConn) connectedBssid else "--:--:--:--:--:--",
            rssi = if (isConn) info!!.rssi else -100,
            frequency = freq,
            channel = ch,
            linkSpeedMbps = if (isConn) info!!.linkSpeed else 0,
            localIp = if (localIp == "0.0.0.0") "--" else localIp,
            gatewayIp = if (gatewayIp == "0.0.0.0") "--" else gatewayIp,
            dnsServers = dns,
            batteryPercent = battery
        )
        _connected.value = state

        // Detect BSSID roaming
        if (isConn && connectedBssid != "--:--:--:--:--:--") {
            val prev = lastBssid
            if (prev != null && prev != connectedBssid) {
                val event = RoamingEvent(
                    timestamp = timeFmt.format(Date()),
                    ssid = state.ssid,
                    fromBssid = prev,
                    toBssid = connectedBssid,
                    rssi = state.rssi,
                    channel = ch
                )
                _roamingLog.value = (listOf(event) + _roamingLog.value).take(50)
            }
            lastBssid = connectedBssid
        }

        // Read scan results
        val results: List<ScanResult> = try {
            wifiManager.scanResults ?: emptyList()
        } catch (_: Exception) {
            emptyList()
        }

        val mapped = results.mapNotNull { sr ->
            val bssid = sr.BSSID?.let { OuiLookup.normalizeMac(it) } ?: return@mapNotNull null
            val ssid = sr.SSID?.takeIf { it.isNotBlank() } ?: "<隱藏 SSID>"
            val width = when (sr.channelWidth) {
                ScanResult.CHANNEL_WIDTH_40MHZ -> 40
                ScanResult.CHANNEL_WIDTH_80MHZ -> 80
                ScanResult.CHANNEL_WIDTH_160MHZ, ScanResult.CHANNEL_WIDTH_80MHZ_PLUS_MHZ -> 160
                else -> 20
            }
            ApInfo(
                bssid = bssid,
                ssid = ssid,
                rssi = sr.level,
                frequency = sr.frequency,
                channel = freqToChannel(sr.frequency),
                band = if (sr.frequency >= 4900) "5GHz" else "2.4GHz",
                widthMhz = width,
                capabilities = sr.capabilities ?: "",
                vendor = OuiLookup.lookupVendor(bssid),
                isConnected = isConn && bssid.equals(connectedBssid, ignoreCase = true)
            )
        }.sortedByDescending { it.rssi }

        _aps.value = mapped
        _lastScanTime.value = timeFmt.format(Date())
    }

    fun getTrustStatus(bssid: String): TrustStatus {
        val norm = OuiLookup.normalizeMac(bssid)
        if (_rogueList.value.contains(norm)) return TrustStatus.ROGUE
        if (_whitelist.value.contains(norm)) return TrustStatus.WHITELIST
        if (_whitelistStrictMode.value && _whitelist.value.isNotEmpty()) return TrustStatus.ROGUE
        return TrustStatus.NEUTRAL
    }

    fun toggleWhitelist(bssid: String) {
        val norm = OuiLookup.normalizeMac(bssid)
        val wl = _whitelist.value.toMutableSet()
        val rl = _rogueList.value.toMutableSet()
        if (wl.contains(norm)) {
            wl.remove(norm)
        } else {
            wl.add(norm)
            rl.remove(norm)
        }
        _whitelist.value = wl
        _rogueList.value = rl
        saveSet("whitelist", wl)
        saveSet("rogue_list", rl)
    }

    fun toggleRogue(bssid: String) {
        val norm = OuiLookup.normalizeMac(bssid)
        val wl = _whitelist.value.toMutableSet()
        val rl = _rogueList.value.toMutableSet()
        if (rl.contains(norm)) {
            rl.remove(norm)
        } else {
            rl.add(norm)
            wl.remove(norm)
        }
        _whitelist.value = wl
        _rogueList.value = rl
        saveSet("whitelist", wl)
        saveSet("rogue_list", rl)
    }

    fun whitelistAllCurrentSsid(ssid: String) {
        val targets = _aps.value.filter { it.ssid == ssid }.map { it.bssid }
        val wl = _whitelist.value.toMutableSet()
        val rl = _rogueList.value.toMutableSet()
        targets.forEach {
            wl.add(it)
            rl.remove(it)
        }
        _whitelist.value = wl
        _rogueList.value = rl
        saveSet("whitelist", wl)
        saveSet("rogue_list", rl)
    }

    fun setWhitelistStrictMode(enabled: Boolean) {
        _whitelistStrictMode.value = enabled
        prefs.edit().putBoolean("whitelist_strict", enabled).apply()
    }

    fun countRogueAlerts(): Int = _aps.value.count { getTrustStatus(it.bssid) == TrustStatus.ROGUE }

    private fun readBatteryPercent(): Int {
        val bm = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
        val lvl = bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: -1
        return if (lvl in 0..100) lvl else 100
    }

    private fun loadSet(key: String): Set<String> =
        prefs.getStringSet(key, emptySet())?.toSet() ?: emptySet()

    private fun saveSet(key: String, set: Set<String>) {
        prefs.edit().putStringSet(key, set).apply()
    }

    companion object {
        fun freqToChannel(freq: Int): Int = when {
            freq == 2484 -> 14
            freq in 2412..2472 -> (freq - 2407) / 5
            freq in 5180..5885 -> (freq - 5000) / 5
            else -> 0
        }

        fun intToIp(ip: Int): String =
            "${ip and 0xFF}.${(ip shr 8) and 0xFF}.${(ip shr 16) and 0xFF}.${(ip shr 24) and 0xFF}"
    }
}
