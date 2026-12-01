package com.santiagorodriguez.countaway.ui

import android.app.AlertDialog
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import com.santiagorodriguez.countaway.R
import com.santiagorodriguez.countaway.backup.AutoBackupScheduler
import com.santiagorodriguez.countaway.data.CountdownDataException
import com.santiagorodriguez.countaway.data.CountdownDataProblem
import com.santiagorodriguez.countaway.data.RetainedOperation
import com.santiagorodriguez.countaway.webdav.WebDavBackupEngine
import com.santiagorodriguez.countaway.webdav.WebDavClient
import com.santiagorodriguez.countaway.webdav.WebDavStore
import java.text.DateFormat
import java.util.Date

/** Optional off-device mirror. Manual upload/restore plus a best-effort automatic upload. */
class WebDavSettingsActivity : BaseActivity() {

    private class Outcome(
        val messageRes: Int = 0,
        val payload: String? = null,
        val count: Int = 0,
    )

    private class Session {
        val work = RetainedOperation<Outcome>()
    }

    private lateinit var session: Session
    private lateinit var urlField: EditText
    private lateinit var userField: EditText
    private lateinit var passField: EditText
    private lateinit var autoCheck: CheckBox
    private var resumed = false
    private var pendingRestore: AlertDialog? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_webdav_settings)
        InsetUtils.applySystemBarPadding(findViewById(R.id.webdavRoot))
        session = lastNonConfigurationInstance as? Session ?: Session()
        session.work.onChanged = ::consumeResult

        urlField = findViewById(R.id.webdavUrl)
        userField = findViewById(R.id.webdavUser)
        passField = findViewById(R.id.webdavPassword)
        autoCheck = findViewById(R.id.webdavAuto)

        findViewById<View>(R.id.webdavBack).setOnClickListener { finish() }
        findViewById<Button>(R.id.webdavSave).setOnClickListener { saveAndTest() }
        findViewById<Button>(R.id.webdavBackupNow).setOnClickListener { backupNow() }
        findViewById<Button>(R.id.webdavRestore).setOnClickListener { restore() }

        loadConfig()
        render()
    }

    override fun onRetainNonConfigurationInstance(): Any = session

    override fun onResume() {
        super.onResume()
        resumed = true
        consumeResult()
        render()
    }

    override fun onPause() {
        resumed = false
        pendingRestore?.dismiss()
        pendingRestore = null
        super.onPause()
    }

    override fun onDestroy() {
        session.work.onChanged = null
        super.onDestroy()
    }

    private fun loadConfig() {
        val state = runCatching { WebDavStore.read(applicationContext) }.getOrNull() ?: return
        urlField.setText(state.config?.baseUrl.orEmpty())
        userField.setText(state.config?.userName.orEmpty())
        passField.setText(state.config?.password.orEmpty())
        autoCheck.isChecked = state.autoBackup
    }

    private fun saveAndTest() {
        if (session.work.running) return
        val url = urlField.text.toString().trim()
        if (!url.startsWith("https://") && !url.startsWith("http://")) {
            toast(R.string.webdav_error_config)
            return
        }
        val normalized = if (url.endsWith("/")) url else "$url/"
        val app = applicationContext
        val saved = runCatching {
            WebDavStore.write(app, WebDavStore.read(app).copy(
                config = WebDavStore.Config(
                    baseUrl = normalized,
                    userName = userField.text.toString().trim(),
                    password = passField.text.toString(),
                ),
                autoBackup = autoCheck.isChecked,
            ))
        }.getOrElse {
            toast(R.string.webdav_error_failed)
            return
        }
        session.work.startDocument {
            try {
                WebDavBackupEngine.probe(app)
            } catch (error: Exception) {
                runCatching { WebDavStore.update(app) { it.copy(lastError = failureName(error)) } }
                throw error
            }
            runCatching { AutoBackupScheduler.ensureScheduled(app) }
            Outcome(R.string.webdav_test_ok)
        }
        render()
    }

    private fun backupNow() {
        if (session.work.running) return
        val app = applicationContext
        session.work.startDocument {
            try {
                WebDavBackupEngine.backupNow(app)
            } catch (error: Exception) {
                runCatching { WebDavStore.update(app) { it.copy(lastError = failureName(error)) } }
                throw error
            }
            Outcome(R.string.webdav_uploaded)
        }
        render()
    }

    private fun restore() {
        if (session.work.running) return
        val app = applicationContext
        session.work.startDocument {
            val payload = WebDavBackupEngine.fetchPayload(app)
            val count = WebDavBackupEngine.previewCount(app, payload)
            Outcome(payload = payload, count = count)
        }
        render()
    }

    private fun consumeResult() {
        if (!resumed || isFinishing || isDestroyed) return
        session.work.takeResult()?.fold(
            onSuccess = { outcome ->
                if (outcome.payload != null) confirmRestore(outcome.payload, outcome.count)
                else if (outcome.messageRes != 0) toast(outcome.messageRes)
            },
            onFailure = { error -> toast(messageFor(error)) },
        )
        render()
    }

    private fun confirmRestore(payload: String, count: Int) {
        val app = applicationContext
        pendingRestore = AlertDialog.Builder(this)
            .setTitle(R.string.webdav_restore_confirm_title)
            .setMessage(getString(R.string.webdav_restore_confirm_message, count))
            .setNegativeButton(R.string.action_cancel, null)
            .setPositiveButton(R.string.webdav_restore_action) { _, _ ->
                session.work.start {
                    WebDavBackupEngine.applyRestore(app, payload)
                    Outcome(R.string.webdav_restored)
                }
            }
            .create()
            .also { DialogPresentation.polish(it) }
        pendingRestore?.show()
    }

    private fun render() {
        if (!::session.isInitialized) return
        val busy = session.work.running
        findViewById<View>(R.id.webdavProgress).visibility = if (busy) View.VISIBLE else View.GONE
        for (id in listOf(R.id.webdavSave, R.id.webdavBackupNow, R.id.webdavRestore)) {
            findViewById<View>(id).isEnabled = !busy
        }
        val state = runCatching { WebDavStore.read(applicationContext) }.getOrNull()
        val error = findViewById<TextView>(R.id.webdavError)
        val errorText = errorFor(state?.lastError)
        error.visibility = if (errorText != null) View.VISIBLE else View.GONE
        error.text = errorText.orEmpty()
        findViewById<TextView>(R.id.webdavVerified).text =
            if (state != null && state.lastVerified > 0L)
                getString(R.string.webdav_last_verified, formatDate(state.lastVerified))
            else getString(R.string.webdav_never)
        findViewById<TextView>(R.id.webdavStatus).setText(
            if (state?.config != null) R.string.webdav_configured else R.string.webdav_not_configured)
    }

    private fun errorFor(code: String?): String? = when (code) {
        null -> null
        "CONFIG" -> getString(R.string.webdav_error_config)
        "AUTH" -> getString(R.string.webdav_error_auth)
        "NOT_FOUND" -> getString(R.string.webdav_error_not_found)
        "NETWORK" -> getString(R.string.webdav_error_network)
        "TLS" -> getString(R.string.webdav_error_tls)
        else -> getString(R.string.webdav_error_failed)
    }

    private fun messageFor(error: Throwable): Int = when {
        error is WebDavClient.WebDavException -> when (error.failure) {
            WebDavClient.Failure.CONFIG -> R.string.webdav_error_config
            WebDavClient.Failure.AUTH -> R.string.webdav_error_auth
            WebDavClient.Failure.NOT_FOUND -> R.string.webdav_error_not_found
            WebDavClient.Failure.NETWORK -> R.string.webdav_error_network
            WebDavClient.Failure.TLS -> R.string.webdav_error_tls
            WebDavClient.Failure.SERVER -> R.string.webdav_error_server
        }
        error is CountdownDataException && error.problem == CountdownDataProblem.UNSUPPORTED_SCHEMA ->
            R.string.backup_import_newer_version
        error is CountdownDataException -> R.string.webdav_error_invalid
        else -> R.string.webdav_error_failed
    }

    private fun failureName(error: Throwable): String =
        (error as? WebDavClient.WebDavException)?.failure?.name ?: "FAILED"

    private fun formatDate(whenUtc: Long): String =
        DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(Date(whenUtc))

    private fun toast(res: Int) = Toast.makeText(this, res, Toast.LENGTH_LONG).show()
}
