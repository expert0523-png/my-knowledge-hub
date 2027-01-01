package com.officepaper.a30.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.*

data class StockQuote(
    val code: String,
    val name: String,
    val price: Double?,
    val changePercent: Double?
)

data class FxQuote(
    val pair: String,
    val rate: Double?
)

data class MarketSnapshot(
    val stocks: List<StockQuote> = emptyList(),
    val fx: List<FxQuote> = emptyList(),
    val updatedAt: String = "--:--",
    val isLive: Boolean = false
)

object MarketRepository {
    private val knownNames = mapOf(
        "^TWII" to "台灣加權",
        "TWII" to "台灣加權",
        "2330" to "台積電",
        "0050" to "元大台灣50",
        "0056" to "元大高股息",
        "00878" to "國泰永續",
        "00919" to "群益精選高息",
        "00929" to "復華科技優息",
        "2317" to "鴻海",
        "2454" to "聯發科",
        "2308" to "台達電",
        "2382" to "廣達",
        "2881" to "富邦金",
        "2882" to "國泰金",
        "2891" to "中信金",
        "2412" to "中華電",
        "2303" to "聯電",
        "3231" to "緯創",
        "2603" to "長榮"
    )

    suspend fun fetchAll(codes: List<String>): MarketSnapshot = withContext(Dispatchers.IO) {
        val timeFmt = SimpleDateFormat("HH:mm", Locale.getDefault())
        coroutineScope {
            val stockJobs = codes.map { raw ->
                async { fetchSingleStock(raw.trim().uppercase()) }
            }
            val usdJob = async { fetchYahooPrice("TWD=X") }
            val jpyJob = async { fetchYahooPrice("JPYTWD=X") }

            val stocks = stockJobs.awaitAll()
            val usd = usdJob.await()?.first
            val jpy = jpyJob.await()?.first
            val anyLive = stocks.any { it.price != null } || usd != null

            MarketSnapshot(
                stocks = stocks,
                fx = listOf(
                    FxQuote("USD/TWD", usd),
                    FxQuote("JPY/TWD", jpy)
                ),
                updatedAt = timeFmt.format(Date()),
                isLive = anyLive
            )
        }
    }

    private fun fetchSingleStock(code: String): StockQuote {
        val clean = if (code == "TWII") "^TWII" else code
        val label = knownNames[clean] ?: knownNames[code] ?: clean
        val yahooSymbol = when {
            clean.startsWith("^") -> clean
            clean.contains(".") -> clean
            else -> "$clean.TW"
        }
        var res = fetchYahooPrice(yahooSymbol)
        // Fallback to OTC (.TWO) if TWSE (.TW) failed for numeric Taiwan stock
        if (res == null && !clean.startsWith("^") && !clean.contains(".")) {
            res = fetchYahooPrice("$clean.TWO")
        }
        return StockQuote(
            code = if (clean == "^TWII") "大盤" else clean,
            name = label,
            price = res?.first,
            changePercent = res?.second
        )
    }

    private fun fetchYahooPrice(symbol: String): Pair<Double, Double>? {
        return try {
            val encoded = URLEncoder.encode(symbol, "UTF-8")
            val url = URL("https://query1.finance.yahoo.com/v8/finance/chart/$encoded?interval=1d&range=2d")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                connectTimeout = 5000
                readTimeout = 5000
                setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36")
            }
            if (conn.responseCode != 200) return null
            val body = conn.inputStream.bufferedReader().use { it.readText() }
            val root = JSONObject(body)
            val meta = root.getJSONObject("chart")
                .getJSONArray("result")
                .getJSONObject(0)
                .getJSONObject("meta")
            val price = meta.optDouble("regularMarketPrice", Double.NaN)
            val prev = meta.optDouble("chartPreviousClose", meta.optDouble("previousClose", Double.NaN))
            if (price.isNaN()) return null
            val pct = if (!prev.isNaN() && prev > 0.0) ((price - prev) / prev) * 100.0 else 0.0
            price to pct
        } catch (_: Exception) {
            null
        }
    }
}
