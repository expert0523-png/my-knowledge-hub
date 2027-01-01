package com.netpulse.a30.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import kotlinx.coroutines.*
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.*
import kotlin.math.abs
import kotlin.system.measureTimeMillis

enum class CheckState { PENDING, RUNNING, PASS, WARN, FAIL }

data class AutoTestStep(
    val id: String,
    val title: String,
    val state: CheckState = CheckState.PENDING,
    val summary: String = "等待檢測...",
    val detail: String = ""
)

data class PingStats(
    val host: String,
    val sent: Int,
    val received: Int,
    val avgMs: Double,
    val minMs: Double,
    val maxMs: Double,
    val jitterMs: Double,
    val lossPercent: Int
)

data class LanHost(
    val ip: String,
    val hostname: String,
    val latencyMs: Long,
    val openPorts: List<Int> = emptyList()
)

data class EthernetStatus(
    val connected: Boolean = false,
    val interfaceName: String = "--",
    val ipAddress: String = "--",
    val prefixLength: Int = 0,
    val gateway: String = "--",
    val dnsServers: List<String> = emptyList(),
    val downKbps: Int = 0,
    val upKbps: Int = 0
)

object NetworkTools {

    suspend fun pingHost(host: String, count: Int = 4): PingStats = withContext(Dispatchers.IO) {
        val rtts = mutableListOf<Double>()
        try {
            val pb = ProcessBuilder("/system/bin/ping", "-c", count.toString(), "-W", "1", host)
            pb.redirectErrorStream(true)
            val proc = pb.start()
            val reader = BufferedReader(InputStreamReader(proc.inputStream))
            val timeRegex = Regex("time=([0-9.]+)\\s*ms")
            var line: String?
            while (reader.readLine().also { line = it } != null) {
                timeRegex.find(line!!)?.groupValues?.getOrNull(1)?.toDoubleOrNull()?.let {
                    rtts.add(it)
                }
            }
            proc.waitFor()
        } catch (_: Exception) {
        }
        if (rtts.isEmpty()) {
            // Fallback Java InetAddress reachability
            repeat(count) {
                val ms = measureTimeMillis {
                    try {
                        if (InetAddress.getByName(host).isReachable(900)) {
                            rtts.add(0.0)
                        }
                    } catch (_: Exception) {
                    }
                }
                if (rtts.isNotEmpty() && rtts.last() == 0.0) {
                    rtts[rtts.lastIndex] = ms.toDouble()
                }
            }
        }
        val recv = rtts.size
        val loss = (((count - recv).coerceAtLeast(0)) * 100) / count.coerceAtLeast(1)
        val avg = if (recv > 0) rtts.average() else 0.0
        val min = rtts.minOrNull() ?: 0.0
        val max = rtts.maxOrNull() ?: 0.0
        val jitter = if (recv > 1) {
            rtts.zipWithNext { a, b -> abs(a - b) }.average()
        } else 0.0
        PingStats(host, count, recv, avg, min, max, jitter, loss)
    }

    suspend fun resolveDns(domain: String = "www.google.com"): Pair<String?, Long> =
        withContext(Dispatchers.IO) {
            var resolved: String? = null
            val ms = measureTimeMillis {
                try {
                    resolved = InetAddress.getByName(domain).hostAddress
                } catch (_: Exception) {
                }
            }
            resolved to ms
        }

    suspend fun checkTcpPort(ip: String, port: Int, timeoutMs: Int = 350): Boolean =
        withContext(Dispatchers.IO) {
            try {
                Socket().use { sock ->
                    sock.connect(InetSocketAddress(ip, port), timeoutMs)
                    true
                }
            } catch (_: Exception) {
                false
            }
        }

    suspend fun scanSubnet(
        localIp: String,
        onProgress: (Int, Int) -> Unit,
        onHostFound: (LanHost) -> Unit
    ) = withContext(Dispatchers.IO) {
        val parts = localIp.split(".")
        if (parts.size != 4) return@withContext
        val prefix = "${parts[0]}.${parts[1]}.${parts[2]}"
        val commonPorts = listOf(22, 53, 80, 443, 445, 554, 3389, 8080)
        val completed = java.util.concurrent.atomic.AtomicInteger(0)

        // Scan in batches of 32 coroutines
        (1..254).chunked(32).forEach { batch ->
            coroutineScope {
                batch.map { lastOctet ->
                    async {
                        val ip = "$prefix.$lastOctet"
                        var alive = false
                        var latency = 0L
                        val t = measureTimeMillis {
                            try {
                                val addr = InetAddress.getByName(ip)
                                alive = addr.isReachable(280)
                            } catch (_: Exception) {
                            }
                        }
                        if (alive) latency = t
                        if (!alive) {
                            // Fast TCP probe on 80/443/22 for hosts blocking ICMP
                            for (p in listOf(80, 443, 22)) {
                                val pt = measureTimeMillis {
                                    if (checkTcpPort(ip, p, 180)) alive = true
                                }
                                if (alive) {
                                    latency = pt
                                    break
                                }
                            }
                        }
                        if (alive) {
                            val hostName = try {
                                val n = InetAddress.getByName(ip).canonicalHostName
                                if (n == ip) "" else n
                            } catch (_: Exception) {
                                ""
                            }
                            val open = commonPorts.filter { checkTcpPort(ip, it, 160) }
                            onHostFound(LanHost(ip, hostName, latency.coerceAtLeast(1L), open))
                        }
                        onProgress(completed.incrementAndGet(), 254)
                    }
                }.awaitAll()
            }
        }
    }

    suspend fun runTcpThroughputTest(
        host: String,
        port: Int,
        durationSec: Int,
        onTick: (sec: Int, mbps: Double, totalMb: Double) -> Unit
    ): Result<Pair<Double, Double>> = withContext(Dispatchers.IO) {
        try {
            val socket = Socket()
            socket.soTimeout = 3000
            socket.connect(InetSocketAddress(host, port), 3000)
            socket.use { sock ->
                val out = sock.getOutputStream()
                val buf = ByteArray(64 * 1024) { 0x55 }
                val startNs = System.nanoTime()
                var lastTickNs = startNs
                var bytesSinceTick = 0L
                var totalBytes = 0L
                var secCount = 0

                while (isActive) {
                    out.write(buf)
                    bytesSinceTick += buf.size
                    totalBytes += buf.size
                    val now = System.nanoTime()
                    val tickElapsed = (now - lastTickNs) / 1e9
                    if (tickElapsed >= 1.0) {
                        secCount++
                        val mbps = (bytesSinceTick * 8.0) / (tickElapsed * 1_000_000.0)
                        val totalMb = totalBytes / (1024.0 * 1024.0)
                        onTick(secCount, mbps, totalMb)
                        bytesSinceTick = 0L
                        lastTickNs = now
                        if (secCount >= durationSec) break
                    }
                }
                val totalSec = ((System.nanoTime() - startNs) / 1e9).coerceAtLeast(0.1)
                val avgMbps = (totalBytes * 8.0) / (totalSec * 1_000_000.0)
                val totalMb = totalBytes / (1024.0 * 1024.0)
                Result.success(avgMbps to totalMb)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    @Suppress("DEPRECATION")
    fun readEthernetStatus(context: Context): EthernetStatus {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val ethNet = cm.allNetworks.firstOrNull { net ->
            cm.getNetworkCapabilities(net)?.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) == true
        } ?: return EthernetStatus(connected = false)

        val caps = cm.getNetworkCapabilities(ethNet)
        val lp = cm.getLinkProperties(ethNet)
        val ipv4 = lp?.linkAddresses?.firstOrNull { it.address is Inet4Address }
        val gw = lp?.routes?.firstOrNull { it.isDefaultRoute && it.gateway is Inet4Address }
            ?.gateway?.hostAddress ?: "--"
        val dns = lp?.dnsServers?.mapNotNull { it.hostAddress } ?: emptyList()

        return EthernetStatus(
            connected = true,
            interfaceName = lp?.interfaceName ?: "eth0",
            ipAddress = ipv4?.address?.hostAddress ?: "--",
            prefixLength = ipv4?.prefixLength ?: 0,
            gateway = gw,
            dnsServers = dns,
            downKbps = caps?.linkDownstreamBandwidthKbps ?: 0,
            upKbps = caps?.linkUpstreamBandwidthKbps ?: 0
        )
    }
}
