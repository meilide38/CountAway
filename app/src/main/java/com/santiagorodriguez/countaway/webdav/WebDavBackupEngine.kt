package com.santiagorodriguez.countaway.webdav

import android.content.Context
import com.santiagorodriguez.countaway.backup.AutoBackupFiles
import com.santiagorodriguez.countaway.data.CountdownImportSnapshot
import com.santiagorodriguez.countaway.data.CountdownMutations
import com.santiagorodriguez.countaway.data.CountdownRepository
import com.santiagorodriguez.countaway.data.CountdownStorageCodec
import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.StandardCharsets

/** Uploads and restores verified JSON documents; never runs on the UI thread. */
internal object WebDavBackupEngine {
    data class Outcome(val uploaded: Boolean, val verifiedAt: Long)
    data class BackupVersion(val fileName: String, val timestamp: Long)

    private val lock = Any()

    fun backupNow(context: Context): Outcome = synchronized(lock) {
        val app = context.applicationContext
        val state = WebDavStore.read(app)
        val config = state.config ?: throw WebDavClient.WebDavException(WebDavClient.Failure.CONFIG)
        val payload = CountdownRepository(app).exportPayload()
        val digest = AutoBackupFiles.sha256(payload.toByteArray(StandardCharsets.UTF_8))
        val client = WebDavClient(config)
        val existing = readVersionIndex(client)
        val timestamp = maxOf(System.currentTimeMillis(), (existing.firstOrNull()?.timestamp ?: 0L) + 1L)
        val versionName = "CountAway-backup-$timestamp.json"

        client.upload(versionName, payload)
        client.upload(WebDavClient.FILE_NAME, payload)
        val echoed = client.download(WebDavClient.FILE_NAME)
        CountdownStorageCodec.decodeForImport(echoed)
        check(AutoBackupFiles.sha256(echoed.toByteArray(StandardCharsets.UTF_8)) == digest) {
            "Remote copy does not match the uploaded backup"
        }

        val verifiedAt = System.currentTimeMillis()
        val retained = (listOf(BackupVersion(versionName, timestamp)) + existing)
            .distinctBy(BackupVersion::fileName)
            .sortedByDescending(BackupVersion::timestamp)
            .take(MAX_VERSIONS)
        val index = JSONObject().apply {
            put("version", INDEX_VERSION)
            put("versions", JSONArray().apply {
                retained.forEach { item ->
                    put(JSONObject().put("fileName", item.fileName).put("timestamp", item.timestamp))
                }
            })
        }
        client.upload(INDEX_FILE_NAME, index.toString())
        val retainedNames = retained.mapTo(mutableSetOf(), BackupVersion::fileName)
        (listOf(BackupVersion(versionName, timestamp)) + existing)
            .distinctBy(BackupVersion::fileName)
            .filterNot { it.fileName in retainedNames }
            .forEach { old -> runCatching { client.delete(old.fileName) } }

        WebDavStore.update(app) {
            it.copy(savedRevision = state.dirtyRevision, lastVerified = verifiedAt, lastError = null, retryCount = 0)
        }
        Outcome(true, verifiedAt)
    }

    /** Best-effort periodic upload; never throws so the SAF worker can still finish. */
    fun backupIfDue(context: Context) {
        val state = runCatching { WebDavStore.read(context.applicationContext) }.getOrNull() ?: return
        if (!state.enabled) return
        if (state.savedRevision >= state.dirtyRevision) return
        runCatching { backupNow(context) }.onFailure {
            val code = (it as? WebDavClient.WebDavException)?.failure?.name ?: "FAILED"
            runCatching { WebDavStore.update(context) { current -> current.copy(lastError = code, retryCount = current.retryCount + 1) } }
        }
    }

    fun probe(context: Context) {
        val config = WebDavStore.read(context.applicationContext).config
            ?: throw WebDavClient.WebDavException(WebDavClient.Failure.CONFIG)
        WebDavClient(config).probe()
    }

    fun listBackups(context: Context): List<BackupVersion> {
        val config = WebDavStore.read(context.applicationContext).config
            ?: throw WebDavClient.WebDavException(WebDavClient.Failure.CONFIG)
        return readVersionIndex(WebDavClient(config)).take(MAX_VERSIONS)
    }

    /** Downloads the selected remote document and validates it without touching stored events. */
    fun fetchPayload(context: Context, fileName: String = WebDavClient.FILE_NAME): String {
        val config = WebDavStore.read(context.applicationContext).config
            ?: throw WebDavClient.WebDavException(WebDavClient.Failure.CONFIG)
        val payload = WebDavClient(config).download(fileName)
        CountdownStorageCodec.decodeForImport(payload)
        return payload
    }

    fun previewCount(context: Context, payload: String): Int =
        CountdownRepository(context.applicationContext).previewImport(payload)

    /** Applies a previously validated payload through the same path as a file import. */
    fun applyRestore(context: Context, payload: String) {
        val app = context.applicationContext
        val snapshot = CountdownImportSnapshot.create(app)
        try {
            snapshot.write(payload)
            CountdownMutations(app).applyImport(snapshot)
            WebDavStore.update(app) { it.copy(lastRestored = System.currentTimeMillis(), lastError = null) }
        } finally {
            snapshot.clear()
        }
    }

    private fun readVersionIndex(client: WebDavClient): List<BackupVersion> {
        val raw = try {
            client.download(INDEX_FILE_NAME)
        } catch (error: WebDavClient.WebDavException) {
            if (error.failure == WebDavClient.Failure.NOT_FOUND) return emptyList()
            throw error
        }
        val root = JSONObject(raw)
        require(root.optInt("version") == INDEX_VERSION) { "Unsupported WebDAV backup index" }
        val entries = root.optJSONArray("versions") ?: return emptyList()
        return buildList {
            for (index in 0 until entries.length()) {
                val item = entries.optJSONObject(index) ?: continue
                val fileName = item.optString("fileName")
                val timestamp = item.optLong("timestamp", 0L)
                if (fileName.matches(Regex("CountAway-backup-[0-9]{13}\\.json")) && timestamp > 0L) {
                    add(BackupVersion(fileName, timestamp))
                }
            }
        }.distinctBy(BackupVersion::fileName).sortedByDescending(BackupVersion::timestamp)
    }

    private const val MAX_VERSIONS = 10
    private const val INDEX_VERSION = 1
    private const val INDEX_FILE_NAME = "CountAway-versions.json"
}
