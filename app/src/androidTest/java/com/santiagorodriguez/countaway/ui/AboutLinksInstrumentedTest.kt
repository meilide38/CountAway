package com.santiagorodriguez.countaway.ui

import android.content.Intent
import android.graphics.Bitmap
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.santiagorodriguez.countaway.R
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class AboutLinksInstrumentedTest {
    @Test fun aboutPageShowsOnlyTheProjectHomepageLink() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        ActivityScenario.launch<AboutActivity>(Intent(context, AboutActivity::class.java)).use { scenario ->
            scenario.onActivity { activity ->
                val card = activity.findViewById<LinearLayout>(R.id.projectLinksCard)
                val website = activity.findViewById<Button>(R.id.websiteButton)
                val attribution = activity.findViewById<TextView>(R.id.aboutAuthorCredit)

                assertEquals(1, card.childCount)
                assertSame(card, website.parent)
                assertSame(card.parent, attribution.parent)
                val parent = card.parent as LinearLayout
                assertTrue(parent.indexOfChild(attribution) > parent.indexOfChild(card))
                assertEquals(activity.getString(R.string.about_author_name), attribution.text.toString())
                val installedVersion = activity.packageManager.getPackageInfo(activity.packageName, 0).versionName
                assertEquals(
                    activity.getString(R.string.about_version_compact, installedVersion),
                    activity.findViewById<TextView>(R.id.versionText).text.toString(),
                )
                assertEquals(
                    Gravity.CENTER_HORIZONTAL,
                    attribution.gravity and Gravity.HORIZONTAL_GRAVITY_MASK,
                )

                assertNotNull(card.background)
                assertEquals(activity.getString(R.string.about_website), website.text.toString())
                assertTrue(website.text.contains("项目") || website.text.contains("Project") ||
                    website.text.contains("Pàgina") || website.text.contains("Página"))
                assertFalse(website.text.contains("cajapersonal.org"))

                val density = activity.resources.displayMetrics.density
                assertTrue(website.isClickable)
                assertTrue(website.isFocusable)
                assertTrue(website.minimumHeight >= (48 * density).toInt())
            }
            instrumentation.waitForIdleSync()
            val evidenceDir = File(context.filesDir, "layout-evidence").apply { mkdirs() }
            val captured = runCatching {
                val bitmap = instrumentation.uiAutomation.takeScreenshot()
                    ?: error("UiAutomation screenshot unavailable")
                try {
                    File(evidenceDir, "candidate-about-preview.png").outputStream().use { stream ->
                        check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream))
                    }
                } finally {
                    bitmap.recycle()
                }
            }
            captured.exceptionOrNull()?.let { failure ->
                File(evidenceDir, "candidate-about-preview-unavailable.txt")
                    .writeText("screenshot_status=unavailable type=${failure.javaClass.simpleName}\n")
            }
        }
    }
}
