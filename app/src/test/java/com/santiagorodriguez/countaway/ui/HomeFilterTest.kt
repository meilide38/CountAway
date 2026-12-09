package com.santiagorodriguez.countaway.ui

import com.santiagorodriguez.countaway.model.CountMode
import com.santiagorodriguez.countaway.model.CountdownEvent
import com.santiagorodriguez.countaway.model.EventType
import com.santiagorodriguez.countaway.model.RepeatRule
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.LocalDate

class HomeFilterTest {
    private val today = LocalDate.of(2026, 12, 9)
    private val upcoming = event("upcoming", today.plusDays(5), CountMode.COUNT_DOWN)
    private val elapsed = event("elapsed", today.minusDays(5), CountMode.COUNT_DOWN)
    private val milestone = event("milestone", today.minusDays(400), CountMode.COUNT_UP)

    @Test
    fun allMatchesEveryEvent() {
        listOf(upcoming, elapsed, milestone).forEach {
            assertTrue(HomeFilter.ALL.matches(it, today))
        }
    }

    @Test
    fun countdownExcludesPastDates() {
        assertTrue(HomeFilter.COUNTDOWN.matches(upcoming, today))
        assertFalse(HomeFilter.COUNTDOWN.matches(elapsed, today))
        assertFalse(HomeFilter.COUNTDOWN.matches(milestone, today))
    }

    @Test
    fun pastOnlyMatchesElapsedCountdowns() {
        assertTrue(HomeFilter.PAST.matches(elapsed, today))
        assertFalse(HomeFilter.PAST.matches(upcoming, today))
        assertFalse(HomeFilter.PAST.matches(milestone, today))
    }

    @Test
    fun milestoneMatchesCountUpOnly() {
        assertTrue(HomeFilter.COUNT_UP.matches(milestone, today))
        assertFalse(HomeFilter.COUNT_UP.matches(upcoming, today))
    }

    @Test
    fun yearlyRecurrenceStaysUpcomingAfterTheAnchorDate() {
        val birthday = event("birthday", LocalDate.of(1990, 3, 3), CountMode.COUNT_DOWN, RepeatRule.YEARLY)
        assertTrue(HomeFilter.COUNTDOWN.matches(birthday, today))
        assertFalse(HomeFilter.PAST.matches(birthday, today))
    }

    private fun event(
        id: String,
        date: LocalDate,
        mode: CountMode,
        repeat: RepeatRule = RepeatRule.NONE,
    ) = CountdownEvent(
        id = id,
        title = id,
        date = date,
        type = EventType.EVENT,
        createdAt = Instant.parse("2026-01-01T00:00:00Z"),
        repeatRule = repeat,
        countMode = mode,
    )
}
