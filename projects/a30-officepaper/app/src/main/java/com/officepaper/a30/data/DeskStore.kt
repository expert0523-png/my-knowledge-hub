package com.officepaper.a30.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.*

data class DeskEvent(
    val id: String,
    val timeLabel: String,
    val title: String,
    val tag: String = "工作",
    val sortKey: String = ""
)

data class DeskMemo(
    val id: String,
    val title: String,
    val done: Boolean = false
)

data class DeskConfig(
    val darkMode: Boolean = true, // Default Variant B: AMOLED Night E-Ink
    val stealthTicker: Boolean = true, // Default calm monochrome ▲/▼
    val stockCodes: List<String> = listOf("^TWII", "2330", "0050"),
    val officeStartHour: Int = 8,
    val officeStartMin: Int = 30,
    val officeEndHour: Int = 18,
    val officeEndMin: Int = 30,
    val weekdaysOnly: Boolean = true,
    val firebaseProjectId: String = "",
    val firebaseCalendarId: String = ""
)

class DeskStore(context: Context) {
    private val prefs = context.getSharedPreferences("officepaper_prefs", Context.MODE_PRIVATE)

    fun loadConfig(): DeskConfig {
        val codesCsv = prefs.getString("stock_codes", "^TWII,2330,0050") ?: "^TWII,2330,0050"
        val codes = codesCsv.split(",").map { it.trim() }.filter { it.isNotBlank() }
        return DeskConfig(
            darkMode = prefs.getBoolean("dark_mode", true),
            stealthTicker = prefs.getBoolean("stealth_ticker", true),
            stockCodes = if (codes.isEmpty()) listOf("^TWII", "2330", "0050") else codes,
            officeStartHour = prefs.getInt("start_h", 8),
            officeStartMin = prefs.getInt("start_m", 30),
            officeEndHour = prefs.getInt("end_h", 18),
            officeEndMin = prefs.getInt("end_m", 30),
            weekdaysOnly = prefs.getBoolean("weekdays_only", true),
            firebaseProjectId = prefs.getString("fb_project_id", "") ?: "",
            firebaseCalendarId = prefs.getString("fb_cal_id", "") ?: ""
        )
    }

    fun saveConfig(cfg: DeskConfig) {
        prefs.edit()
            .putBoolean("dark_mode", cfg.darkMode)
            .putBoolean("stealth_ticker", cfg.stealthTicker)
            .putString("stock_codes", cfg.stockCodes.joinToString(","))
            .putInt("start_h", cfg.officeStartHour)
            .putInt("start_m", cfg.officeStartMin)
            .putInt("end_h", cfg.officeEndHour)
            .putInt("end_m", cfg.officeEndMin)
            .putBoolean("weekdays_only", cfg.weekdaysOnly)
            .putString("fb_project_id", cfg.firebaseProjectId.trim())
            .putString("fb_cal_id", cfg.firebaseCalendarId.trim())
            .apply()
    }

    fun loadLocalMemos(): List<DeskMemo> {
        val raw = prefs.getString("local_memos", null)
        if (raw.isNullOrBlank()) {
            return listOf(
                DeskMemo("m1", "確認 3F 會議室 AP 訊號死角", false),
                DeskMemo("m2", "設定 MingHub Firebase 同步 ID", false),
                DeskMemo("m3", "A30 網路檢測儀實機驗收", true)
            )
        }
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                DeskMemo(o.getString("id"), o.getString("title"), o.optBoolean("done", false))
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveLocalMemos(memos: List<DeskMemo>) {
        val arr = JSONArray()
        memos.forEach { m ->
            arr.put(JSONObject().put("id", m.id).put("title", m.title).put("done", m.done))
        }
        prefs.edit().putString("local_memos", arr.toString()).apply()
    }

    fun defaultDemoEvents(): List<DeskEvent> = listOf(
        DeskEvent("e1", "10:30", "機房 FortiSwitch MCLAG 檢視", "工作"),
        DeskEvent("e2", "14:00", "供應商網路架構會議", "工作"),
        DeskEvent("e3", "明天 09:30", "HPE 叢集韌體備份檢查", "維運")
    )

    fun isWithinOfficeHours(cfg: DeskConfig, cal: Calendar = Calendar.getInstance()): Boolean {
        val dow = cal.get(Calendar.DAY_OF_WEEK)
        if (cfg.weekdaysOnly && (dow == Calendar.SATURDAY || dow == Calendar.SUNDAY)) return false
        val nowMins = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
        val startMins = cfg.officeStartHour * 60 + cfg.officeStartMin
        val endMins = cfg.officeEndHour * 60 + cfg.officeEndMin
        return nowMins in startMins..endMins
    }

    /**
     * Reads TreeCal events & Keep memos from MingHub Firestore REST endpoint
     * matching `calendars/{calId}/events` and `calendars/{calId}/memos`.
     */
    suspend fun syncTreeCalFirestore(
        projectId: String,
        calendarId: String
    ): Result<Pair<List<DeskEvent>, List<DeskMemo>>> = withContext(Dispatchers.IO) {
        if (projectId.isBlank() || calendarId.isBlank()) {
            return@withContext Result.failure(IllegalStateException("尚未設定 Firebase 專案與日曆 ID"))
        }
        try {
            val base = "https://firestore.googleapis.com/v1/projects/$projectId/databases/(default)/documents/calendars/$calendarId"
            val eventsJson = httpGet("$base/events")
            val memosJson = httpGet("$base/memos")

            val todayPrefix = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date())
            val events = parseFirestoreDocs(eventsJson).mapNotNull { fields ->
                val title = fields.optJSONObject("title")?.optString("stringValue") ?: return@mapNotNull null
                val startAt = fields.optJSONObject("startAt")?.optString("stringValue") ?: ""
                val allDay = fields.optJSONObject("allDay")?.optBoolean("booleanValue", false) ?: false
                val datePart = startAt.take(10)
                if (datePart.isNotBlank() && datePart < todayPrefix) return@mapNotNull null
                val timeLabel = when {
                    allDay && datePart == todayPrefix -> "全天"
                    allDay -> datePart.removePrefix("${todayPrefix.take(5)}")
                    datePart == todayPrefix && startAt.length >= 16 -> startAt.substring(11, 16)
                    startAt.length >= 16 -> "${startAt.substring(5, 10)} ${startAt.substring(11, 16)}"
                    else -> "近期"
                }
                DeskEvent(
                    id = fields.optJSONObject("id")?.optString("stringValue") ?: UUID.randomUUID().toString(),
                    timeLabel = timeLabel,
                    title = title,
                    tag = "TreeCal",
                    sortKey = startAt
                )
            }.sortedBy { it.sortKey }.take(5)

            val memos = parseFirestoreDocs(memosJson).mapNotNull { fields ->
                val title = fields.optJSONObject("title")?.optString("stringValue") ?: return@mapNotNull null
                val done = fields.optJSONObject("done")?.optBoolean("booleanValue", false) ?: false
                DeskMemo(
                    id = fields.optJSONObject("id")?.optString("stringValue") ?: UUID.randomUUID().toString(),
                    title = title,
                    done = done
                )
            }.sortedBy { it.done }.take(6)

            Result.success(events to memos)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    private fun httpGet(urlStr: String): JSONObject {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            connectTimeout = 5000
            readTimeout = 5000
        }
        val code = conn.responseCode
        val text = (if (code in 200..299) conn.inputStream else conn.errorStream)
            ?.bufferedReader()?.use { it.readText() } ?: "{}"
        if (code !in 200..299) throw IllegalStateException("HTTP $code")
        return JSONObject(text)
    }

    private fun parseFirestoreDocs(root: JSONObject): List<JSONObject> {
        val docs = root.optJSONArray("documents") ?: return emptyList()
        return (0 until docs.length()).mapNotNull { i ->
            docs.optJSONObject(i)?.optJSONObject("fields")
        }
    }
}
