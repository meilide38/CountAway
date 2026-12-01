'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/shared/schema');

test('isDateString rejects impossible dates and accepts leap days', () => {
  assert.equal(S.isDateString('2024-02-29'), true);
  assert.equal(S.isDateString('2023-02-29'), false);
  assert.equal(S.isDateString('2026-13-01'), false);
  assert.equal(S.isDateString('2026-04-31'), false);
  assert.equal(S.isDateString('2026-4-01'), false);
  assert.equal(S.isDateString(''), false);
});

test('daysBetween is timezone independent', () => {
  assert.equal(S.daysBetween('2026-12-02', '2026-12-02'), 0);
  assert.equal(S.daysBetween('2026-12-02', '2026-12-03'), 1);
  assert.equal(S.daysBetween('2026-12-02', '2027-12-02'), 365);
  assert.equal(S.daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(S.daysBetween('2026-12-02', '2026-11-30'), -2);
});

test('weekly repeats roll to the first matching weekday', () => {
  assert.equal(S.nextOccurrence('2026-01-05', 'weekly', '2026-03-04'), '2026-03-09');
  assert.equal(S.nextOccurrence('2026-01-05', 'weekly', '2026-01-05'), '2026-01-05');
});

test('monthly repeats clamp to the end of short months', () => {
  assert.equal(S.nextOccurrence('2026-01-31', 'monthly', '2026-02-01'), '2026-02-28');
  assert.equal(S.nextOccurrence('2026-01-31', 'monthly', '2026-03-01'), '2026-03-31');
  assert.equal(S.nextOccurrence('2026-01-15', 'monthly', '2026-01-20'), '2026-02-15');
});

test('yearly repeats handle Feb 29 in common years', () => {
  assert.equal(S.nextOccurrence('2024-02-29', 'yearly', '2025-01-01'), '2025-02-28');
  assert.equal(S.nextOccurrence('2026-06-01', 'yearly', '2026-06-02'), '2027-06-01');
});

test('non-repeating events disappear once past', () => {
  assert.equal(S.nextOccurrence('2026-01-01', 'none', '2026-01-02'), null);
  assert.equal(S.nextOccurrence('2026-01-01', 'none', '2026-01-01'), '2026-01-01');
});

test('sortForDisplay puts active countdowns first, then milestones, then past', () => {
  const today = '2026-12-02';
  const events = [
    { id: 'a', title: 'past', date: '2026-11-01', countMode: 'count_down', createdAt: '2026-01-01T00:00:00Z' },
    { id: 'b', title: 'later', date: '2027-05-01', countMode: 'count_down', createdAt: '2026-01-01T00:00:00Z' },
    { id: 'c', title: 'sooner', date: '2026-12-10', countMode: 'count_down', createdAt: '2026-01-01T00:00:00Z' },
    { id: 'd', title: 'milestone', date: '2025-01-01', countMode: 'count_up', createdAt: '2026-01-01T00:00:00Z' },
  ];
  const ordered = S.sortForDisplay(events, today).map((event) => event.id);
  assert.deepEqual(ordered, ['c', 'b', 'd', 'a']);
});

test('sortForDisplay advances recurring events instead of hiding them', () => {
  const today = '2026-12-02';
  const events = [
    { id: 'ring', title: 'weekly', date: '2026-01-05', countMode: 'count_down', repeatRule: 'weekly', createdAt: '2026-01-01T00:00:00Z' },
  ];
  const [first] = S.sortForDisplay(events, today);
  assert.equal(first.id, 'ring');
  assert.equal(S.displayDate(events[0], today), '2026-12-07');
});

test('serialize and parsePayload round-trip Android schema 8', () => {
  const event = S.normalizeEvent({
    id: 'x1',
    title: '  旅行  ',
    date: '2027-04-08',
    type: 'trip',
    iconKey: 'airplane',
    reminderKey: 'off',
    repeatRule: 'none',
    countMode: 'count_down',
    createdAt: '2026-12-02T00:00:00.000Z',
    eventTime: '09:30',
    eventZone: 'Asia/Shanghai',
  });

  const payload = S.serialize([event]);
  const raw = JSON.parse(payload);
  assert.equal(raw.schemaVersion, 8);
  assert.equal(raw.events[0].iconKey, 'airplane');
  assert.equal(raw.events[0].eventTime, '09:30');
  assert.equal(raw.events[0].eventZone, 'Asia/Shanghai');

  const back = S.parsePayload(payload);
  assert.equal(back.length, 1);
  assert.equal(back[0].title, '旅行');
  assert.deepEqual(back[0], event);
});

test('parsePayload rejects broken or future payloads', () => {
  assert.throws(() => S.parsePayload('not json'), /valid JSON/);
  assert.throws(() => S.parsePayload('{"events":[]}'), /schemaVersion/);
  assert.throws(() => S.parsePayload('{"schemaVersion":99,"events":[]}'), /newer version/);
  assert.throws(() => S.parsePayload('{"schemaVersion":8}'), /events array/);
  assert.throws(
    () => S.parsePayload('{"schemaVersion":8,"events":[{"title":"x","date":"2026-13-01"}]}'),
    /invalid date/,
  );
});

test('parsePayload fills defaults for unknown enum values', () => {
  const [event] = S.parsePayload(JSON.stringify({
    schemaVersion: 8,
    events: [{ id: 'a', title: 'Hi', date: '2026-05-01', type: 'nonsense', createdAt: '2026-01-01T00:00:00Z' }],
  }));
  assert.equal(event.type, 'custom');
  assert.equal(event.iconKey, 'star');
  assert.equal(event.repeatRule, 'none');
  assert.equal(event.countMode, 'count_down');
});

test('mergeEvents prefers the newer copy of the same id', () => {
  const base = [{ id: 'a', title: 'old', createdAt: '2026-01-01T00:00:00Z' }];
  const incoming = [
    { id: 'a', title: 'new', createdAt: '2026-06-01T00:00:00Z' },
    { id: 'b', title: 'extra', createdAt: '2026-06-01T00:00:00Z' },
  ];
  const merged = S.mergeEvents(base, incoming);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((event) => event.id === 'a').title, 'new');
});

test('titles are trimmed and control characters removed', () => {
  const [event] = S.parsePayload(JSON.stringify({
    schemaVersion: 8,
    events: [{ id: 'a', title: '  a\u0000b  ', date: '2026-05-01', createdAt: '2026-01-01T00:00:00Z' }],
  }));
  assert.equal(event.title, 'a b');
});
