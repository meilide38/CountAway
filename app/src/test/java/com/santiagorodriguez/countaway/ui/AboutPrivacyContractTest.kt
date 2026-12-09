package com.santiagorodriguez.countaway.ui

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class AboutPrivacyContractTest {

    @Test
    fun publicIdentityAndProjectCreditAreConsistent() {
        val activity = File("src/main/java/com/santiagorodriguez/countaway/ui/AboutActivity.kt").readText()
        val policy = File("../PRIVACY.md").readText()
        val readme = File("../README.md").readText()

        assertTrue(activity.contains("PROJECT_HOMEPAGE = \"https://github.com/meilide38\""))
        assertFalse(activity.contains("DONATE_WEBSITE"))
        assertFalse(activity.contains("santiagorodriguez.com"))
        assertEquals(3, policy.lines().count { it == "support@cajapersonal.org" })
        assertFalse(policy.contains("santiagorodriguez.com"))
        assertTrue(readme.contains("href=\"https://cajapersonal.org/donate/\""))
        assertTrue(readme.contains("https://github.com/meilide38"))

        val locales = listOf("values", "values-es", "values-ca", "values-zh-rCN")
        for (directory in locales) {
            val publicCredit = File("src/main/res/$directory/about_polish_strings.xml").readText()
            val legacyCredit = File("src/main/res/$directory/strings.xml").readText()
            assertTrue(
                "$directory visible credit mismatch",
                publicCredit.contains("<string name=\"about_author_name\">美丽的黑莓项目</string>"),
            )
            assertTrue(
                "$directory legacy credit mismatch",
                legacyCredit.contains("<string name=\"about_author\">美丽的黑莓项目</string>"),
            )
            assertFalse(
                "$directory still references the retired website",
                (publicCredit + legacyCredit).contains("santiagorodriguez.com"),
            )
        }
    }

    @Test
    fun aboutPageExposesOnlyTheProjectHomepageLink() {
        val support = File("src/main/res/layout/view_about_support.xml").readText()
        val strings = File("src/main/res/values/about_polish_strings.xml").readText()
        val activity = File("src/main/java/com/santiagorodriguez/countaway/ui/AboutActivity.kt").readText()
        val policy = File("../PRIVACY.md").readText()

        assertTrue(support.contains("android:id=\"@+id/projectLinksCard\""))
        assertFalse(support.contains("android:id=\"@+id/projectLinksRow\""))
        assertTrue(support.contains("android:id=\"@+id/websiteButton\""))
        assertFalse(support.contains("android:id=\"@+id/privacyButton\""))
        assertTrue(support.contains("android:id=\"@+id/aboutAuthorCredit\""))
        assertTrue(support.contains("@string/about_author_name"))
        assertFalse(support.contains("@string/about_project_links_title"))
        assertTrue(support.contains("android:drawableStart=\"@drawable/ic_about_website\""))
        assertFalse(support.contains("android:drawableStart=\"@drawable/ic_about_privacy\""))
        assertTrue(File("src/main/res/drawable/ic_about_website.xml").readText().contains("android:pathData"))
        assertTrue(strings.contains("<string name=\"about_website\">Project homepage</string>"))
        assertTrue(File("src/main/res/values-es/about_polish_strings.xml").readText()
            .contains("<string name=\"about_website\">Página del proyecto</string>"))
        assertTrue(File("src/main/res/values-ca/about_polish_strings.xml").readText()
            .contains("<string name=\"about_website\">Pàgina del projecte</string>"))
        assertFalse(support.contains("countaway.cajapersonal.org"))
        assertTrue(activity.contains("R.id.websiteButton"))
        assertTrue(activity.contains("PROJECT_HOMEPAGE = \"https://github.com/meilide38\""))
        assertFalse(activity.contains("R.id.privacyButton"))
        assertFalse(activity.contains("R.string.privacy_policy_url"))
        assertTrue(policy.contains("# CountAway Privacy Policy"))
        assertTrue(policy.contains("## English"))
        assertTrue(policy.contains("## Español"))
        assertTrue(policy.contains("## Català"))
        assertFalse(policy.contains("Google Play"))
    }
}
