package com.santiagorodriguez.countaway.ui

import com.santiagorodriguez.countaway.R
import com.santiagorodriguez.countaway.countdown.CountdownOccurrenceResolver
import com.santiagorodriguez.countaway.model.CountMode
import com.santiagorodriguez.countaway.model.CountdownEvent
import java.time.LocalDate

/** Home filters exposed as chips above the event list. */
enum class HomeFilter(val labelRes: Int) {
    ALL(R.string.home_filter_all),
    COUNTDOWN(R.string.home_filter_countdown),
    COUNT_UP(R.string.home_filter_count_up),
    PAST(R.string.home_filter_past);

    fun matches(event: CountdownEvent, today: LocalDate): Boolean = when (this) {
        ALL -> true
        COUNT_UP -> event.countMode == CountMode.COUNT_UP
        COUNTDOWN -> event.countMode == CountMode.COUNT_DOWN && !elapsed(event, today)
        PAST -> event.countMode == CountMode.COUNT_DOWN && elapsed(event, today)
    }

    private fun elapsed(event: CountdownEvent, today: LocalDate): Boolean =
        CountdownOccurrenceResolver.displayDate(event, today).isBefore(today)
}
