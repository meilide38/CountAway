package com.santiagorodriguez.countaway.webdav

import android.content.Context
import com.santiagorodriguez.countaway.backup.AutoBackupFiles
import com.santiagorodriguez.countaway.data.CountdownImportSnapshot
import com.santiagorodriguez.countaway.data.CountdownMutations
import com.santiagorodriguez.countaway.data.CountdownRepository
import com.santiagorodriguez.countaway.data.CountdownStorageCodec
import java.nio.charset.StandardCharsets

/** Uploads and restores one verified JSON document; never runs on the UI thread. */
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
        val versionName = "CountAway-backup-${System.currentTimeMillis()}.json"
        client.upload(versionName, payload)
        client.upload(WebDavClient.FILE_NAME, payload)
        val echoed = client.download(WebDavClient.FILE_NAME)
        CountdownStorageCodec.decodeForImport(echoed)
        check(AutoBackupFiles.sha256(echoed.toByteArray(StandardCharsets.UTF_8)) == digest) {
            "Remote copy does not match the uploaded backup"
        }
        val verifiedAt = System.currentTimeMillis()
        WebDavStore.update(app) {
            it.copy(savedRevision = state.dirtyRevision, lastVerified = verifiedAt, lastError = null, retryCount = 0)
        }
        runCatching {
            client.listBackups().drop(WebDavBackupEngine.MAX_VERSIONS).forEach(client::delete)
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
        return WebDavClient(config).listBackups().mapNotNull { name ->
            name.removePrefix("CountAway-backup-").removeSuffix(".json").toLongOrNull()
                ?.let { BackupVersion(name, it) }
        }.sortedByDescending(BackupVersion::timestamp).take(MAX_VERSIONS)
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

    private const val MAX_VERSIONS = 10
}
