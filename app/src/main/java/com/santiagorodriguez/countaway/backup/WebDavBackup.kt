package com.santiagorodriguez.countaway.backup

import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.santiagorodriguez.countaway.data.CountdownRepository
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal object WebDavBackup {
    data class Config(val collectionUrl: String, val username: String, val password: String)
    private const val PREFS = "webdav_backup"
    private const val KEY = "encrypted_config"
    private const val KEY_ALIAS = "countaway_webdav_v1"
    private const val TIMEOUT = 20_000

    fun save(context: Context, config: Config) {
        val url = URL(config.collectionUrl)
        require(url.protocol.equals("https", true) && url.host.isNotBlank())
        require(config.collectionUrl.length <= 2048 && config.username.length <= 256 &&
            config.password.length <= 512)
        val bytes = JSONObject().put("url", config.collectionUrl.trimEnd('/'))
            .put("username", config.username).put("password", config.password).toString()
            .toByteArray(StandardCharsets.UTF_8)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        val encrypted = cipher.doFinal(bytes)
        check(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY, Base64.encodeToString(cipher.iv + encrypted, Base64.NO_WRAP)).commit())
        WebDavBackupScheduler.schedule(context)
    }

    fun configured(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).contains(KEY)

    private fun config(context: Context): Config {
        val packed = Base64.decode(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY, null) ?: error("WebDAV is not configured"), Base64.NO_WRAP)
        require(packed.size > 28)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, secretKey(), GCMParameterSpec(128, packed.copyOfRange(0, 12)))
        val json = JSONObject(String(cipher.doFinal(packed.copyOfRange(12, packed.size)), StandardCharsets.UTF_8))
        return Config(json.getString("url"), json.getString("username"), json.getString("password"))
    }

    fun disable(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY).commit()
        WebDavBackupScheduler.cancel(context)
    }

    fun backup(context: Context) {
        val c = config(context)
        val payload = CountdownRepository(context.applicationContext).exportPayload()
        val bytes = payload.toByteArray(StandardCharsets.UTF_8)
        val digest = sha256(bytes)
        val stamp = SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }.format(Date())
        val auth = "Basic " + Base64.encodeToString(
            (c.username + ":" + c.password).toByteArray(StandardCharsets.UTF_8), Base64.NO_WRAP)
        val target = URL(c.collectionUrl.trimEnd('/') + "/CountAway-" + stamp + ".json")
        val put = connection(target, "PUT", auth, bytes)
        check(put in 200..299) { "WebDAV upload failed (HTTP $put)" }
        val downloaded = connection(target, "GET", auth)
        check(sha256(downloaded) == digest && String(downloaded, StandardCharsets.UTF_8) == payload) {
            "WebDAV verification failed"
        }
    }

    private fun connection(url: URL, method: String, auth: String, body: ByteArray? = null): ByteArray {
        val c = url.openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = TIMEOUT
        c.readTimeout = TIMEOUT
        c.setRequestProperty("Authorization", auth)
        try {
            if (body != null) {
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                c.setFixedLengthStreamingMode(body.size)
                c.outputStream.use { it.write(body) }
            }
            check(c.responseCode in 200..299) { "WebDAV $method failed (HTTP ${c.responseCode})" }
            if (method == "PUT") return ByteArray(0)
            return c.inputStream.use { input ->
                val output = java.io.ByteArrayOutputStream()
                val buffer = ByteArray(8192)
                var total = 0
                while (true) {
                    val n = input.read(buffer)
                    if (n < 0) break
                    total += n
                    require(total <= 10 * 1024 * 1024) { "WebDAV backup exceeds 10 MB" }
                    output.write(buffer, 0, n)
                }
                output.toByteArray()
            }
        } finally { c.disconnect() }
    }

    private fun secretKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true).build())
        return generator.generateKey()
    }

    private fun sha256(bytes: ByteArray) = MessageDigest.getInstance("SHA-256")
        .digest(bytes).joinToString("") { "%02x".format(it) }
}

internal object WebDavBackupScheduler {
    private const val CHANGE_JOB = 1276211
    private const val PERIODIC_JOB = 1276212
    fun schedule(context: Context) {
        val app = context.applicationContext
        if (!WebDavBackup.configured(app)) return
        val scheduler = app.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
        val service = ComponentName(app, WebDavBackupJobService::class.java)
        if (scheduler.getPendingJob(PERIODIC_JOB) == null)
            scheduler.schedule(JobInfo.Builder(PERIODIC_JOB, service)
                .setPeriodic(15 * 60_000L).setPersisted(true).build())
        if (scheduler.getPendingJob(CHANGE_JOB) == null)
            scheduler.schedule(JobInfo.Builder(CHANGE_JOB, service).setMinimumLatency(60_000L).build())
    }
    fun cancel(context: Context) {
        val scheduler = context.applicationContext.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
        scheduler.cancel(CHANGE_JOB)
        scheduler.cancel(PERIODIC_JOB)
    }
}

class WebDavBackupJobService : android.app.job.JobService() {
    private val handler = android.os.Handler(android.os.Looper.getMainLooper())
    private val executor = java.util.concurrent.Executors.newSingleThreadExecutor()
    @Volatile private var running = false
    override fun onStartJob(params: android.app.job.JobParameters): Boolean {
        if (!WebDavBackup.configured(applicationContext) || running) return false
        running = true
        executor.execute {
            runCatching { WebDavBackup.backup(applicationContext) }
            running = false
            handler.post { jobFinished(params, false) }
        }
        return true
    }
    override fun onStopJob(params: android.app.job.JobParameters) = false
}
