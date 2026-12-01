package com.santiagorodriguez.countaway.webdav

import android.content.Context
import org.json.JSONObject

/**
 * One atomic preferences document for the optional WebDAV mirror.
 * Credentials live in the app's private storage; no other component reads them.
 */
internal object WebDavStore {
    data class Config(
        val baseUrl: String,
        val userName: String,
        val password: String,
    )

    data class State(
        val config: Config? = null,
        val autoBackup: Boolean = true,
        val dirtyRevision: Long = 0,
        val savedRevision: Long = 0,
        val lastVerified: Long = 0,
        val lastError: String? = null,
    ) {
        val enabled: Boolean get() = autoBackup && config != null
    }

    private val lock = Any()
    private const val PREFERENCES = "countaway_webdav"
    private const val STATE_KEY = "configuration_v1"

    fun read(context: Context): State = synchronized(lock) { readUnsafe(context) }

    fun write(context: Context, state: State): State = synchronized(lock) {
        persist(context, state)
        state
    }

    fun update(context: Context, transform: (State) -> State): State = synchronized(lock) {
        val replacement = transform(readUnsafe(context))
        persist(context, replacement)
        replacement
    }

    fun isEnabled(context: Context): Boolean =
        runCatching { read(context).enabled }.getOrDefault(false)

    private fun persist(context: Context, state: State) {
        check(context.applicationContext
            .getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .edit().putString(STATE_KEY, encode(state).toString()).commit()) {
            "WebDAV settings were not saved"
        }
    }

    private fun readUnsafe(context: Context): State {
        val saved = context.applicationContext
            .getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
            .getString(STATE_KEY, null) ?: return State()
        val o = JSONObject(saved)
        require(o.getInt("version") == 1) { "Unsupported WebDAV metadata" }
        val config = o.optJSONObject("config")?.let {
            Config(
                baseUrl = it.getString("baseUrl"),
                userName = it.optString("userName"),
                password = it.optString("password"),
            )
        }
        return State(
            config = config,
            autoBackup = o.optBoolean("autoBackup", true),
            dirtyRevision = o.optLong("dirtyRevision", 0),
            savedRevision = o.optLong("savedRevision", 0),
            lastVerified = o.optLong("lastVerified", 0),
            lastError = o.optString("lastError").takeIf(String::isNotBlank),
        )
    }

    private fun encode(state: State) = JSONObject().apply {
        put("version", 1)
        put("config", state.config?.let {
            JSONObject().apply {
                put("baseUrl", it.baseUrl)
                put("userName", it.userName)
                put("password", it.password)
            }
        })
        put("autoBackup", state.autoBackup)
        put("dirtyRevision", state.dirtyRevision)
        put("savedRevision", state.savedRevision)
        put("lastVerified", state.lastVerified)
        put("lastError", state.lastError ?: "")
    }
}
