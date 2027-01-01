package com.officepaper.a30.data

import android.icu.util.ChineseCalendar
import java.util.*

object TaiwanLunar {
    private val lunarMonths = arrayOf(
        "正月", "二月", "三月", "四月", "五月", "六月",
        "七月", "八月", "九月", "十月", "十一月", "臘月"
    )
    private val lunarDays = arrayOf(
        "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
        "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
        "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十"
    )
    private val weekdays = arrayOf("", "星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六")

    fun formatLunarDate(date: Date = Date()): String {
        return try {
            val cc = ChineseCalendar(date)
            val m = cc.get(ChineseCalendar.MONTH).coerceIn(0, 11)
            val d = (cc.get(ChineseCalendar.DAY_OF_MONTH) - 1).coerceIn(0, 29)
            val isLeap = cc.get(ChineseCalendar.IS_LEAP_MONTH) == 1
            "農曆${if (isLeap) "閏" else ""}${lunarMonths[m]}${lunarDays[d]}"
        } catch (_: Exception) {
            "農曆"
        }
    }

    fun formatWeekday(cal: Calendar = Calendar.getInstance()): String {
        val dow = cal.get(Calendar.DAY_OF_WEEK).coerceIn(1, 7)
        return weekdays[dow]
    }
}
