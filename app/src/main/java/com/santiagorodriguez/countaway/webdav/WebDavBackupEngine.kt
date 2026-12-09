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
import java.util.UUID

/** Uploads and restores verified JSON documents; never runs on the UI thread. */
internal object WebDavBackupEngine {
    data class Outcome(val uploaded: Boolean, val verifiedAt: Long)
    data class BackupVersion(val fileName: String, val timestamp: Long)
    private data class VersionIndex(
        val versions: List<BackupVersion> = emptyList(),
        val pendingDeletions: List<String> = emptyList(),
    )

    private val lock = Any()

    fun backupNow(context: Context): Outcome = synchronized(lock) {
        val app = context.applicationContext
        val state = WebDavStore.read(app)
        val config = state.config ?: throw WebDavClient.WebDavException(WebDavClient.Failure.CONFIG)
        val payload = CountdownRepository(app).exportPayload()
        val digest = AutoBackupFiles.sha256(payload.toByteArray(StandardCharsets.UTF_8))
        val client = WebDavClient(config)
        val initialIndex = readVersionIndex(client)
        val timestamp = maxOf(System.currentTimeMillis(), (initialIndex.versions.firstOrNull()?.timestamp ?: 0L) + 1L)
        val versionName = "CountAway-backup-$timestamp-${UUID.randomUUID().toString().take(8)}.json"

        client.upload(versionName, payload)
        client.upload(WebDavClient.FILE_NAME, payload)
        val echoed = client.download(WebDavClient.FILE_NAME)
        CountdownStorageCodec.decodeForImport(echoed)
        check(AutoBackupFiles.sha256(echoed.toByteArray(StandardCharsets.UTF_8)) == digest) {
            "Remote copy does not match the uploaded backup"
        }

        // Re-read immediately before publishing so writes from other devices are merged.
        val latestIndex = readVersionIndex(client)
        val candidates = listOf(BackupVersion(versionName, timestamp)) + latestIndex.versions + initialIndex.versions
        val retained = mergeVersions(candidates)
        val retainedNames = retained.mapTo(mutableSetOf(), BackupVersion::fileName)
        val evicted = candidates.distinctBy(BackupVersion::fileName)
            .filterNot { it.fileName in retainedNames }
            .map(BackupVersion::fileName)
        val pending = (initialIndex.pendingDeletions + latestIndex.pendingDeletions + evicted).distinct()
        writeVersionIndex(client, retained, pending)

        // Keep failed DELETEs in the index so a later upload can retry them.
        val failedDeletes = pending.filter { name -> runCatching { client.delete(name) }.isFailure }
        val afterCleanup = readVersionIndex(client)
        val finalCandidates = listOf(BackupVersion(versionName, timestamp)) + afterCleanup.versions + retained
        val finalRetained = mergeVersions(finalCandidates)
        val finalNames = finalRetained.mapTo(mutableSetOf(), BackupVersion::fileName)
        val finalEvicted = finalCandidates.distinctBy(BackupVersion::fileName)
            .filterNot { it.fileName in finalNames }
            .map(BackupVersion::fileName)
        val concurrentPending = afterCleanup.pendingDeletions.filterNot { it in pending }
        val finalPending = (failedDeletes + concurrentPending + finalEvicted).distinct()
        writeVersionIndex(client, finalRetained, finalPending)

        // A concurrent writer may replace the index after our first PUT. Repair once
        // by merging the observed index with this upload before considering it committed.
        var confirmed = readVersionIndex(client)
        if (confirmed.versions.none { it.fileName == versionName }) {
            val repaired = mergeVersions(confirmed.versions + finalRetained + BackupVersion(versionName, timestamp))
            val repairedNames = repaired.mapTo(mutableSetOf(), BackupVersion::fileName)
            val repairEvicted = (confirmed.versions + finalRetained)
                .distinctBy(BackupVersion::fileName)
                .filterNot { it.fileName in repairedNames }
                .map(BackupVersion::fileName)
            writeVersionIndex(client, repaired, (finalPending + repairEvicted).distinct())
            confirmed = readVersionIndex(client)
        }
        check(confirmed.versions.any { it.fileName == versionName }) {
            "The remote backup index could not be updated"
        }

        val verifiedAt = System.currentTimeMillis()
        WebDavStore.update(app) {
            it.copy(
                savedRevision = state.dirtyRevision,
                lastVerified = verifiedAt,
                lastError = if (confirmed.pendingDeletions.isEmpty()) null else "RETENTION",
                retryCount = 0,
            )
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
        val client = WebDavClient(config)
        val index = readVersionIndex(client)
        val latest = try {
            client.download(WebDavClient.FILE_NAME)
            BackupVersion(WebDavClient.FILE_NAME, 0L)
        } catch (error: WebDavClient.WebDavException) {
            if (error.failure == WebDavClient.Failure.NOT_FOUND) null else throw error
        }
        return (listOfNotNull(latest) + index.versions)
            .distinctBy(BackupVersion::fileName)
            .take(MAX_VERSIONS + 1)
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

    private fun readVersionIndex(client: WebDavClient): VersionIndex {
        val raw = try {
            client.download(INDEX_FILE_NAME)
        } catch (error: WebDavClient.WebDavException) {
            if (error.failure == WebDavClient.Failure.NOT_FOUND) return VersionIndex()
            throw error
        }
        val root = JSONObject(raw)
        require(root.optInt("version") == INDEX_VERSION) { "Unsupported WebDAV backup index" }
        val entries = root.optJSONArray("versions")
        val versions = buildList {
            if (entries != null) {
                for (index in 0 until entries.length()) {
                    val item = entries.optJSONObject(index) ?: continue
                    val fileName = item.optString("fileName")
                    val timestamp = item.optLong("timestamp", 0L)
                    if (isBackupFileName(fileName) && timestamp > 0L) {
                        add(BackupVersion(fileName, timestamp))
                    }
                }
            }
        }.distinctBy(BackupVersion::fileName).sortedByDescending(BackupVersion::timestamp)
        val pending = root.optJSONArray("pendingDeletions")
        val deletions = buildList {
            if (pending != null) {
                for (index in 0 until pending.length()) {
                    val name = pending.optString(index)
                    if (isBackupFileName(name)) add(name)
                }
            }
        }.distinct()
        return VersionIndex(versions, deletions)
    }

    private fun writeVersionIndex(client: WebDavClient, versions: List<BackupVersion>, pending: List<String>) {
        val index = JSONObject().apply {
            put("version", INDEX_VERSION)
            put("versions", JSONArray().apply {
                versions.forEach { item ->
                    put(JSONObject().put("fileName", item.fileName).put("timestamp", item.timestamp))
                }
            })
            put("pendingDeletions", JSONArray().apply { pending.forEach { put(it) } })
        }
        client.upload(INDEX_FILE_NAME, index.toString())
    }

    private fun mergeVersions(candidates: List<BackupVersion>): List<BackupVersion> =
        candidates.distinctBy(BackupVersion::fileName)
            .sortedByDescending(BackupVersion::timestamp)
            .take(MAX_VERSIONS)

    private fun isBackupFileName(name: String): Boolean =
        name.matches(Regex("CountAway-backup-[0-9]{13}(?:-[a-f0-9]{8})?\\.json"))

    private const val MAX_VERSIONS = 10
    private const val INDEX_VERSION = 1
    private const val INDEX_FILE_NAME = "CountAway-versions.json"
}
