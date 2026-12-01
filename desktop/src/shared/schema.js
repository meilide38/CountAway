'use strict';

/**
 * CountAway data model, shared with the Android app.
 *
 * The desktop build stores exactly the same JSON payload the Android app writes
 * (schemaVersion 8), so a file exported on the phone can be imported here and
 * the other way round.
 */

const SCHEMA_VERSION = 8;
const SUPPORTED_MIN_VERSION = 1;

const TYPES = ['trip', 'exam', 'party', 'birthday', 'anniversary', 'concert', 'deadline', 'event', 'custom'];
const ICONS = ['airplane', 'book', 'confetti', 'cake', 'heart', 'music', 'hourglass', 'calendar', 'star', 'gift', 'flag', 'pin'];
const REMINDERS = ['off', 'on_day', 'one_day', 'three_days', 'seven_days'];
const REPEAT_RULES = ['none', 'weekly', 'monthly', 'yearly'];
const COUNT_MODES = ['count_down', 'count_up'];

const DEFAULT_ICON = {
  trip: 'airplane',
  exam: 'book',
  party: 'confetti',
  birthday: 'cake',
  anniversary: 'heart',
  concert: 'music',
  deadline: 'hourglass',
  event: 'calendar',
  custom: 'star',
};

const MAX_EVENTS = 5000;
const MAX_TITLE_LENGTH = 120;
const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024;
const DAY_MS = 86400000;

/** Works in Node (Buffer) and in the renderer (TextEncoder). */
function bytesOf(text) {
  if (typeof Buffer !== 'undefined') return Buffer.byteLength(text, 'utf8');
  return new TextEncoder().encode(text).length;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

function isDateString(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= daysInMonth(y, m);
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function utcOf(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function daysBetween(fromDate, toDate) {
  return Math.round((utcOf(toDate) - utcOf(fromDate)) / DAY_MS);
}

function addDays(dateString, days) {
  const d = new Date(utcOf(dateString) + days * DAY_MS);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function shiftMonths(dateString, months) {
  const [y, m, d] = dateString.split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return `${year}-${pad2(month)}-${pad2(Math.min(d, daysInMonth(year, month)))}`;
}

/** Same rule as the Android resolver: the first occurrence on or after `threshold`. */
function nextOccurrence(anchorDate, repeatRule, threshold) {
  if (!repeatRule || repeatRule === 'none') {
    return anchorDate >= threshold ? anchorDate : null;
  }
  if (anchorDate >= threshold) return anchorDate;

  if (repeatRule === 'weekly') {
    const elapsed = daysBetween(anchorDate, threshold);
    const weeks = Math.ceil(elapsed / 7);
    return addDays(anchorDate, weeks * 7);
  }

  if (repeatRule === 'monthly') {
    const anchorMonth = anchorDate.slice(0, 7);
    const thresholdMonth = threshold.slice(0, 7);
    let cursor = thresholdMonth > anchorMonth ? thresholdMonth : anchorMonth;
    let candidate = shiftMonthTo(cursor, anchorDate.slice(8, 10));
    if (candidate < anchorDate) candidate = anchorDate;
    if (candidate < threshold) {
      const [y, m] = cursor.split('-').map(Number);
      cursor = shiftMonths(`${y}-${pad2(m)}-01`, 1).slice(0, 7);
      candidate = shiftMonthTo(cursor, anchorDate.slice(8, 10));
    }
    return candidate;
  }

  // yearly
  let year = Math.max(Number(anchorDate.slice(0, 4)), Number(threshold.slice(0, 4)));
  let candidate = yearlyDate(anchorDate, year);
  if (candidate < anchorDate) candidate = anchorDate;
  if (candidate < threshold) {
    year += 1;
    candidate = yearlyDate(anchorDate, year);
  }
  return candidate;
}

function shiftMonthTo(yearMonth, day) {
  const [y, m] = yearMonth.split('-').map(Number);
  return `${y}-${pad2(m)}-${pad2(Math.min(Number(day), daysInMonth(y, m)))}`;
}

function yearlyDate(anchorDate, year) {
  const month = Number(anchorDate.slice(5, 7));
  const day = Math.min(Number(anchorDate.slice(8, 10)), daysInMonth(year, month));
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function displayDate(event, today) {
  if (event.repeatRule === 'none') return event.date;
  return nextOccurrence(event.date, event.repeatRule, today) || event.date;
}

function countdownValue(event, today) {
  const target = displayDate(event, today);
  const days = event.countMode === 'count_up'
    ? daysBetween(event.date, today)
    : daysBetween(today, target);
  return { days, target };
}

function pickEnum(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function sanitizeTitle(value) {
  const text = typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';
  return text.slice(0, MAX_TITLE_LENGTH);
}

function normalizeEvent(raw, index = 0) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`event ${index + 1} is not an object`);
  }
  const title = sanitizeTitle(raw.title);
  if (!title) throw new Error(`event ${index + 1} has no title`);
  if (!isDateString(raw.date)) throw new Error(`event ${index + 1} has an invalid date`);

  const type = pickEnum(raw.type, TYPES, 'custom');
  const icon = pickEnum(raw.iconKey, ICONS, DEFAULT_ICON[type]);
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : null;
  const createdAt = typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
    ? new Date(raw.createdAt).toISOString()
    : new Date().toISOString();

  const event = {
    id: id || `desktop-${Date.now().toString(36)}-${index}`,
    title,
    date: raw.date,
    type,
    iconKey: icon,
    reminderKey: pickEnum(raw.reminderKey, REMINDERS, 'off'),
    repeatRule: pickEnum(raw.repeatRule, REPEAT_RULES, 'none'),
    countMode: pickEnum(raw.countMode, COUNT_MODES, 'count_down'),
    createdAt,
  };

  if (typeof raw.eventTime === 'string' && TIME_RE.test(raw.eventTime)) {
    event.eventTime = raw.eventTime;
    event.eventZone = typeof raw.eventZone === 'string' && raw.eventZone
      ? raw.eventZone
      : 'UTC';
  }

  return event;
}

function parsePayload(text) {
  if (typeof text !== 'string') throw new Error('backup is not text');
  if (bytesOf(text) > MAX_PAYLOAD_BYTES) throw new Error('backup is too large');

  let root;
  try {
    root = JSON.parse(text);
  } catch (error) {
    throw new Error('backup is not valid JSON');
  }
  if (!root || typeof root !== 'object' || Array.isArray(root)) throw new Error('backup has no root object');

  const version = root.schemaVersion;
  if (!Number.isInteger(version)) throw new Error('backup has no schemaVersion');
  if (version > SCHEMA_VERSION) throw new Error(`backup was written by a newer version (schema ${version})`);
  if (version < SUPPORTED_MIN_VERSION) throw new Error(`backup schema ${version} is not supported`);

  const list = root.events;
  if (!Array.isArray(list)) throw new Error('backup has no events array');
  if (list.length > MAX_EVENTS) throw new Error('backup contains too many events');

  return list.map((item, index) => normalizeEvent(item, index));
}

function serialize(events) {
  const payload = JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    events: events.map((event) => {
      const out = {
        id: event.id,
        title: event.title,
        date: event.date,
        type: event.type,
        iconKey: event.iconKey,
        reminderKey: event.reminderKey,
        repeatRule: event.repeatRule,
        countMode: event.countMode,
        createdAt: event.createdAt,
      };
      if (event.eventTime && event.eventZone) {
        out.eventTime = event.eventTime;
        out.eventZone = event.eventZone;
      }
      return out;
    }),
  });
  if (bytesOf(payload) > MAX_PAYLOAD_BYTES) throw new Error('data set is too large');
  return payload;
}

/** Active countdowns, then count-ups, then finished countdowns. Mirrors the app. */
function sortForDisplay(events, today) {
  const dated = events.map((event) => ({ event, target: displayDate(event, today) }));

  const active = dated
    .filter((item) => item.event.countMode === 'count_down' && item.target >= today)
    .sort((a, b) => (a.target === b.target
      ? a.event.createdAt.localeCompare(b.event.createdAt)
      : a.target.localeCompare(b.target)));

  const countUps = events
    .filter((event) => event.countMode === 'count_up')
    .sort((a, b) => (a.date === b.date
      ? b.createdAt.localeCompare(a.createdAt)
      : b.date.localeCompare(a.date)));

  const past = dated
    .filter((item) => item.event.countMode === 'count_down' && item.target < today)
    .sort((a, b) => (a.target === b.target
      ? b.event.createdAt.localeCompare(a.event.createdAt)
      : b.target.localeCompare(a.target)))
    .map((item) => item.event);

  return [...active.map((x) => x.event), ...countUps, ...past];
}

/** Merge by id; newer createdAt wins so a stale copy never overwrites a fresh edit. */
function mergeEvents(base, incoming) {
  const byId = new Map(base.map((event) => [event.id, event]));
  for (const event of incoming) {
    const existing = byId.get(event.id);
    if (!existing || event.createdAt >= existing.createdAt) byId.set(event.id, event);
  }
  return [...byId.values()];
}

function newEvent(partial = {}) {
  const type = pickEnum(partial.type, TYPES, 'custom');
  return normalizeEvent({
    id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    title: partial.title || 'Untitled',
    date: partial.date || todayISO(),
    type,
    iconKey: partial.iconKey || DEFAULT_ICON[type],
    reminderKey: 'off',
    repeatRule: partial.repeatRule || 'none',
    countMode: partial.countMode || 'count_down',
    createdAt: new Date().toISOString(),
    eventTime: partial.eventTime,
    eventZone: partial.eventTime ? (partial.eventZone || 'UTC') : undefined,
  });
}

const api = {
  SCHEMA_VERSION,
  TYPES,
  ICONS,
  REMINDERS,
  REPEAT_RULES,
  COUNT_MODES,
  DEFAULT_ICON,
  MAX_EVENTS,
  MAX_TITLE_LENGTH,
  isDateString,
  daysInMonth,
  todayISO,
  daysBetween,
  addDays,
  shiftMonths,
  nextOccurrence,
  displayDate,
  countdownValue,
  normalizeEvent,
  parsePayload,
  serialize,
  sortForDisplay,
  mergeEvents,
  newEvent,
  bytesOf,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
} else if (typeof window !== 'undefined') {
  window.CountAwaySchema = api;
}
