package com.netpulse.a30.data

object OuiLookup {
    private val prefixes = mapOf(
        // Ubiquiti
        "00:15:6D" to "Ubiquiti", "00:27:22" to "Ubiquiti", "04:18:D6" to "Ubiquiti",
        "18:E8:29" to "Ubiquiti", "24:5A:4C" to "Ubiquiti", "24:A4:3C" to "Ubiquiti",
        "44:D9:E7" to "Ubiquiti", "68:72:51" to "Ubiquiti", "70:A7:41" to "Ubiquiti",
        "74:83:C2" to "Ubiquiti", "78:8A:20" to "Ubiquiti", "80:2A:A8" to "Ubiquiti",
        "B4:FB:E4" to "Ubiquiti", "DC:9F:DB" to "Ubiquiti", "E0:63:DA" to "Ubiquiti",
        "F0:9F:C2" to "Ubiquiti", "FC:EC:DA" to "Ubiquiti", "A4:2B:8C" to "Ubiquiti",
        // Cisco / Meraki
        "00:0B:BE" to "Cisco", "00:1B:D5" to "Cisco", "00:23:04" to "Cisco",
        "0C:85:25" to "Cisco", "18:9C:5D" to "Cisco", "34:DB:FD" to "Cisco",
        "58:AC:78" to "Cisco", "6C:20:56" to "Cisco", "70:DF:2F" to "Cisco",
        "00:18:0A" to "Cisco Meraki", "0C:8D:DB" to "Cisco Meraki", "88:15:44" to "Cisco Meraki",
        "AC:17:C8" to "Cisco Meraki", "E0:55:3D" to "Cisco Meraki",
        // Aruba / HPE
        "00:0B:86" to "Aruba / HPE", "00:1A:1E" to "Aruba / HPE", "04:BD:88" to "Aruba / HPE",
        "18:64:72" to "Aruba / HPE", "20:4C:03" to "Aruba / HPE", "24:DE:C6" to "Aruba / HPE",
        "40:E3:D6" to "Aruba / HPE", "6C:F3:7F" to "Aruba / HPE", "94:B4:0F" to "Aruba / HPE",
        "9C:1C:12" to "Aruba / HPE", "AC:A3:1E" to "Aruba / HPE", "D8:C7:C8" to "Aruba / HPE",
        // Ruckus
        "00:24:82" to "Ruckus", "00:25:C4" to "Ruckus", "2C:E6:CC" to "Ruckus",
        "58:93:96" to "Ruckus", "74:91:1A" to "Ruckus", "C4:10:8A" to "Ruckus",
        // TP-Link
        "00:31:92" to "TP-Link", "14:CC:20" to "TP-Link", "18:D6:C7" to "TP-Link",
        "30:B5:C2" to "TP-Link", "50:C7:BF" to "TP-Link", "54:AF:97" to "TP-Link",
        "60:32:B1" to "TP-Link", "74:DA:88" to "TP-Link", "84:16:F9" to "TP-Link",
        "98:DA:C4" to "TP-Link", "A8:5E:45" to "TP-Link", "B0:95:75" to "TP-Link",
        "C0:06:C3" to "TP-Link", "D8:07:B6" to "TP-Link", "E8:DE:27" to "TP-Link",
        "F4:F2:6D" to "TP-Link",
        // ASUS
        "04:92:26" to "ASUS", "08:60:6E" to "ASUS", "10:7B:44" to "ASUS",
        "1C:87:2C" to "ASUS", "2C:56:DC" to "ASUS", "30:5A:3A" to "ASUS",
        "38:D5:47" to "ASUS", "50:46:5D" to "ASUS", "60:45:CB" to "ASUS",
        "74:D0:2B" to "ASUS", "AC:9E:17" to "ASUS", "B0:6E:BF" to "ASUS",
        "D4:5D:64" to "ASUS", "F0:2F:74" to "ASUS", "FC:34:97" to "ASUS",
        // MikroTik
        "00:0C:42" to "MikroTik", "18:FD:74" to "MikroTik", "2C:C8:1B" to "MikroTik",
        "48:8F:5A" to "MikroTik", "4C:5E:0C" to "MikroTik", "64:D1:54" to "MikroTik",
        "74:4D:28" to "MikroTik", "B8:69:F4" to "MikroTik", "C4:AD:34" to "MikroTik",
        "CC:2D:E0" to "MikroTik", "D4:CA:6D" to "MikroTik", "DC:2C:6E" to "MikroTik",
        "E4:8D:8C" to "MikroTik",
        // Netgear / D-Link / Zyxel / DrayTek / Synology
        "00:14:6C" to "Netgear", "20:E5:2A" to "Netgear", "A0:40:A0" to "Netgear",
        "C4:04:15" to "Netgear", "00:17:9A" to "D-Link", "1C:7E:E5" to "D-Link",
        "28:10:7B" to "D-Link", "B8:A3:86" to "D-Link", "00:13:49" to "Zyxel",
        "5C:F4:AB" to "Zyxel", "BC:CF:4F" to "Zyxel", "00:1D:AA" to "DrayTek",
        "00:50:7F" to "DrayTek", "00:11:32" to "Synology", "90:09:D0" to "Synology",
        // Fortinet / Ruijie / Huawei / EnGenius
        "00:09:0F" to "Fortinet", "70:4C:A5" to "Fortinet", "90:6C:AC" to "Fortinet",
        "00:1A:A9" to "Ruijie", "58:69:6C" to "Ruijie", "80:05:88" to "Ruijie",
        "00:E0:FC" to "Huawei", "28:6E:D4" to "Huawei", "48:46:FB" to "Huawei",
        "88:CE:FA" to "Huawei", "00:02:6F" to "EnGenius", "88:DC:96" to "EnGenius",
        // Xiaomi / Apple / Samsung / Intel / Espressif / Raspberry Pi
        "04:CF:8C" to "Xiaomi", "28:6C:07" to "Xiaomi", "34:CE:00" to "Xiaomi",
        "64:09:80" to "Xiaomi", "78:11:DC" to "Xiaomi", "F0:B4:29" to "Xiaomi",
        "00:1C:B3" to "Apple", "3C:06:30" to "Apple", "A4:83:E7" to "Apple",
        "F0:18:98" to "Apple", "00:12:FB" to "Samsung", "34:23:BA" to "Samsung",
        "8C:F5:A3" to "Samsung", "B8:27:EB" to "Raspberry Pi", "DC:A6:32" to "Raspberry Pi",
        "E4:5F:01" to "Raspberry Pi", "24:0A:C4" to "Espressif IoT", "30:AE:A4" to "Espressif IoT",
        "A4:CF:12" to "Espressif IoT", "EC:FA:BC" to "Espressif IoT"
    )

    fun normalizeMac(raw: String): String =
        raw.trim().uppercase().replace("-", ":")

    fun lookupVendor(bssid: String): String {
        val norm = normalizeMac(bssid)
        if (norm.length < 8) return "未知廠商"
        val oui = norm.substring(0, 8)
        prefixes[oui]?.let { return it }
        // Check locally administered bit (2nd hex digit bit 1 = randomized/virtual BSSID)
        val secondChar = norm.getOrNull(1)?.digitToIntOrNull(16)
        if (secondChar != null && (secondChar and 0x02) != 0) {
            return "虛擬/多SSID BSSID"
        }
        return "未知廠商 ($oui)"
    }
}
