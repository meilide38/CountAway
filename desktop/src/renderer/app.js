'use strict';

const S = window.CountAwaySchema;
const $ = (id) => document.getElementById(id);

const TYPE_COLORS = {
  trip: '#3b82f6',
  exam: '#8b5cf6',
  party: '#ec4899',
  birthday: '#f59e0b',
  anniversary: '#ef4444',
  concert: '#06b6d4',
  deadline: '#f97316',
  event: '#13beb9',
  custom: '#64748b',
};

const ICON_EMOJI = {
  airplane: '✈️',
  book: '📚',
  confetti: '🎉',
  cake: '🎂',
  heart: '💖',
  music: '🎵',
  hourglass: '⏳',
  calendar: '📅',
  star: '⭐',
  gift: '🎁',
  flag: '🚩',
  pin: '📍',
};

const I18N = {
  zh: {
    brandSub: '倒数日 · 桌面版',
    filterAll: '全部事件',
    filterCountdown: '倒计时',
    filterCountUp: '纪念日',
    filterPast: '已过去',
    nextUp: '最近的事',
    import: '导入',
    export: '导出',
    theme: '主题',
    about: '关于',
    searchPlaceholder: '搜索事件',
    newEvent: '新建事件',
    emptyTitle: '还没有任何事件',
    emptyBody: '新建一个事件，开始倒数。',
    emptyFiltered: '没有匹配的事件',
    emptyFilteredBody: '换个筛选条件或关键词试试。',
    fieldTitle: '标题',
    fieldDate: '日期',
    fieldTime: '时间（可选）',
    fieldType: '类型',
    fieldRepeat: '重复',
    fieldMode: '计数方式',
    fieldIcon: '图标',
    modeCountdown: '倒计时',
    modeCountUp: '纪念日',
    delete: '删除',
    cancel: '取消',
    save: '保存',
    close: '关闭',
    newEventTitle: '新建事件',
    editEventTitle: '编辑事件',
    titlePlaceholder: '例如：生日、旅行、考试',
    daysAfter: '天后',
    daysAgo: '天前',
    daysTotal: '天',
    today: '今天',
    untitled: '未命名事件',
    countAll: (n) => `共 ${n} 个事件`,
    countFiltered: (n) => `筛选出 ${n} 个事件`,
    nextIn: (n) => (n === 0 ? '就是今天' : `还有 ${n} 天`),
    nextPast: (n) => `已过去 ${n} 天`,
    typeTrip: '旅行',
    typeExam: '考试',
    typeParty: '派对',
    typeBirthday: '生日',
    typeAnniversary: '纪念日',
    typeConcert: '演出',
    typeDeadline: '截止',
    typeEvent: '事件',
    typeCustom: '自定义',
    repeatNone: '不重复',
    repeatWeekly: '每周',
    repeatMonthly: '每月',
    repeatYearly: '每年',
    repeatBadgeWeekly: '每周',
    repeatBadgeMonthly: '每月',
    repeatBadgeYearly: '每年',
    confirmDeleteTitle: '删除事件',
    confirmDeleteBody: (title) => `确定要删除「${title}」吗？此操作无法撤销。`,
    confirmDelete: '删除',
    saved: '已保存',
    deleted: '已删除',
    exportDone: (n) => `已导出 ${n} 个事件`,
    exportFailed: '导出失败',
    importTitle: '导入备份',
    importBody: (n) => `读取到 ${n} 个事件。要合并到现有事件，还是完全替换？`,
    importMerge: '合并',
    importReplace: '替换',
    importDone: (n) => `已导入 ${n} 个事件`,
    importFailed: (msg) => `导入失败：${msg}`,
    loadFailed: (msg) => `读取数据失败：${msg}`,
    saveFailed: (msg) => `保存失败：${msg}`,
    recovered: '数据文件损坏，已从备份恢复',
    aboutTitle: '关于 CountAway',
    aboutVersion: '版本',
    aboutData: '数据文件',
    aboutElectron: '运行环境',
    aboutOpen: '打开数据文件夹',
    aboutRepo: 'GitHub 项目',
    aboutNote: '桌面版与 Android 版使用同一种备份 JSON，可互相导入导出。',
    themeAuto: '跟随系统',
    themeLight: '浅色',
    themeDark: '深色',
    themeSwitched: (name) => `主题：${name}`,
    requiredTitle: '请填写标题',
    requiredDate: '请选择日期',
    trayHint: '数据自动保存在本机。',
    settings: '设置',
    settingsTitle: '设置',
    settingsGeneral: '通用',
    settingsWebdav: 'WebDAV 备份',
    autoLaunch: '开机自启动',
    autoLaunchHint: '登录 Windows 后自动运行 CountAway',
    autoLaunchOn: '已开启开机自启动',
    autoLaunchOff: '已关闭开机自启动',
    autoLaunchFailed: (m) => `设置开机自启动失败：${m}`,
    webdavUrl: '服务器文件夹地址',
    webdavUser: '用户名',
    webdavPass: '密码',
    webdavNote: '备份将上传到该文件夹下的 CountAway-latest.json。密码仅加密保存在本机。',
    webdavSave: '保存并测试',
    webdavBackupNow: '立即备份',
    webdavRestore: '从备份恢复',
    webdavClear: '清除配置',
    webdavConfigured: '已配置 WebDAV',
    webdavNotConfigured: '尚未配置 WebDAV',
    webdavTesting: '正在测试连接…',
    webdavSaved: '已保存并测试通过',
    webdavTestFailed: (m) => `测试失败：${m}`,
    webdavBackingUp: '正在上传备份…',
    webdavBackupDone: (n) => `备份完成：${n} 个事件`,
    webdavBackupFailed: (m) => `备份失败：${m}`,
    webdavRestoring: '正在下载备份…',
    webdavRestoreFailed: (m) => `恢复失败：${m}`,
    webdavRestoreDone: (n) => `已恢复 ${n} 个事件`,
    webdavCleared: '已清除 WebDAV 配置',
    webdavClearBody: '确定要清除 WebDAV 配置吗？',
    webdavUrlRequired: '请填写服务器地址',
    settingsLoadFailed: (m) => `读取设置失败：${m}`,
  },
  en: {
    brandSub: 'Countdowns · Desktop',
    filterAll: 'All events',
    filterCountdown: 'Countdowns',
    filterCountUp: 'Milestones',
    filterPast: 'Past',
    nextUp: 'Next up',
    import: 'Import',
    export: 'Export',
    theme: 'Theme',
    about: 'About',
    searchPlaceholder: 'Search events',
    newEvent: 'New event',
    emptyTitle: 'No events yet',
    emptyBody: 'Create one and start counting.',
    emptyFiltered: 'Nothing matches',
    emptyFilteredBody: 'Try another filter or keyword.',
    fieldTitle: 'Title',
    fieldDate: 'Date',
    fieldTime: 'Time (optional)',
    fieldType: 'Type',
    fieldRepeat: 'Repeat',
    fieldMode: 'Counting',
    fieldIcon: 'Icon',
    modeCountdown: 'Countdown',
    modeCountUp: 'Milestone',
    delete: 'Delete',
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    newEventTitle: 'New event',
    editEventTitle: 'Edit event',
    titlePlaceholder: 'e.g. birthday, trip, exam',
    daysAfter: 'days to go',
    daysAgo: 'days ago',
    daysTotal: 'days',
    today: 'today',
    untitled: 'Untitled',
    countAll: (n) => `${n} event${n === 1 ? '' : 's'}`,
    countFiltered: (n) => `${n} shown`,
    nextIn: (n) => (n === 0 ? 'today' : `in ${n} days`),
    nextPast: (n) => `${n} days ago`,
    typeTrip: 'Trip',
    typeExam: 'Exam',
    typeParty: 'Party',
    typeBirthday: 'Birthday',
    typeAnniversary: 'Anniversary',
    typeConcert: 'Concert',
    typeDeadline: 'Deadline',
    typeEvent: 'Event',
    typeCustom: 'Custom',
    repeatNone: 'Never',
    repeatWeekly: 'Weekly',
    repeatMonthly: 'Monthly',
    repeatYearly: 'Yearly',
    repeatBadgeWeekly: 'weekly',
    repeatBadgeMonthly: 'monthly',
    repeatBadgeYearly: 'yearly',
    confirmDeleteTitle: 'Delete event',
    confirmDeleteBody: (title) => `Delete “${title}”? This cannot be undone.`,
    confirmDelete: 'Delete',
    saved: 'Saved',
    deleted: 'Deleted',
    exportDone: (n) => `Exported ${n} event${n === 1 ? '' : 's'}`,
    exportFailed: 'Export failed',
    importTitle: 'Import backup',
    importBody: (n) => `Found ${n} event${n === 1 ? '' : 's'}. Merge with your events or replace everything?`,
    importMerge: 'Merge',
    importReplace: 'Replace',
    importDone: (n) => `Imported ${n} event${n === 1 ? '' : 's'}`,
    importFailed: (msg) => `Import failed: ${msg}`,
    loadFailed: (msg) => `Could not read data: ${msg}`,
    saveFailed: (msg) => `Could not save: ${msg}`,
    recovered: 'Data file was damaged; restored from backup',
    aboutTitle: 'About CountAway',
    aboutVersion: 'Version',
    aboutData: 'Data file',
    aboutElectron: 'Runtime',
    aboutOpen: 'Open data folder',
    aboutRepo: 'GitHub project',
    aboutNote: 'Desktop and Android share the same backup JSON, so files move both ways.',
    themeAuto: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSwitched: (name) => `Theme: ${name}`,
    requiredTitle: 'Title is required',
    requiredDate: 'Pick a date',
    trayHint: 'Everything stays on this computer.',
    settings: 'Settings',
    settingsTitle: 'Settings',
    settingsGeneral: 'General',
    settingsWebdav: 'WebDAV backup',
    autoLaunch: 'Launch at login',
    autoLaunchHint: 'Run CountAway automatically when you sign in to Windows',
    autoLaunchOn: 'Launch at login enabled',
    autoLaunchOff: 'Launch at login disabled',
    autoLaunchFailed: (m) => `Could not change launch at login: ${m}`,
    webdavUrl: 'Server folder URL',
    webdavUser: 'Username',
    webdavPass: 'Password',
    webdavNote: 'Backup is uploaded to CountAway-latest.json in that folder. The password stays on this computer.',
    webdavSave: 'Save & test',
    webdavBackupNow: 'Back up now',
    webdavRestore: 'Restore from backup',
    webdavClear: 'Remove config',
    webdavConfigured: 'WebDAV configured',
    webdavNotConfigured: 'WebDAV not configured',
    webdavTesting: 'Testing connection…',
    webdavSaved: 'Saved and tested OK',
    webdavTestFailed: (m) => `Test failed: ${m}`,
    webdavBackingUp: 'Uploading backup…',
    webdavBackupDone: (n) => `Backed up ${n} event${n === 1 ? '' : 's'}`,
    webdavBackupFailed: (m) => `Backup failed: ${m}`,
    webdavRestoring: 'Downloading backup…',
    webdavRestoreFailed: (m) => `Restore failed: ${m}`,
    webdavRestoreDone: (n) => `Restored ${n} event${n === 1 ? '' : 's'}`,
    webdavCleared: 'WebDAV config removed',
    webdavClearBody: 'Remove the WebDAV configuration?',
    webdavUrlRequired: 'Server URL is required',
    settingsLoadFailed: (m) => `Could not read settings: ${m}`,
  },
};

const state = {
  events: [],
  filter: 'all',
  query: '',
  lang: 'zh',
  theme: 'auto',
  editingId: null,
  draft: null,
  dataPath: '',
};

function t(key, ...args) {
  const table = I18N[state.lang] || I18N.zh;
  const value = table[key] ?? I18N.zh[key] ?? key;
  return typeof value === 'function' ? value(...args) : value;
}

function typeLabel(type) {
  return t(`type${type.charAt(0).toUpperCase()}${type.slice(1)}`);
}

function repeatLabel(rule) {
  return t(`repeat${rule.charAt(0).toUpperCase()}${rule.slice(1)}`);
}

function formatDate(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat(state.lang === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  }).format(date);
}

/* ---------- theme ---------- */

function applyTheme() {
  const root = document.documentElement;
  if (state.theme === 'auto') {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'dark' : 'light';
  } else {
    root.dataset.theme = state.theme;
  }
  $('btn-theme').title = `${t('theme')} · ${t(themeKey())}`;
}

function themeKey() {
  return state.theme === 'auto' ? 'themeAuto' : state.theme === 'dark' ? 'themeDark' : 'themeLight';
}

function cycleTheme() {
  state.theme = state.theme === 'auto' ? 'light' : state.theme === 'light' ? 'dark' : 'auto';
  localStorage.setItem('countaway.theme', state.theme);
  applyTheme();
  toast(t('themeSwitched', t(themeKey())));
}

/* ---------- i18n ---------- */

function applyLanguage() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  for (const node of document.querySelectorAll('[data-i18n]')) {
    node.textContent = t(node.dataset.i18n);
  }
  for (const node of document.querySelectorAll('[data-i18n-placeholder]')) {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  }
  $('brand-sub').textContent = t('brandSub');
  $('btn-lang').textContent = state.lang === 'zh' ? 'EN' : '中';
  buildSelectOptions();
  render();
}

function buildSelectOptions() {
  const typeSelect = $('f-type');
  const repeatSelect = $('f-repeat');
  const currentType = typeSelect.value;
  const currentRepeat = repeatSelect.value;

  typeSelect.replaceChildren(...S.TYPES.map((type) => {
    const option = document.createElement('option');
    option.value = type;
    option.textContent = typeLabel(type);
    return option;
  }));

  const rows = [
    ['none', t('repeatNone')],
    ['weekly', t('repeatWeekly')],
    ['monthly', t('repeatMonthly')],
    ['yearly', t('repeatYearly')],
  ];
  repeatSelect.replaceChildren(...rows.map(([value, label]) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    return option;
  }));

  if (currentType) typeSelect.value = currentType;
  if (currentRepeat) repeatSelect.value = currentRepeat;
}

/* ---------- toast ---------- */

let toastTimer = null;

function toast(message, isError = false) {
  const node = $('toast');
  node.textContent = message;
  node.classList.toggle('error', isError);
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 2800);
}

/* ---------- data ---------- */

function classify(event, today) {
  const target = S.displayDate(event, today);
  const active = event.countMode === 'count_up' || target >= today;
  return { target, active };
}

function sortedEvents(today) {
  return S.sortForDisplay(state.events, today);
}

function visibleEvents() {
  const today = S.todayISO();
  const query = state.query.trim().toLowerCase();
  return sortedEvents(today).filter((event) => {
    const { target, active } = classify(event, today);
    if (state.filter === 'count_down' && !(event.countMode === 'count_down' && active)) return false;
    if (state.filter === 'count_up' && event.countMode !== 'count_up') return false;
    if (state.filter === 'past' && !(event.countMode === 'count_down' && !active)) return false;
    if (query && !event.title.toLowerCase().includes(query)) return false;
    return true;
  });
}

function updateCounts() {
  const today = S.todayISO();
  const counts = { all: state.events.length, count_down: 0, count_up: 0, past: 0 };
  for (const event of state.events) {
    const { active } = classify(event, today);
    if (event.countMode === 'count_up') counts.count_up += 1;
    else if (active) counts.count_down += 1;
    else counts.past += 1;
  }
  for (const node of document.querySelectorAll('[data-count]')) {
    node.textContent = String(counts[node.dataset.count]);
  }
  return counts;
}

/* ---------- render ---------- */

function buildCard(event, today) {
  const { target, active } = classify(event, today);
  const isPast = event.countMode === 'count_down' && !active;
  const days = event.countMode === 'count_up'
    ? S.daysBetween(event.date, today)
    : S.daysBetween(today, target);

  const card = document.createElement('article');
  card.className = `card${isPast ? ' past' : ''}`;
  card.tabIndex = 0;
  card.dataset.id = event.id;

  const tint = TYPE_COLORS[event.type] || TYPE_COLORS.custom;
  card.style.setProperty('--tint', tint);

  if (isPast) {
    card.style.setProperty('--num', 'var(--fg-soft)');
  } else if (event.countMode === 'count_down' && days === 0) {
    card.style.setProperty('--num', 'var(--danger)');
  } else if (event.countMode === 'count_down' && days <= 3) {
    card.style.setProperty('--num', 'var(--warn)');
  } else {
    card.style.setProperty('--num', tint);
  }

  const head = document.createElement('div');
  head.className = 'card-head';

  const tag = document.createElement('span');
  tag.className = 'tag';
  const dot = document.createElement('span');
  dot.className = 'dot';
  const tagText = document.createElement('span');
  tagText.textContent = typeLabel(event.type);
  tag.append(dot, tagText);

  const tools = document.createElement('div');
  tools.className = 'card-tools';

  const editBtn = document.createElement('button');
  editBtn.className = 'mini';
  editBtn.type = 'button';
  editBtn.title = t('editEventTitle');
  editBtn.setAttribute('aria-label', t('editEventTitle'));
  editBtn.innerHTML = '<svg viewBox="0 0 20 20" width="15" height="15"><path d="M13.4 3.6l3 3L7 16H4v-3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  const delBtn = document.createElement('button');
  delBtn.className = 'mini danger';
  delBtn.type = 'button';
  delBtn.title = t('delete');
  delBtn.setAttribute('aria-label', t('delete'));
  delBtn.innerHTML = '<svg viewBox="0 0 20 20" width="15" height="15"><path d="M4 6h12M8 6V4.5h4V6M6.5 6l.7 9.5h5.6L13.5 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

  tools.append(editBtn, delBtn);
  head.append(tag, tools);

  const count = document.createElement('div');
  count.className = 'count';
  const num = document.createElement('span');
  num.className = 'num';
  const unit = document.createElement('span');
  unit.className = 'unit';

  if (event.countMode === 'count_up') {
    num.textContent = String(days);
    unit.textContent = t('daysTotal');
  } else if (days === 0) {
    num.textContent = t('today');
    num.classList.add('text');
  } else if (days > 0) {
    num.textContent = String(days);
    unit.textContent = t('daysAfter');
  } else {
    num.textContent = String(Math.abs(days));
    unit.textContent = t('daysAgo');
  }

  count.append(num, unit);

  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = event.title;

  const meta = document.createElement('div');
  meta.className = 'card-meta';
  const emoji = document.createElement('span');
  emoji.className = 'emoji';
  emoji.textContent = ICON_EMOJI[event.iconKey] || '⭐';
  const date = document.createElement('span');
  date.textContent = event.eventTime ? `${formatDate(target)} ${event.eventTime}` : formatDate(target);
  meta.append(emoji, date);

  if (event.repeatRule !== 'none') {
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = repeatLabel(event.repeatRule);
    meta.append(badge);
  }

  card.append(head, count, title, meta);

  card.addEventListener('click', (event_) => {
    if (event_.target.closest('.mini')) return;
    openEditor(event.id);
  });
  card.addEventListener('keydown', (event_) => {
    if (event_.key === 'Enter' || event_.key === ' ') {
      event_.preventDefault();
      openEditor(event.id);
    }
  });
  editBtn.addEventListener('click', () => openEditor(event.id));
  delBtn.addEventListener('click', async () => {
    const ok = await confirmDialog(
      t('confirmDeleteTitle'),
      t('confirmDeleteBody', event.title),
      [{ label: t('cancel'), value: false }, { label: t('confirmDelete'), value: true, danger: true }],
    );
    if (ok) await removeEvent(event.id);
  });

  return card;
}

function render() {
  const today = S.todayISO();
  const counts = updateCounts();
  const list = visibleEvents();
  const grid = $('grid');

  grid.replaceChildren(...list.map((event) => buildCard(event, today)));

  const titles = {
    all: t('filterAll'),
    count_down: t('filterCountdown'),
    count_up: t('filterCountUp'),
    past: t('filterPast'),
  };
  $('page-title').textContent = titles[state.filter];
  $('page-sub').textContent = state.query
    ? t('countFiltered', list.length)
    : t('countAll', counts.all);

  const isEmpty = list.length === 0;
  $('empty').hidden = !isEmpty;
  $('grid').hidden = isEmpty;
  const hasAnything = state.events.length > 0;
  $('empty').querySelector('h2').textContent = hasAnything ? t('emptyFiltered') : t('emptyTitle');
  $('empty').querySelector('p').textContent = hasAnything ? t('emptyFilteredBody') : t('emptyBody');

  const next = sortedEvents(today).find((event) => classify(event, today).active);
  const nextCard = $('next-card');
  if (next) {
    const { target } = classify(next, today);
    nextCard.hidden = false;
    $('next-title').textContent = next.title;
    const days = next.countMode === 'count_up'
      ? S.daysBetween(next.date, today)
      : S.daysBetween(today, target);
    $('next-days').textContent = next.countMode === 'count_up'
      ? t('nextPast', Math.max(days, 0))
      : t('nextIn', days);
  } else {
    nextCard.hidden = true;
  }
}

/* ---------- dialogs ---------- */

function confirmDialog(title, body, buttons) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal';
    overlay.style.zIndex = '70';

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';

    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.style.width = 'min(420px, 100%)';

    const head = document.createElement('div');
    head.className = 'sheet-head';
    const h2 = document.createElement('h2');
    h2.textContent = title;
    head.append(h2);

    const paragraph = document.createElement('p');
    paragraph.textContent = body;
    paragraph.style.margin = '0';
    paragraph.style.color = 'var(--fg-soft)';
    paragraph.style.lineHeight = '1.6';

    const foot = document.createElement('div');
    foot.className = 'sheet-foot';
    const spacer = document.createElement('div');
    spacer.className = 'spacer';
    foot.append(spacer);

    const close = (value) => {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
      resolve(value);
    };

    for (const button of buttons) {
      const node = document.createElement('button');
      node.type = 'button';
      node.className = button.danger ? 'primary' : button.value === false ? 'ghost' : 'primary';
      if (button.danger) {
        node.style.background = 'var(--danger)';
        node.style.boxShadow = 'none';
        node.style.color = '#fff';
      }
      node.textContent = button.label;
      node.addEventListener('click', () => close(button.value));
      foot.append(node);
    }

    const onKey = (event) => {
      if (event.key === 'Escape') close(null);
      if (event.key === 'Enter') {
        const preferred = buttons[buttons.length - 1];
        close(preferred.value);
      }
    };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', () => close(null));

    sheet.append(head, paragraph, foot);
    overlay.append(backdrop, sheet);
    document.body.append(overlay);
    sheet.querySelector('button')?.focus();
  });
}

async function openAbout() {
  const info = await window.countaway.info();
  const overlay = document.createElement('div');
  overlay.className = 'modal';
  overlay.style.zIndex = '70';

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.addEventListener('click', () => overlay.remove());

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.style.width = 'min(460px, 100%)';

  const head = document.createElement('div');
  head.className = 'sheet-head';
  const h2 = document.createElement('h2');
  h2.textContent = t('aboutTitle');
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'icon-btn';
  closeBtn.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  closeBtn.addEventListener('click', () => overlay.remove());
  head.append(h2, closeBtn);

  const rows = document.createElement('div');
  rows.className = 'about-rows';

  const addRow = (label, value, mono = false) => {
    const row = document.createElement('div');
    row.className = 'about-row';
    const l = document.createElement('span');
    l.className = 'about-label';
    l.textContent = label;
    const v = document.createElement('span');
    v.className = `about-value${mono ? ' mono' : ''}`;
    v.textContent = value;
    row.append(l, v);
    rows.append(row);
  };

  addRow(t('aboutVersion'), info.version);
  addRow(t('aboutElectron'), `Electron ${info.electron} · ${info.platform}`);
  addRow(t('aboutData'), info.dataPath, true);

  const note = document.createElement('p');
  note.className = 'about-note';
  note.textContent = t('aboutNote');

  const foot = document.createElement('div');
  foot.className = 'sheet-foot';
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'ghost';
  open.textContent = t('aboutOpen');
  open.addEventListener('click', () => window.countaway.revealData());
  const repo = document.createElement('button');
  repo.type = 'button';
  repo.className = 'ghost';
  repo.textContent = t('aboutRepo');
  repo.addEventListener('click', () => window.countaway.openExternal('https://github.com/meilide38/CountAway'));
  const spacer = document.createElement('div');
  spacer.className = 'spacer';
  foot.append(open, repo, spacer);

  sheet.append(head, rows, note, foot);
  overlay.append(backdrop, sheet);
  document.body.append(overlay);
}

/* ---------- editor ---------- */

function openEditor(id) {
  const event = id ? state.events.find((item) => item.id === id) : null;
  state.editingId = event ? event.id : null;
  state.draft = event
    ? { ...event }
    : {
      title: '',
      date: S.todayISO(),
      type: 'custom',
      iconKey: 'star',
      repeatRule: 'none',
      countMode: 'count_down',
      time: '',
    };

  $('sheet-title').textContent = event ? t('editEventTitle') : t('newEventTitle');
  $('f-title').value = state.draft.title || '';
  $('f-date').value = state.draft.date;
  $('f-time').value = state.draft.eventTime || '';
  $('f-type').value = state.draft.type;
  $('f-repeat').value = state.draft.repeatRule;
  $('btn-delete').hidden = !event;

  buildIconPicker(state.draft.iconKey);
  setMode(state.draft.countMode);

  $('modal').hidden = false;
  setTimeout(() => $('f-title').focus(), 30);
}

function buildIconPicker(selected) {
  const holder = $('f-icons');
  holder.replaceChildren(...S.ICONS.map((icon) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = ICON_EMOJI[icon];
    button.dataset.icon = icon;
    button.title = icon;
    button.classList.toggle('active', icon === selected);
    button.addEventListener('click', () => {
      state.draft.iconKey = icon;
      for (const node of holder.children) node.classList.toggle('active', node.dataset.icon === icon);
    });
    return button;
  }));
}

function setMode(mode) {
  state.draft.countMode = mode;
  for (const button of $('f-mode').children) {
    button.classList.toggle('active', button.dataset.mode === mode);
  }
}

function closeEditor() {
  $('modal').hidden = true;
  state.editingId = null;
  state.draft = null;
}

async function persist(nextEvents) {
  await window.countaway.save(nextEvents);
  state.events = nextEvents;
}

async function submitEditor(event_) {
  event_.preventDefault();
  const title = $('f-title').value.trim();
  const date = $('f-date').value;
  if (!title) {
    toast(t('requiredTitle'), true);
    $('f-title').focus();
    return;
  }
  if (!S.isDateString(date)) {
    toast(t('requiredDate'), true);
    $('f-date').focus();
    return;
  }

  const time = $('f-time').value;
  const base = {
    title,
    date,
    type: $('f-type').value,
    iconKey: state.draft.iconKey,
    repeatRule: $('f-repeat').value,
    countMode: state.draft.countMode,
  };
  if (time) {
    base.eventTime = time;
    base.eventZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  }

  let nextEvents;
  if (state.editingId) {
    nextEvents = state.events.map((item) => {
      if (item.id !== state.editingId) return item;
      const merged = { ...item, ...base };
      if (!time) {
        delete merged.eventTime;
        delete merged.eventZone;
      }
      return S.normalizeEvent(merged);
    });
  } else {
    nextEvents = [...state.events, S.newEvent(base)];
  }

  try {
    await persist(nextEvents);
  } catch (error) {
    toast(t('saveFailed', error.message), true);
    return;
  }
  closeEditor();
  render();
  toast(t('saved'));
}

async function removeEvent(id) {
  const nextEvents = state.events.filter((item) => item.id !== id);
  try {
    await persist(nextEvents);
  } catch (error) {
    toast(t('saveFailed', error.message), true);
    return;
  }
  closeEditor();
  render();
  toast(t('deleted'));
}

/* ---------- import / export ---------- */

async function doExport() {
  try {
    const result = await window.countaway.exportBackup(state.events);
    if (result.canceled) return;
    toast(t('exportDone', result.count));
  } catch (error) {
    toast(t('exportFailed') + `: ${error.message}`, true);
  }
}

async function doImport() {
  let picked;
  try {
    picked = await window.countaway.importBackup();
  } catch (error) {
    toast(t('importFailed', error.message), true);
    return;
  }
  if (picked.canceled) return;

  let incoming;
  try {
    incoming = S.parsePayload(picked.text);
  } catch (error) {
    toast(t('importFailed', error.message), true);
    return;
  }

  const choice = await confirmDialog(
    t('importTitle'),
    t('importBody', incoming.length),
    [
      { label: t('cancel'), value: null },
      { label: t('importMerge'), value: 'merge' },
      { label: t('importReplace'), value: 'replace', danger: true },
    ],
  );
  if (choice === null) return;

  const nextEvents = choice === 'replace'
    ? incoming
    : S.mergeEvents(state.events, incoming);

  try {
    await persist(nextEvents);
  } catch (error) {
    toast(t('saveFailed', error.message), true);
    return;
  }
  render();
  toast(t('importDone', nextEvents.length));
}

/* ---------- settings ---------- */

function setWebdavStatus(message, isError = false) {
  const node = $('webdav-status');
  node.textContent = message;
  node.classList.toggle('error', isError);
  node.hidden = false;
}

async function openSettings() {
  $('settings-modal').hidden = false;
  $('f-webdav-pass').value = '';
  try {
    const [pub, autolaunch] = await Promise.all([
      window.countaway.settingsGet(),
      window.countaway.autostartGet(),
    ]);
    $('f-autolaunch').checked = !!autolaunch;
    $('f-webdav-url').value = pub.webdav ? pub.webdav.url : '';
    $('f-webdav-user').value = pub.webdav ? pub.webdav.username : '';
    $('f-webdav-pass').placeholder = pub.webdav && pub.webdav.hasPassword ? '••••••••（已保存）' : '';
    setWebdavStatus(pub.webdav ? t('webdavConfigured') : t('webdavNotConfigured'));
  } catch (error) {
    toast(t('settingsLoadFailed', error.message), true);
  }
}

function closeSettings() {
  $('settings-modal').hidden = true;
}

function collectWebdavConfig() {
  return {
    url: $('f-webdav-url').value.trim(),
    username: $('f-webdav-user').value.trim(),
    password: $('f-webdav-pass').value,
  };
}

async function saveWebdavConfig() {
  const config = collectWebdavConfig();
  if (!config.url) {
    toast(t('webdavUrlRequired'), true);
    $('f-webdav-url').focus();
    return;
  }
  setWebdavStatus(t('webdavTesting'));
  try {
    await window.countaway.webdavTest(config);
    await window.countaway.webdavSave(config);
    $('f-webdav-pass').value = '';
    $('f-webdav-pass').placeholder = '••••••••（已保存）';
    setWebdavStatus(t('webdavSaved'));
  } catch (error) {
    setWebdavStatus(t('webdavTestFailed', error.message), true);
  }
}

async function backupToWebdav() {
  setWebdavStatus(t('webdavBackingUp'));
  try {
    const result = await window.countaway.webdavBackup();
    setWebdavStatus(t('webdavBackupDone', result.count));
    toast(t('webdavBackupDone', result.count));
  } catch (error) {
    setWebdavStatus(t('webdavBackupFailed', error.message), true);
  }
}

async function restoreFromWebdav() {
  let downloaded;
  try {
    setWebdavStatus(t('webdavRestoring'));
    downloaded = await window.countaway.webdavRestore();
  } catch (error) {
    setWebdavStatus(t('webdavRestoreFailed', error.message), true);
    return;
  }

  let incoming;
  try {
    incoming = S.parsePayload(downloaded.text);
  } catch (error) {
    setWebdavStatus(t('webdavRestoreFailed', error.message), true);
    return;
  }

  const choice = await confirmDialog(
    t('importTitle'),
    t('importBody', incoming.length),
    [
      { label: t('cancel'), value: null },
      { label: t('importMerge'), value: 'merge' },
      { label: t('importReplace'), value: 'replace', danger: true },
    ],
  );
  if (choice === null) return;

  const nextEvents = choice === 'replace' ? incoming : S.mergeEvents(state.events, incoming);
  try {
    await persist(nextEvents);
  } catch (error) {
    toast(t('saveFailed', error.message), true);
    return;
  }
  render();
  setWebdavStatus(t('webdavRestoreDone', nextEvents.length));
  toast(t('importDone', nextEvents.length));
}

async function clearWebdavConfig() {
  const ok = await confirmDialog(
    t('webdavClear'),
    t('webdavClearBody'),
    [{ label: t('cancel'), value: false }, { label: t('webdavClear'), value: true, danger: true }],
  );
  if (!ok) return;
  await window.countaway.webdavClear();
  $('f-webdav-url').value = '';
  $('f-webdav-user').value = '';
  $('f-webdav-pass').value = '';
  $('f-webdav-pass').placeholder = '';
  setWebdavStatus(t('webdavCleared'));
}

/* ---------- boot ---------- */

function bindEvents() {
  $('filters').addEventListener('click', (event) => {
    const button = event.target.closest('.filter');
    if (!button) return;
    state.filter = button.dataset.filter;
    for (const node of $('filters').children) node.classList.toggle('active', node === button);
    render();
  });

  $('search').addEventListener('input', (event) => {
    state.query = event.target.value;
    render();
  });

  $('btn-new').addEventListener('click', () => openEditor(null));
  $('btn-new-empty').addEventListener('click', () => openEditor(null));
  $('btn-import').addEventListener('click', doImport);
  $('btn-export').addEventListener('click', doExport);
  $('btn-theme').addEventListener('click', cycleTheme);
  $('btn-about').addEventListener('click', openAbout);
  $('btn-settings').addEventListener('click', openSettings);
  $('btn-settings-close').addEventListener('click', closeSettings);
  $('btn-settings-done').addEventListener('click', closeSettings);

  $('f-autolaunch').addEventListener('change', async () => {
    const enabled = $('f-autolaunch').checked;
    try {
      const actual = await window.countaway.autostartSet(enabled);
      $('f-autolaunch').checked = actual;
      toast(actual ? t('autoLaunchOn') : t('autoLaunchOff'));
    } catch (error) {
      $('f-autolaunch').checked = !enabled;
      toast(t('autoLaunchFailed', error.message), true);
    }
  });

  $('btn-webdav-save').addEventListener('click', saveWebdavConfig);
  $('btn-webdav-backup').addEventListener('click', backupToWebdav);
  $('btn-webdav-restore').addEventListener('click', restoreFromWebdav);
  $('btn-webdav-clear').addEventListener('click', clearWebdavConfig);

  $('btn-lang').addEventListener('click', () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    localStorage.setItem('countaway.lang', state.lang);
    applyLanguage();
    $('btn-lang').textContent = state.lang === 'zh' ? 'EN' : '中';
  });

  $('form').addEventListener('submit', submitEditor);
  $('btn-close').addEventListener('click', closeEditor);
  $('btn-cancel').addEventListener('click', closeEditor);
  $('btn-delete').addEventListener('click', async () => {
    if (!state.editingId) return;
    const event = state.events.find((item) => item.id === state.editingId);
    const ok = await confirmDialog(
      t('confirmDeleteTitle'),
      t('confirmDeleteBody', event ? event.title : ''),
      [{ label: t('cancel'), value: false }, { label: t('confirmDelete'), value: true, danger: true }],
    );
    if (ok) await removeEvent(state.editingId);
  });

  $('f-mode').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-mode]');
    if (button) setMode(button.dataset.mode);
  });

  $('f-type').addEventListener('change', () => {
    // Follow the type's default icon until the user picks one explicitly.
    const nextType = $('f-type').value;
    if (state.draft.iconKey === S.DEFAULT_ICON[state.draft.type]) {
      state.draft.iconKey = S.DEFAULT_ICON[nextType];
      buildIconPicker(state.draft.iconKey);
    }
    state.draft.type = nextType;
  });

  $('modal').addEventListener('click', (event) => {
    if (event.target.dataset.close) closeEditor();
  });

  $('settings-modal').addEventListener('click', (event) => {
    if (event.target.dataset.closeSettings) closeSettings();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('settings-modal').hidden) closeSettings();
    if (event.key === 'Escape' && !$('modal').hidden) closeEditor();
    if (event.key === 'n' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      openEditor(null);
    }
    if (event.key === 'f' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      $('search').focus();
    }
  });

  window.countaway.onMenu((channel) => {
    if (channel === 'menu:new-event') openEditor(null);
    if (channel === 'menu:import') doImport();
    if (channel === 'menu:export') doExport();
    if (channel === 'menu:about') openAbout();
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (state.theme === 'auto') applyTheme();
  });
}

async function boot() {
  const savedLang = localStorage.getItem('countaway.lang');
  const prefersChinese = (navigator.language || '').toLowerCase().startsWith('zh');
  state.lang = savedLang === 'zh' || savedLang === 'en' ? savedLang : (prefersChinese ? 'zh' : 'en');
  state.theme = localStorage.getItem('countaway.theme') || 'auto';

  applyTheme();
  applyLanguage();
  bindEvents();

  try {
    const payload = await window.countaway.load();
    state.events = payload.events;
    state.dataPath = payload.path;
    if (payload.recovered) toast(t('recovered'), true);
  } catch (error) {
    toast(t('loadFailed', error.message), true);
    state.events = [];
  }
  render();
}

boot();
