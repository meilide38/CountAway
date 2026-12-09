package com.santiagorodriguez.countaway.countdown

import com.santiagorodriguez.countaway.model.CountdownEvent
import com.santiagorodriguez.countaway.model.EventType
import com.santiagorodriguez.countaway.model.RepeatRule
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth

class MonthEventIndexTest {
    @Test
    fun oneOffEventAppearsOnlyInItsMonth() {
        val event = event(LocalDate.of(2026, 12, 24))
        val december = MonthEventIndex.index(listOf(event), YearMonth.of(2026, 12))
        assertEquals(listOf(event), december[LocalDate.of(2026, 12, 24)])
        assertTrue(MonthEventIndex.index(listOf(event), YearMonth.of(2026, 11)).isEmpty())
    }

    @Test
    fun weeklyRepeatFillsEveryMatchingWeekday() {
        val event = event(LocalDate.of(2026, 12, 1), RepeatRule.WEEKLY) // Tuesday
        val dates = MonthEventIndex.occurrences(
            event,
            LocalDate.of(2026, 12, 1),
            LocalDate.of(2026, 12, 31),
        )
        assertEquals(5, dates.size)
        assertEquals(LocalDate.of(2026, 12, 29), dates.last())
        assertTrue(dates.all { it.dayOfWeek == java.time.DayOfWeek.TUESDAY })
    }

    @Test
    fun weeklyRepeatStartsAtTheAnchorDate() {
        val event = event(LocalDate.of(2026, 12, 15), RepeatRule.WEEKLY)
        val dates = MonthEventIndex.occurrences(
            event,
            LocalDate.of(2026, 12, 1),
            LocalDate.of(2026, 12, 31),
        )
        assertEquals(listOf(LocalDate.of(2026, 12, 15), LocalDate.of(2026, 12, 22), LocalDate.of(2026, 12, 29)), dates)
    }

    @Test
    fun monthlyRepeatClampsToShorterMonths() {
        val event = event(LocalDate.of(2026, 1, 31), RepeatRule.MONTHLY)
        val dates = MonthEventIndex.occurrences(
            event,
            LocalDate.of(2026, 2, 1),
            LocalDate.of(2026, 2, 28),
        )
        assertEquals(listOf(LocalDate.of(2026, 2, 28)), dates)
    }

    @Test
    fun yearlyLeapDayFallsBackToFebruary28() {
        val event = event(LocalDate.of(2024, 2, 29), RepeatRule.YEARLY)
        val dates = MonthEventIndex.occurrences(
            event,
            LocalDate.of(2026, 2, 1),
            LocalDate.of(2026, 2, 28),
        )
        assertEquals(listOf(LocalDate.of(2026, 2, 28)), dates)
    }

    @Test
    fun indexSortsEventsOnTheSameDayByTitle() {
        val b = event(LocalDate.of(2026, 12, 12)).copy(id = "b", title = "Bravo")
        val a = event(LocalDate.of(2026, 12, 12)).copy(id = "a", title = "Alpha")
        val day = MonthEventIndex.index(listOf(b, a), YearMonth.of(2026, 12))[LocalDate.of(2026, 12, 12)]
        assertEquals(listOf("Alpha", "Bravo"), day.orEmpty().map { it.title })
    }

    private fun event(date: LocalDate, repeatRule: RepeatRule = RepeatRule.NONE) = CountdownEvent(
        id = "event-$date",
        title = "Event $date",
        date = date,
        type = EventType.EVENT,
        createdAt = Instant.parse("2026-01-01T00:00:00Z"),
        repeatRule = repeatRule,
    )
}
