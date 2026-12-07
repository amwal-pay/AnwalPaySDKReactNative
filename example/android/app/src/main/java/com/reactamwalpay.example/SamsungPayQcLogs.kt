package com.reactamwalpay.example

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import android.widget.Toast
import androidx.core.content.FileProvider
import java.io.File
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * TEMPORARY QC helper: collects this app's own Android log (Samsung Pay SDK
 * "SPAYSDK" lines + the Amwal SDK's SamsungPayHandler lines, which carry the
 * exact Samsung error reason) plus device / Samsung Wallet / app-registration
 * facts, saves it to a .txt file and opens the share sheet.
 *
 * Delete this file (with SamsungPayQcLogsModule, its JS button, FileProvider and qc_logs_paths.xml) once
 * the Samsung Pay issue is solved.
 */
object SamsungPayQcLogs {

    private const val SAMSUNG_LINE =
        "(?i)(SPAYSDK|SamsungPay|SAMSUNG_PAY|spay|samsung)"
    private const val GOOGLE_LINE =
        "(?i)(GooglePay|GOOGLE_PAY|google_pay|PaymentsClient|isReadyToPay|loadPaymentData|" +
            "gms\\.wallet|com\\.google\\.android\\.apps\\.walletnfcrel|tapandpay|Wallet)"
    private const val MAX_LOG_LINES = 5000

    fun share(activity: Activity, extraSection: String? = null) {
        Toast.makeText(activity, "Collecting Samsung Pay / Google Pay logs…", Toast.LENGTH_SHORT).show()
        Thread {
            val result = runCatching {
                val file = writeReport(activity, extraSection)
                FileProvider.getUriForFile(
                    activity, "${activity.packageName}.qclogs.fileprovider", file
                )
            }
            activity.runOnUiThread {
                result.onSuccess { uri ->
                    val send = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        // Lets the share sheet and the target app read the file.
                        clipData = ClipData.newRawUri("Wallet logs", uri)
                        putExtra(Intent.EXTRA_SUBJECT, "Samsung Pay / Google Pay logs - ${activity.packageName}")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    activity.startActivity(Intent.createChooser(send, "Share wallet logs"))
                }.onFailure {
                    Toast.makeText(activity, "Could not collect logs: ${it.message}", Toast.LENGTH_LONG).show()
                }
            }
        }.start()
    }

    private fun writeReport(activity: Activity, extraSection: String?): File {
        val log = readOwnLog()
        val samsungRegex = Regex(SAMSUNG_LINE)
        val googleRegex = Regex(GOOGLE_LINE)
        val samsungLines = log.filter { samsungRegex.containsMatchIn(it) }
        val googleLines = log.filter { googleRegex.containsMatchIn(it) }

        val report = buildString {
            appendLine("=== Samsung Pay / Google Pay QC report ===")
            appendLine("Generated: ${SimpleDateFormat("yyyy-MM-dd HH:mm:ss Z", Locale.US).format(Date())}")
            appendLine()
            appendLine("--- App ---")
            appendLine(appInfo(activity))
            appendLine("--- Device ---")
            appendLine("Device: ${Build.MANUFACTURER} ${Build.MODEL} (${Build.DEVICE})")
            appendLine("Android: ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT}), build ${Build.DISPLAY}")
            appendLine()
            appendLine("--- Google Pay apps ---")
            for (pkg in listOf(
                "com.google.android.gms",
                "com.google.android.apps.walletnfcrel"
            )) {
                appendLine("$pkg: ${installedVersion(activity, pkg)}")
            }
            appendLine()
            appendLine("--- Samsung apps ---")
            for (pkg in listOf(
                "com.samsung.android.spay",
                "com.samsung.android.spaylite",
                "com.samsung.android.samsungpay.gear"
            )) {
                appendLine("$pkg: ${installedVersion(activity, pkg)}")
            }
            appendLine()
            if (!extraSection.isNullOrBlank()) {
                appendLine("--- App in-memory logs ---")
                appendLine(extraSection)
                appendLine()
            }
            appendLine("--- Samsung Pay log lines (${samsungLines.size}) ---")
            samsungLines.forEach { appendLine(it) }
            appendLine()
            appendLine("--- Google Pay log lines (${googleLines.size}) ---")
            googleLines.forEach { appendLine(it) }
            appendLine()
            appendLine("--- Full app log (last ${log.size} lines) ---")
            log.forEach { appendLine(it) }
        }

        val dir = File(activity.cacheDir, "qc_logs").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() }
        val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
        return File(dir, "wallet_logs_$stamp.txt").apply { writeText(report) }
    }

    /** An app may always read its own process's log lines; no permission needed. */
    private fun readOwnLog(): List<String> {
        val process = ProcessBuilder(
            "logcat", "-d", "-v", "threadtime",
            "--pid=${Process.myPid()}", "-t", MAX_LOG_LINES.toString()
        ).redirectErrorStream(true).start()
        return process.inputStream.bufferedReader().readLines()
    }

    private fun appInfo(activity: Activity): String = buildString {
        val pm = activity.packageManager
        val pkg = activity.packageName
        val info = pm.getPackageInfo(pkg, 0)
        appendLine("Package: $pkg")
        appendLine("Version: ${info.versionName}")
        val debuggable = activity.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
        appendLine("Build: ${if (debuggable) "debug" else "release"}")
        appendLine("Signing SHA-256: ${signingSha256(activity)}")

        val meta = pm.getApplicationInfo(pkg, PackageManager.GET_META_DATA).metaData
        appendLine("spay_service_id: ${meta?.get("spay_service_id") ?: "(not declared)"}")
        appendLine("spay_sdk_api_level: ${meta?.get("spay_sdk_api_level") ?: "(not declared)"}")
        appendLine("debug_mode: ${meta?.get("debug_mode") ?: "(not declared)"}")
        val key = meta?.get("spay_debug_api_key")?.toString()
        appendLine("spay_debug_api_key: ${if (key.isNullOrBlank()) "(absent)" else "present"}")
    }

    @Suppress("DEPRECATION")
    private fun signingSha256(activity: Activity): String = runCatching {
        val pm = activity.packageManager
        val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            pm.getPackageInfo(activity.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
                .signingInfo?.apkContentsSigners
        } else {
            pm.getPackageInfo(activity.packageName, PackageManager.GET_SIGNATURES).signatures
        }
        signatures?.joinToString(", ") { sig ->
            MessageDigest.getInstance("SHA-256").digest(sig.toByteArray())
                .joinToString(":") { "%02X".format(it) }
        } ?: "(unknown)"
    }.getOrElse { "(error: ${it.message})" }

    private fun installedVersion(activity: Activity, pkg: String): String = runCatching {
        val info = activity.packageManager.getPackageInfo(pkg, 0)
        "installed, version ${info.versionName}"
    }.getOrElse { "not installed / not visible" }
}
