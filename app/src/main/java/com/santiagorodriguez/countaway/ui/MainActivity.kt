package com.santiagorodriguez.countaway.ui

import android.app.AlertDialog
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.EditText
import android.widget.Button
import android.widget.ListView
import android.widget.TextView
import com.santiagorodriguez.countaway.R
import com.santiagorodriguez.countaway.backup.AutoBackupScheduler
import com.santiagorodriguez.countaway.countdown.CountdownEventOrder
import com.santiagorodriguez.countaway.countdown.CountdownTime
import com.santiagorodriguez.countaway.countdown.CountdownTimeSnapshot
import com.santiagorodriguez.countaway.data.CountdownDataProblem
import com.santiagorodriguez.countaway.data.CountdownIo
import com.santiagorodriguez.countaway.data.CountdownLoadResult
import com.santiagorodriguez.countaway.data.CountdownRepository
import com.santiagorodriguez.countaway.data.EventTransport
import com.santiagorodriguez.countaway.model.CountdownEvent
import com.santiagorodriguez.countaway.notification.ArrivalNotificationScheduler
import com.santiagorodriguez.countaway.notification.ArrivalNotifier
import com.santiagorodriguez.countaway.widget.CountdownWidgetProvider
import com.santiagorodriguez.countaway.widget.TimeWidgetProvider
import com.santiagorodriguez.countaway.widget.WidgetPinSetupActivity
import com.santiagorodriguez.countaway.widget.WidgetUpdateScheduler
import java.time.LocalDate
import android.widget.Toast
import com.santiagorodriguez.countaway.webdav.WebDavBackupEngine
import com.santiagorodriguez.countaway.webdav.WebDavClient
import com.santiagorodriguez.countaway.webdav.WebDavStore
import java.text.DateFormat
import java.util.Date

class MainActivity : BaseActivity() {
    private lateinit var repository: CountdownRepository
    private lateinit var adapter: CountdownEventAdapter
    private lateinit var eventActions: HomeEventActions
    private lateinit var countdownList: ListView
    private lateinit var emptyState: View
    private lateinit var emptyStateIcon: View
    private lateinit var emptyTitle: TextView
    private lateinit var emptyDescription: TextView
    private lateinit var addCountdownButton: Button
    private lateinit var languageButton: Button
    private lateinit var languageChooser: LanguageChooser
    private var webDavBusy = false
    private lateinit var renderedLanguage: String
    private var restoreLanguageFocus = false
    private var restoreLanguageAccessibilityFocus = false
    private lateinit var temporalInvalidationController: TemporalInvalidationController
    private lateinit var searchInput: EditText
    private lateinit var filterChips: Map<HomeFilter, TextView>
    private var allEvents: List<CountdownEvent> = emptyList()
    private var renderedToday: LocalDate = LocalDate.now()
    private var activeFilter: HomeFilter = HomeFilter.ALL
    private var searchQuery: String = ""
    private var loadGeneration = 0
    private val clockHandler = Handler(Looper.getMainLooper())
    private var clockVisible = false
    private val clockTick = object : Runnable {
        override fun run() {
            if (!clockVisible || isFinishing || isDestroyed) return
            if (adapter.hasTimedEvents()) {
                adapter.tickVisible(countdownList, CountdownTime.snapshot().now)
                clockHandler.postDelayed(this, 1_000L)
            }
        }
    }

    private fun scheduleClockTick() {
        clockHandler.removeCallbacks(clockTick)
        if (clockVisible && adapter.hasTimedEvents()) {
            clockHandler.postDelayed(clockTick, 1_000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        InsetUtils.applySystemBarPadding(findViewById(R.id.mainRoot))

        repository = CountdownRepository(this)
        eventActions = HomeEventActions(this,
            lastNonConfigurationInstance as? HomeEventActions.Session ?: HomeEventActions.Session(),
            ::openEditor, ::openWidgetPinSetup,
        ) { refreshTemporalState(CountdownTime.snapshot()) }
        adapter = CountdownEventAdapter(this, ::openWidgetPinSetup, ::openEditor, eventActions::show)
        countdownList = findViewById(R.id.countdownList)
        emptyState = findViewById(R.id.emptyState)
        emptyStateIcon = findViewById(R.id.emptyStateIcon)
        emptyTitle = findViewById(R.id.emptyTitle)
        emptyDescription = findViewById(R.id.emptyDescription)
        addCountdownButton = findViewById(R.id.addCountdownButton)
        languageButton = findViewById(R.id.languageButton)
        languageChooser = LanguageChooser(this, languageButton)
        renderedLanguage = LanguageManager.currentLanguageTag(this)
        restoreLanguageFocus = savedInstanceState?.getBoolean(STATE_LANGUAGE_FOCUS) ?: false
        restoreLanguageAccessibilityFocus = savedInstanceState?.getBoolean(STATE_LANGUAGE_ACCESSIBILITY_FOCUS) ?: false
        temporalInvalidationController = TemporalInvalidationController(this, ::refreshTemporalState)

        searchInput = findViewById(R.id.homeSearchInput)
        filterChips = mapOf(
            HomeFilter.ALL to findViewById(R.id.homeFilterAll),
            HomeFilter.COUNTDOWN to findViewById(R.id.homeFilterCountdown),
            HomeFilter.COUNT_UP to findViewById(R.id.homeFilterCountUp),
            HomeFilter.PAST to findViewById(R.id.homeFilterPast),
        )
        searchInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(text: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(text: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(text: Editable?) {
                searchQuery = text?.toString().orEmpty()
                applyView()
            }
        })
        filterChips.forEach { (candidate, chip) ->
            chip.setOnClickListener { selectFilter(candidate) }
        }
        findViewById<View>(R.id.calendarButton).setOnClickListener {
            startActivity(Intent(this, CalendarActivity::class.java))
        }

        countdownList.adapter = adapter
        countdownList.emptyView = emptyState
        countdownList.setOnItemClickListener { _, _, position, _ -> openEditor(adapter.getItem(position)) }
        countdownList.setOnItemLongClickListener { _, _, position, _ ->
            openWidgetPinSetup(adapter.getItem(position))
            true
        }
        selectFilter(HomeFilter.ALL)

        addCountdownButton.setOnClickListener {
            startActivity(Intent(this, EditorActivity::class.java))
        }
        findViewById<View>(R.id.themeButton).setOnClickListener { showThemePicker() }
        findViewById<View>(R.id.aboutButton).setOnClickListener {
            startActivity(Intent(this, AboutActivity::class.java))
        }
        findViewById<View>(R.id.webdavHomeUpload).setOnClickListener { uploadWebDavBackup() }
        findViewById<View>(R.id.webdavHomeRestore).setOnClickListener { restoreWebDavBackup() }
    }

    override fun onRetainNonConfigurationInstance(): Any = eventActions.session

    override fun onResume() {
        super.onResume()
        clockVisible = true
        if (LanguageManager.currentLanguageTag(this) != renderedLanguage) {
            recreate()
            return
        }
        runCatching { AutoBackupScheduler.ensureScheduled(applicationContext) }
        val snapshot = CountdownTime.snapshot()
        temporalInvalidationController.start(snapshot)
        refreshTemporalState(snapshot)
        eventActions.resume()
        languageChooser.render()
        renderThemeButton()
        renderWebDavHome()
        if (restoreLanguageFocus || restoreLanguageAccessibilityFocus) {
            languageButton.requestFocus()
            if (restoreLanguageAccessibilityFocus) {
                languageButton.performAccessibilityAction(AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS, null)
            }
            restoreLanguageFocus = false
            restoreLanguageAccessibilityFocus = false
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putBoolean(STATE_LANGUAGE_FOCUS, languageButton.hasFocus())
        outState.putBoolean(STATE_LANGUAGE_ACCESSIBILITY_FOCUS, languageButton.isAccessibilityFocused)
        super.onSaveInstanceState(outState)
    }

    override fun onPause() {
        clockVisible = false
        clockHandler.removeCallbacks(clockTick)
        eventActions.pause()
        temporalInvalidationController.stop()
        loadGeneration += 1
        super.onPause()
    }

    override fun onDestroy() {
        eventActions.close()
        languageChooser.dismiss()
        super.onDestroy()
    }

    private fun refreshTemporalState(snapshot: CountdownTimeSnapshot) {
        val generation = ++loadGeneration
        setAddEnabled(false)
        countdownList.isEnabled = false
        val context = applicationContext

        CountdownIo.submit(
            task = {
                val result = repository.loadResult()
                if (result is CountdownLoadResult.Success) {
                    ArrivalNotifier.reconcileVisibleNotifications(context, result.events, snapshot)
                }
                result
            },
            onComplete = { result ->
                if (generation != loadGeneration || isFinishing || isDestroyed) return@submit
                renderData(
                    result.getOrElse { CountdownLoadResult.Failure(CountdownDataProblem.CORRUPT) },
                    snapshot.today,
                )
            },
        )

        CountdownIo.execute {
            runCatching { CountdownWidgetProvider.updateAllWidgets(context, snapshot) }
            runCatching { TimeWidgetProvider.updateAllWidgets(context, snapshot) }
            runCatching { WidgetUpdateScheduler.ensureScheduled(context, snapshot) }
            runCatching { ArrivalNotificationScheduler.ensureScheduled(context, snapshot) }
        }
    }

    private fun renderData(result: CountdownLoadResult, today: LocalDate) {
        when (result) {
            is CountdownLoadResult.Success -> {
                eventActions.reconcileUndo(result.events)
                allEvents = result.events
                renderedToday = today
                countdownList.isEnabled = true
                setAddEnabled(true)
                applyView()
            }
            is CountdownLoadResult.Failure -> {
                allEvents = emptyList()
                renderedToday = today
                adapter.submit(emptyList(), today)
                clockHandler.removeCallbacks(clockTick)
                emptyStateIcon.visibility = View.GONE
                if (result.problem == CountdownDataProblem.UNSUPPORTED_SCHEMA) {
                    emptyTitle.setText(R.string.data_newer_version_title)
                    emptyDescription.setText(R.string.data_newer_version_description)
                } else {
                    emptyTitle.setText(R.string.data_error_title)
                    emptyDescription.setText(R.string.data_error_description)
                }
                countdownList.isEnabled = false
                setAddEnabled(false)
            }
        }
    }

    private fun selectFilter(next: HomeFilter) {
        activeFilter = next
        filterChips.forEach { (candidate, chip) ->
            val selected = candidate == activeFilter
            chip.isSelected = selected
            chip.setTextColor(getColor(if (selected) R.color.accent_text else R.color.secondary_text))
        }
        applyView()
    }

    /** Re-applies the active search text and filter to the loaded events. */
    private fun applyView() {
        val needle = searchQuery.trim()
        val visible = allEvents.filter { event ->
            activeFilter.matches(event, renderedToday) &&
                (needle.isEmpty() || event.title.contains(needle, ignoreCase = true))
        }
        adapter.submit(CountdownEventOrder.sortedForDisplay(visible, renderedToday), renderedToday)
        if (allEvents.isNotEmpty()) {
            val narrowed = needle.isNotEmpty() || activeFilter != HomeFilter.ALL
            if (visible.isEmpty() && narrowed) {
                emptyStateIcon.visibility = View.GONE
                emptyTitle.setText(R.string.home_no_match_title)
                emptyDescription.setText(R.string.home_no_match_description)
            } else {
                emptyStateIcon.visibility = View.VISIBLE
                emptyTitle.setText(R.string.empty_title)
                emptyDescription.setText(R.string.empty_description)
            }
        }
        scheduleClockTick()
    }

    private fun openEditor(event: CountdownEvent) {
        startActivity(Intent(this, EditorActivity::class.java).putExtra(EditorActivity.EXTRA_EVENT_ID, EventTransport.wireId(event.id)))
    }

    private fun openWidgetPinSetup(event: CountdownEvent) {
        startActivity(
            Intent(this, WidgetPinSetupActivity::class.java)
                .putExtra(WidgetPinSetupActivity.EXTRA_EVENT_ID, EventTransport.wireId(event.id)),
        )
    }

    private fun setAddEnabled(enabled: Boolean) {
        addCountdownButton.isEnabled = enabled
        addCountdownButton.alpha = if (enabled) 1f else 0.45f
    }

    private fun openWebDavSettings() {
        startActivity(Intent(this, WebDavSettingsActivity::class.java))
    }

    private fun uploadWebDavBackup() {
        if (webDavBusy) return
        if (runCatching { WebDavStore.read(applicationContext).config == null }.getOrDefault(true)) {
            openWebDavSettings()
            return
        }
        webDavBusy = true
        renderWebDavHome()
        val app = applicationContext
        com.santiagorodriguez.countaway.data.CountdownIo.submitDocument(
            task = {
                try {
                    WebDavBackupEngine.backupNow(app)
                } catch (error: Exception) {
                    runCatching { WebDavStore.update(app) { it.copy(lastError = webDavFailureName(error)) } }
                    throw error
                }
            },
            onComplete = { result ->
                webDavBusy = false
                if (isFinishing || isDestroyed) return@submitDocument
                result.fold(
                    onSuccess = { Toast.makeText(this, R.string.webdav_uploaded, Toast.LENGTH_LONG).show() },
                    onFailure = { Toast.makeText(this, webDavErrorMessage(it), Toast.LENGTH_LONG).show() },
                )
                renderWebDavHome()
            },
        )
    }

    private fun restoreWebDavBackup() {
        if (webDavBusy) return
        if (runCatching { WebDavStore.read(applicationContext).config == null }.getOrDefault(true)) {
            openWebDavSettings()
            return
        }
        webDavBusy = true
        renderWebDavHome()
        val app = applicationContext
        com.santiagorodriguez.countaway.data.CountdownIo.submitDocument(
            task = {
                val version = runCatching { WebDavBackupEngine.listBackups(app).firstOrNull()?.fileName }
                    .getOrNull()
                val payload = WebDavBackupEngine.fetchPayload(app, version ?: WebDavClient.FILE_NAME)
                payload to WebDavBackupEngine.previewCount(app, payload)
            },
            onComplete = { result ->
                webDavBusy = false
                if (isFinishing || isDestroyed) return@submitDocument
                result.fold(
                    onSuccess = { (payload, count) -> confirmHomeRestore(payload, count) },
                    onFailure = { error ->
                        runCatching { WebDavStore.update(app) { it.copy(lastError = webDavFailureName(error)) } }
                        Toast.makeText(this, webDavErrorMessage(error), Toast.LENGTH_LONG).show()
                        renderWebDavHome()
                    },
                )
            },
        )
    }

    private fun confirmHomeRestore(payload: String, count: Int) {
        AlertDialog.Builder(this)
            .setTitle(R.string.webdav_restore_confirm_title)
            .setMessage(getString(R.string.webdav_restore_confirm_message, count))
            .setNegativeButton(R.string.action_cancel, null)
            .setPositiveButton(R.string.webdav_restore_action) { _, _ ->
                webDavBusy = true
                renderWebDavHome()
                val app = applicationContext
                com.santiagorodriguez.countaway.data.CountdownIo.submit(
                    task = { WebDavBackupEngine.applyRestore(app, payload) },
                    onComplete = { result ->
                        webDavBusy = false
                        if (isFinishing || isDestroyed) return@submit
                        result.fold(
                            onSuccess = {
                                Toast.makeText(this, R.string.webdav_restored, Toast.LENGTH_LONG).show()
                                refreshTemporalState(CountdownTime.snapshot())
                            },
                            onFailure = { error ->
                                runCatching { WebDavStore.update(app) { it.copy(lastError = webDavFailureName(error)) } }
                                Toast.makeText(this, webDavErrorMessage(error), Toast.LENGTH_LONG).show()
                            },
                        )
                        renderWebDavHome()
                    },
                )
            }
            .show()
    }

    private fun renderWebDavHome() {
        if (!::countdownList.isInitialized || isFinishing || isDestroyed) return
        val state = runCatching { WebDavStore.read(applicationContext) }.getOrNull()
        val status = findViewById<TextView>(R.id.webdavHomeStatus)
        val error = findViewById<TextView>(R.id.webdavHomeError)
        if (state?.config == null) {
            status.setText(R.string.webdav_home_unconfigured)
            error.visibility = View.GONE
        } else {
            val lines = buildList {
                add(
                    if (state.lastVerified > 0L) getString(R.string.webdav_home_last_upload, formatWebDavDate(state.lastVerified))
                    else getString(R.string.webdav_never),
                )
                if (state.lastRestored > 0L) {
                    add(getString(R.string.webdav_home_last_restore, formatWebDavDate(state.lastRestored)))
                }
            }
            status.text = lines.joinToString("\n")
            val reason = state.lastError?.let(::webDavErrorText)
            error.visibility = if (reason == null) View.GONE else View.VISIBLE
            error.text = reason?.let { getString(R.string.webdav_home_error, it) }.orEmpty()
        }
        findViewById<View>(R.id.webdavHomeUpload).isEnabled = !webDavBusy
        findViewById<View>(R.id.webdavHomeRestore).isEnabled = !webDavBusy
    }

    private fun formatWebDavDate(timestamp: Long): String =
        DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(Date(timestamp))

    private fun webDavFailureName(error: Throwable): String =
        (error as? WebDavClient.WebDavException)?.failure?.name ?: "FAILED"

    private fun webDavErrorText(code: String): String = when (code) {
        "CONFIG" -> getString(R.string.webdav_error_config)
        "AUTH" -> getString(R.string.webdav_error_auth)
        "NOT_FOUND" -> getString(R.string.webdav_error_not_found)
        "NETWORK" -> getString(R.string.webdav_error_network)
        "TLS" -> getString(R.string.webdav_error_tls)
        "SERVER" -> getString(R.string.webdav_error_server)
        "RETENTION" -> getString(R.string.webdav_error_retention)
        "BUSY" -> getString(R.string.webdav_error_busy)
        else -> getString(R.string.webdav_error_failed)
    }

    private fun webDavErrorMessage(error: Throwable): String =
        webDavErrorText(webDavFailureName(error))

    private fun showThemePicker() {
        val anchor = findViewById<View>(R.id.themeButton)
        val focus = EditorDialogFocus(this).apply { capture(anchor) }
        val themes = ThemeManager.AppTheme.entries
        // An explicit app theme overrides the Activity; the application keeps the system night mode.
        val systemIsDark = (applicationContext.resources.configuration.uiMode and
            Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val systemMode = if (systemIsDark) R.string.widget_appearance_dark
            else R.string.widget_appearance_light
        val choices = listOf(
            DialogChoice(
                title = getString(R.string.widget_appearance_system),
                iconRes = R.drawable.ic_theme_device,
                subtitle = getString(R.string.theme_system_current, getString(systemMode)),
            ),
            DialogChoice(getString(R.string.widget_appearance_light), R.drawable.ic_theme_sun),
            DialogChoice(getString(R.string.widget_appearance_dark), R.drawable.ic_theme_moon),
        )
        val picker = AlertDialog.Builder(this)
            .setTitle(R.string.widget_appearance_label)
            .setSingleChoiceItems(DialogChoiceAdapter(this, choices), themes.indexOf(ThemeManager.currentTheme(this))) { dialog, which ->
                dialog.dismiss()
                ThemeManager.setTheme(this, themes[which])
            }
            .setNegativeButton(R.string.action_cancel, null)
            .create()
        picker.setOnDismissListener { focus.restore(anchor) }
        picker.show()
    }

    private fun renderThemeButton() {
        val button = findViewById<TextView>(R.id.themeButton)
        when (ThemeManager.currentTheme(this)) {
            ThemeManager.AppTheme.SYSTEM -> {
                button.text = "◐"
                button.contentDescription = getString(R.string.theme_follow_system)
            }
            ThemeManager.AppTheme.LIGHT -> {
                button.text = "☀"
                button.contentDescription = getString(R.string.widget_appearance_light)
            }
            ThemeManager.AppTheme.DARK -> {
                button.text = "☾"
                button.contentDescription = getString(R.string.widget_appearance_dark)
            }
        }
    }

    private companion object {
        const val STATE_LANGUAGE_FOCUS = "language_focus"
        const val STATE_LANGUAGE_ACCESSIBILITY_FOCUS = "language_accessibility_focus"
    }
}
