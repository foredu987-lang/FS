/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 官方底冊與全域常數定義 (js/data.js)
 * 嚴格對齊 Google 試算表底冊資料 (蔡麗昭 主任：教導主任)
 */

// 1. 系統環境與雲端 API 原生常數配置 (單一真相來源)
window.FEISHA_SESSION_KEY = 'feisha_auth_user';
window.FEISHA_LEGACY_SESSION_KEY = 'feisha_current_session_115_1';

window.FEISHA_SYSTEM_CONFIG = {
  academicYear: 115,
  semester: 1,
  startDate: '2026-08-31T00:00:00',
  totalWeeks: 21,
  adminPassword: 'fatman',
  siteAccessPassword: '@094504@',
  offlineAdminFallbackPasswords: ['fatman', 'feisha115'],
  defaultPin: '1234',
  apiUrl: 'https://script.google.com/macros/s/AKfycbwERS1rRjHZlhvyPd5KOuRL81Tb5NTnmYK-Qf_FAEwornuI1INMfBqqS3L2XYp_0F-r/exec',
  calendarId: 'c_9f7d9e917c79ee2de6f54ed275f97d9bfdb493ba457a0135b69438213e217ba6@group.calendar.google.com',
  reminderMinutes: 15
};

// 2. 業務核心規則常數
window.FEISHA_BUSINESS_RULES = {
  allowSwapEighthWithRegular: false, // 嚴禁第8節課輔與日間常態課互調
  specialEdConflictWarningOnly: true, // 特教抽離課遇衝堂發出紅燈警示
  swapCancelPolicy: 'owner_or_admin', // 調課撤銷限申請人(驗證PIN)或課務組長(最高權限)
  examAndEventPolicy: {
    allowSwap: false,
    allowSubstitute: true,
    requireFeeFlag: true
  }
};

// 2-1. 鐘點費率基準設定 (可由模組 6 系統設定動態調整並持久化)
window.FEISHA_DEFAULT_RATES = {
  regularHourlyRate: 455,  // 日間第 1~7 節公費基準單價
  eighthHourlyRate: 500,   // 第 8 節課後輔導基準單價
  overloadHourlyRate: 455  // 固定兼課超鐘點單價
};

const FEISHA_RATES_STORAGE_KEY = 'feisha_rates_115_1';

function loadFeishaRates() {
  const defaults = { ...window.FEISHA_DEFAULT_RATES };
  try {
    const raw = localStorage.getItem(FEISHA_RATES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (!isNaN(Number(parsed.regularHourlyRate)) && Number(parsed.regularHourlyRate) >= 0) {
          defaults.regularHourlyRate = Number(parsed.regularHourlyRate);
        }
        if (!isNaN(Number(parsed.eighthHourlyRate)) && Number(parsed.eighthHourlyRate) >= 0) {
          defaults.eighthHourlyRate = Number(parsed.eighthHourlyRate);
        }
        if (!isNaN(Number(parsed.overloadHourlyRate)) && Number(parsed.overloadHourlyRate) >= 0) {
          defaults.overloadHourlyRate = Number(parsed.overloadHourlyRate);
        }
      }
    }
  } catch (e) {}
  window.FEISHA_RATES = defaults;
  return defaults;
}

function getFeishaRates() {
  if (!window.FEISHA_RATES) return loadFeishaRates();
  return window.FEISHA_RATES;
}

function saveFeishaRates(newRates) {
  const current = getFeishaRates();
  const updated = {
    regularHourlyRate: !isNaN(Number(newRates.regularHourlyRate)) && Number(newRates.regularHourlyRate) >= 0
      ? Number(newRates.regularHourlyRate) : current.regularHourlyRate,
    eighthHourlyRate: !isNaN(Number(newRates.eighthHourlyRate)) && Number(newRates.eighthHourlyRate) >= 0
      ? Number(newRates.eighthHourlyRate) : current.eighthHourlyRate,
    overloadHourlyRate: !isNaN(Number(newRates.overloadHourlyRate)) && Number(newRates.overloadHourlyRate) >= 0
      ? Number(newRates.overloadHourlyRate) : current.overloadHourlyRate
  };
  window.FEISHA_RATES = updated;
  try {
    localStorage.setItem(FEISHA_RATES_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {}
  return updated;
}

loadFeishaRates();

// 2-2. 六大假別統一設定表 (Single Source of Truth)
window.FEISHA_LEAVE_TYPES = [
  {
    value: '特殊專案',
    key: 'special_project',
    label: '特殊專案',
    shortLabel: '特專',
    adminOnly: true,
    defaultPayMode: 'public',
    docNoHint: '核准文號 (特殊專案建議填寫)',
    reasonPlaceholder: '請填寫特殊專案名稱與事由（如：【特教專案】、【減授課計畫】...）',
    badgeClass: 'bg-rose-100 text-rose-900 border border-rose-300',
    scheduleWrapClass: 'border-rose-400 bg-rose-50',
    scheduleLeftClass: 'bg-rose-100/80 border-r border-rose-200 text-rose-950',
    scheduleTagClass: 'bg-rose-200 text-rose-900',
    scheduleRightTextClass: 'text-rose-900',
    reportTab: '5-3',
    reportTitle: '115學年度第1學期 教師特殊專案課務派代鐘點費印領清冊'
  },
  {
    value: '一般專案(公假)',
    key: 'general_project',
    label: '一般專案(公假)',
    shortLabel: '般專',
    adminOnly: false,
    defaultPayMode: 'public',
    docNoHint: '核准文號 (專案公假建議填寫)',
    reasonPlaceholder: '請填寫專案名稱與事由（如：【數位學習精進計畫】、【輔導團】...）',
    badgeClass: 'bg-sky-100 text-sky-900 border border-sky-300',
    scheduleWrapClass: 'border-sky-400 bg-sky-50',
    scheduleLeftClass: 'bg-sky-100/80 border-r border-sky-200 text-sky-950',
    scheduleTagClass: 'bg-sky-200 text-sky-900',
    scheduleRightTextClass: 'text-sky-900',
    reportTab: '5-2',
    reportTitle: '115學年度第1學期 教師一般專案（公假）課務派代鐘點費印領清冊'
  },
  {
    value: '身心調適假',
    key: 'mental_health',
    label: '身心調適假',
    shortLabel: '身心',
    adminOnly: false,
    defaultPayMode: 'public',
    docNoHint: '核准文號 (選填)',
    reasonPlaceholder: '如：教師申請身心調適假',
    badgeClass: 'bg-purple-100 text-purple-900 border border-purple-300',
    scheduleWrapClass: 'border-purple-400 bg-purple-50',
    scheduleLeftClass: 'bg-purple-100/80 border-r border-purple-200 text-purple-950',
    scheduleTagClass: 'bg-purple-200 text-purple-900',
    scheduleRightTextClass: 'text-purple-900',
    reportTab: '5-4',
    reportTitle: '115學年度第1學期 教師身心調適假專案鐘點費印領清冊'
  },
  {
    value: '病假',
    key: 'sick',
    label: '病假',
    shortLabel: '病假',
    adminOnly: false,
    defaultPayMode: 'public',
    docNoHint: '假單編號 / 證明備註 (選填)',
    reasonPlaceholder: '如：病假就醫（連請3日以上公費；未滿3日自理請將單價改為 0）',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
    scheduleWrapClass: 'border-amber-400 bg-amber-50',
    scheduleLeftClass: 'bg-amber-100/80 border-r border-amber-200 text-amber-950',
    scheduleTagClass: 'bg-amber-200 text-amber-900',
    scheduleRightTextClass: 'text-amber-900',
    reportTab: '5-5',
    reportTitle: '115學年度第1學期 教師病假課務派代鐘點費印領清冊'
  },
  {
    value: '公假',
    key: 'official',
    label: '公假',
    shortLabel: '公假',
    adminOnly: false,
    defaultPayMode: 'public',
    docNoHint: '核准文號 (公假建議填寫)',
    reasonPlaceholder: '如：公假出席研習、帶隊參賽、校務評鑑...',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
    scheduleWrapClass: 'border-emerald-400 bg-emerald-50',
    scheduleLeftClass: 'bg-emerald-100/80 border-r border-emerald-200 text-emerald-950',
    scheduleTagClass: 'bg-emerald-200 text-emerald-900',
    scheduleRightTextClass: 'text-emerald-900',
    reportTab: '5-1',
    reportTitle: '115學年度第1學期 教師一般公假課務派代鐘點費印領清冊'
  },
  {
    value: '其它',
    key: 'other',
    label: '其它',
    shortLabel: '其它',
    adminOnly: false,
    defaultPayMode: 'self',
    docNoHint: '核准文號 / 備註 (選填)',
    reasonPlaceholder: '請填寫細項假別與事由（如：婚假、喪假、產假、事假、私誼自理...）',
    badgeClass: 'bg-slate-200 text-slate-800 border border-slate-300',
    scheduleWrapClass: 'border-slate-400 bg-slate-50',
    scheduleLeftClass: 'bg-slate-200/80 border-r border-slate-300 text-slate-900',
    scheduleTagClass: 'bg-slate-300 text-slate-800',
    scheduleRightTextClass: 'text-slate-800',
    reportTab: '5-6',
    reportTitle: '115學年度第1學期 教師其它假別課務派代鐘點費印領清冊'
  }
];

// 2-3. 舊資料相容對應：將既有/歷史字串正規化為新 6 大假別
function normalizeLeaveType(rawFeeType, reason = '') {
  const f = String(rawFeeType || '').trim();
  const r = String(reason || '').trim();

  if (f === '特殊專案' || f.includes('特殊專案') || f.includes('特專')) return '特殊專案';
  if (f === '一般專案(公假)' || f === '一般專案' || f.includes('一般專案')) return '一般專案(公假)';
  if (f === '身心調適假' || f.includes('身心') || r.includes('身心調適')) return '身心調適假';
  if (f === '病假' || f.includes('病假') || f.includes('生理假')) return '病假';
  if (f === '其它' || f === '其他' || f.includes('自理') || f.includes('自費') || f.includes('喪') || f.includes('婚') || f.includes('產') || f.includes('事假')) return '其它';
  if (f === '公假' || f.includes('公')) return '公假';

  return f ? '其它' : '公假';
}

function getLeaveTypeConfig(rawFeeType, reason = '') {
  const normalized = normalizeLeaveType(rawFeeType, reason);
  return window.FEISHA_LEAVE_TYPES.find(item => item.value === normalized) || window.FEISHA_LEAVE_TYPES[4];
}

function getDefaultHourlyRate(rawFeeType, period = 1) {
  const rates = getFeishaRates();
  const p = Number(period) || 0;
  if (p === 8) return rates.eighthHourlyRate;
  const cfg = getLeaveTypeConfig(rawFeeType);
  return cfg.defaultPayMode === 'public' ? rates.regularHourlyRate : 0;
}

function populateLeaveTypeSelect(selectEl, options = {}) {
  if (!selectEl) return;
  const {
    includeAll = false,
    includeAdminOnly = true,
    selectedValue = null,
    showPriceHint = true
  } = options;

  const prevVal = selectedValue !== null ? selectedValue : selectEl.value;
  const rates = getFeishaRates();
  selectEl.innerHTML = '';

  if (includeAll) {
    selectEl.add(new Option('全部假別', 'all'));
  }

  window.FEISHA_LEAVE_TYPES.forEach((lt, idx) => {
    if (!includeAdminOnly && lt.adminOnly) return;
    let label = `${idx + 1}. ${lt.label}`;
    if (showPriceHint) {
      if (lt.adminOnly) {
        label += ` (組長專用・預設 $${rates.regularHourlyRate})`;
      } else if (lt.defaultPayMode === 'public') {
        label += ` (預設 $${rates.regularHourlyRate})`;
      } else {
        label += ' (預設 $0 / 可調單價)';
      }
    }
    selectEl.add(new Option(label, lt.value));
  });

  if (prevVal && Array.from(selectEl.options).some(o => o.value === prevVal)) {
    selectEl.value = prevVal;
  } else if (!includeAll) {
    const defaultVal = Array.from(selectEl.options).some(o => o.value === '公假') ? '公假' : (selectEl.options[0]?.value || '');
    if (defaultVal) selectEl.value = defaultVal;
  }
}

window.loadFeishaRates = loadFeishaRates;
window.getFeishaRates = getFeishaRates;
window.saveFeishaRates = saveFeishaRates;

// 2-4. 國定假日／停課日清單 (供 5-7 兼課超鐘點自動扣減，可於模組 6 自由增刪)
window.FEISHA_DEFAULT_HOLIDAYS = [
  { date: '1150925', name: '中秋節' },
  { date: '1150928', name: '教師節' },
  { date: '1151009', name: '國慶日補假' },
  { date: '1151026', name: '光復節補假' },
  { date: '1151225', name: '行憲紀念日' },
  { date: '1160101', name: '開國紀念日' }
];

const FEISHA_HOLIDAYS_STORAGE_KEY = 'feisha_holidays_115_1';

function loadFeishaHolidays() {
  try {
    const raw = localStorage.getItem(FEISHA_HOLIDAYS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        window.FEISHA_HOLIDAYS = parsed
          .filter(h => h && /^\d{7}$/.test(String(h.date || '').trim()))
          .map(h => ({ date: String(h.date).trim(), name: String(h.name || '停課日').trim() }))
          .sort((a, b) => a.date.localeCompare(b.date));
        return window.FEISHA_HOLIDAYS;
      }
    }
  } catch (e) {}
  window.FEISHA_HOLIDAYS = window.FEISHA_DEFAULT_HOLIDAYS.map(h => ({ ...h }));
  return window.FEISHA_HOLIDAYS;
}

function getFeishaHolidays() {
  if (!Array.isArray(window.FEISHA_HOLIDAYS)) return loadFeishaHolidays();
  return window.FEISHA_HOLIDAYS;
}

function saveFeishaHolidays(list) {
  const cleaned = (Array.isArray(list) ? list : [])
    .filter(h => h && /^\d{7}$/.test(String(h.date || '').trim()))
    .map(h => ({ date: String(h.date).trim(), name: String(h.name || '停課日').trim() }))
    .sort((a, b) => a.date.localeCompare(b.date));
  window.FEISHA_HOLIDAYS = cleaned;
  try {
    localStorage.setItem(FEISHA_HOLIDAYS_STORAGE_KEY, JSON.stringify(cleaned));
  } catch (e) {}
  return cleaned;
}

loadFeishaHolidays();

// 2-5. Google 日曆連動設定與教師通知信箱管理 (做法 B：共用日曆 + 當事人 Email 精準邀請)
const FEISHA_CALENDAR_CONFIG_KEY = 'feisha_calendar_config_115_1';
const FEISHA_TEACHER_EMAILS_KEY = 'feisha_teacher_emails_115_1';

window.FEISHA_CALENDAR_COLOR_MAP = {
  'sub': '10',      // 代課：綠色 (Basil)
  'homeroom': '5',  // 代導：黃色 (Banana)
  'swap': '9'       // 互調課：藍色 (Blueberry)
};

function getCalendarConfig() {
  const defaults = {
    calendarId: window.FEISHA_SYSTEM_CONFIG?.calendarId || '',
    reminderMode: 'fixed_0800', // 固定當日早上 08:00 通知
    reminderMinutes: 'fixed_0800',
    enableAutoSync: true,
    syncSwaps: true,
    inviteGuests: true
  };
  try {
    const raw = localStorage.getItem(FEISHA_CALENDAR_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const remVal = parsed.reminderMode || (parsed.reminderMinutes !== undefined ? String(parsed.reminderMinutes) : defaults.reminderMode);
        return {
          calendarId: String(parsed.calendarId ?? defaults.calendarId).trim(),
          reminderMode: remVal,
          reminderMinutes: remVal,
          enableAutoSync: parsed.enableAutoSync !== false,
          syncSwaps: parsed.syncSwaps !== false,
          inviteGuests: parsed.inviteGuests !== false
        };
      }
    }
  } catch (e) {}
  return defaults;
}

function saveCalendarConfig(cfg) {
  const merged = { ...getCalendarConfig(), ...cfg };
  merged.calendarId = String(merged.calendarId || '').trim();
  const remVal = String(merged.reminderMode ?? merged.reminderMinutes ?? 'fixed_0800').trim() || 'fixed_0800';
  merged.reminderMode = remVal;
  merged.reminderMinutes = remVal;
  try {
    localStorage.setItem(FEISHA_CALENDAR_CONFIG_KEY, JSON.stringify(merged));
  } catch (e) {}
  if (window.FEISHA_SYSTEM_CONFIG) {
    window.FEISHA_SYSTEM_CONFIG.calendarId = merged.calendarId;
    window.FEISHA_SYSTEM_CONFIG.reminderMinutes = remVal;
  }
  if (window.appData && window.appData.config) {
    window.appData.config.calendarId = merged.calendarId;
    window.appData.config.reminderMinutes = remVal;
  }
  return merged;
}

function getTeacherEmails() {
  const map = {};
  const roster = window.TEACHER_ROSTER || {};
  Object.keys(roster).forEach(name => {
    if (roster[name]?.email) map[name] = String(roster[name].email).trim();
  });
  try {
    const raw = localStorage.getItem(FEISHA_TEACHER_EMAILS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        Object.keys(parsed).forEach(k => {
          const v = String(parsed[k] || '').trim();
          if (v) map[k] = v;
        });
      }
    }
  } catch (e) {}
  return map;
}

function getTeacherEmail(teacherName) {
  if (!teacherName) return '';
  const map = getTeacherEmails();
  return map[teacherName] || '';
}

function saveTeacherEmail(teacherName, email) {
  if (!teacherName) return;
  const cleanEmail = String(email || '').trim();
  let stored = {};
  try {
    const raw = localStorage.getItem(FEISHA_TEACHER_EMAILS_KEY);
    if (raw) stored = JSON.parse(raw) || {};
  } catch (e) {}
  if (cleanEmail) stored[teacherName] = cleanEmail;
  else delete stored[teacherName];
  try {
    localStorage.setItem(FEISHA_TEACHER_EMAILS_KEY, JSON.stringify(stored));
  } catch (e) {}
  if (window.TEACHER_ROSTER && window.TEACHER_ROSTER[teacherName]) {
    window.TEACHER_ROSTER[teacherName].email = cleanEmail;
  }
}

function rocDateToIsoYmd(rocStr) {
  const s = String(rocStr || '').replace(/[^0-9]/g, '');
  if (s.length !== 7) return null;
  const y = parseInt(s.slice(0, 3), 10) + 1911;
  const m = s.slice(3, 5);
  const d = s.slice(5, 7);
  return `${y}-${m}-${d}`;
}

function getPeriodTimeRange(periodNum) {
  const p = Number(periodNum);
  const found = (window.FEISHA_PERIODS || []).find(item => Number(item.period) === p);
  if (found) return { start: found.startTime, end: found.endTime, name: found.name };
  return { start: '07:30', end: '08:15', name: '早自習' };
}

function isRocDateTodayOrFuture(rocStr) {
  const ymd = rocDateToIsoYmd(rocStr);
  if (!ymd) return false;
  const now = new Date();
  const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return ymd >= todayYmd;
}

function buildCalendarEventPayloadForTask(task) {
  if (!task) return null;
  const ymd = rocDateToIsoYmd(task.date);
  if (!ymd) return null;

  const cfg = getCalendarConfig();
  const isHomeroom = String(task.classId || '') === '代導' || String(task.classPeriod || '').includes('代導') || Number(task.period) === 0;
  const periodNum = isHomeroom ? 0 : (Number(task.period) || 1);
  const timeRange = getPeriodTimeRange(periodNum);
  const colorId = isHomeroom ? window.FEISHA_CALENDAR_COLOR_MAP.homeroom : window.FEISHA_CALENDAR_COLOR_MAP.sub;

  const cpLabel = isHomeroom ? (task.classPeriod || '代導') : `${task.classId || ''}班 ${task.subject || '代課'} (第${periodNum}節)`;
  // 標題與說明刻意不放假別（特殊專案／公假／病假等）與事由，保護同仁隱私
  const title = isHomeroom
    ? `[代導] ${task.subTeacher} → ${cpLabel}（代${task.origTeacher || ''}）`
    : `[代課] ${task.subTeacher} → ${cpLabel}（代${task.origTeacher || ''}）`;

  const descriptionLines = [
    `【飛沙國中 課務排代通知】`,
    `• 授課／代理教師：${task.subTeacher || ''} (${task.subTitle || '教師'})`,
    `• 原任課教師：${task.origTeacher || '無'}`,
    `• 班級／節次：${task.classPeriod || `${task.classId || ''}/${periodNum}`}`,
    `• 系統單號：${task.id || ''}`
  ].filter(Boolean);

  const guests = [];
  if (cfg.inviteGuests) {
    const subMail = getTeacherEmail(task.subTeacher);
    const origMail = getTeacherEmail(task.origTeacher);
    if (subMail) guests.push(subMail);
    if (origMail && origMail !== subMail) guests.push(origMail);
  }

  return {
    recordType: 'task',
    recordId: task.id || '',
    calendarId: cfg.calendarId,
    title,
    startIso: `${ymd}T${timeRange.start}:00+08:00`,
    endIso: `${ymd}T${timeRange.end}:00+08:00`,
    location: task.classId && task.classId !== '代導' ? `${task.classId} 教室` : '飛沙國中',
    description: descriptionLines.join('\n'),
    colorId,
    reminderMode: cfg.reminderMode || 'fixed_0800',
    reminderMinutes: cfg.reminderMode || 'fixed_0800',
    guests,
    isFutureOrToday: isRocDateTodayOrFuture(task.date)
  };
}

function buildCalendarEventPayloadsForSwap(swap) {
  if (!swap || swap.status === '已作廢') return [];
  const cfg = getCalendarConfig();
  const events = [];
  const guests = [];
  if (cfg.inviteGuests) {
    const m1 = getTeacherEmail(swap.origTeacher);
    const m2 = getTeacherEmail(swap.targetTeacher);
    if (m1) guests.push(m1);
    if (m2 && m2 !== m1) guests.push(m2);
  }

  // 事件 1：原時段改由調課教師 (targetTeacher) 授課（不含事由）
  const origYmd = rocDateToIsoYmd(swap.origDate);
  if (origYmd) {
    const t1 = getPeriodTimeRange(swap.origPeriod);
    events.push({
      recordType: 'swap',
      recordId: `${swap.id || ''}_1`,
      swapId: swap.id || '',
      calendarId: cfg.calendarId,
      title: `[調課] ${swap.targetTeacher} 授課（原${swap.origTeacher}｜${swap.origClassSubject || ''} 第${swap.origPeriod}節）`,
      startIso: `${origYmd}T${t1.start}:00+08:00`,
      endIso: `${origYmd}T${t1.end}:00+08:00`,
      location: '飛沙國中',
      description: `【飛沙國中 同仁互調課通知】\n• 本時段授課教師：${swap.targetTeacher}\n• 原排定教師：${swap.origTeacher} (${swap.origClassSubject || ''})\n• 對調時段：${swap.targetDate} 第${swap.targetPeriod}節 (${swap.targetClassSubject || ''})\n• 調課單號：${swap.id || ''}`,
      colorId: window.FEISHA_CALENDAR_COLOR_MAP.swap || '9',
      reminderMode: cfg.reminderMode || 'fixed_0800',
      reminderMinutes: cfg.reminderMode || 'fixed_0800',
      guests,
      isFutureOrToday: isRocDateTodayOrFuture(swap.origDate)
    });
  }

  // 事件 2：調移時段改由申請教師 (origTeacher) 授課（不含事由）
  const targetYmd = rocDateToIsoYmd(swap.targetDate);
  if (targetYmd) {
    const t2 = getPeriodTimeRange(swap.targetPeriod);
    events.push({
      recordType: 'swap',
      recordId: `${swap.id || ''}_2`,
      swapId: swap.id || '',
      calendarId: cfg.calendarId,
      title: `[調課] ${swap.origTeacher} 授課（原${swap.targetTeacher}｜${swap.targetClassSubject || ''} 第${swap.targetPeriod}節）`,
      startIso: `${targetYmd}T${t2.start}:00+08:00`,
      endIso: `${targetYmd}T${t2.end}:00+08:00`,
      location: '飛沙國中',
      description: `【飛沙國中 同仁互調課通知】\n• 本時段授課教師：${swap.origTeacher}\n• 原排定教師：${swap.targetTeacher} (${swap.targetClassSubject || ''})\n• 對調時段：${swap.origDate} 第${swap.origPeriod}節 (${swap.origClassSubject || ''})\n• 調課單號：${swap.id || ''}`,
      colorId: window.FEISHA_CALENDAR_COLOR_MAP.swap || '9',
      reminderMode: cfg.reminderMode || 'fixed_0800',
      reminderMinutes: cfg.reminderMode || 'fixed_0800',
      guests,
      isFutureOrToday: isRocDateTodayOrFuture(swap.targetDate)
    });
  }

  return events;
}

function buildGoogleCalendarTemplateUrl(ev) {
  if (!ev || !ev.startIso || !ev.endIso) return '';
  // Google Calendar TEMPLATE dates (local time YYYYMMDDTHHMMSS + ctz=Asia/Taipei)
  const fmt = (iso) => iso.slice(0, 19).replace(/[-:]/g, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title || '飛沙國中課務異動',
    dates: `${fmt(ev.startIso)}/${fmt(ev.endIso)}`,
    ctz: 'Asia/Taipei',
    details: ev.description || '',
    location: ev.location || '飛沙國中'
  });
  if (Array.isArray(ev.guests) && ev.guests.length > 0) {
    params.set('add', ev.guests.join(','));
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function openGoogleCalendarForTask(taskId) {
  const task = (window.appData?.tasks || []).find(t => t.id === taskId);
  if (!task) return;
  const payload = buildCalendarEventPayloadForTask(task);
  if (!payload) {
    alert('⚠️ 該筆紀錄日期格式無法轉換為日曆行程！');
    return;
  }
  const url = buildGoogleCalendarTemplateUrl(payload);
  window.open(url, '_blank', 'noopener');
}

function openGoogleCalendarForSwap(swapId) {
  const swap = (window.appData?.swaps || []).find(s => s.id === swapId);
  if (!swap) return;
  const payloads = buildCalendarEventPayloadsForSwap(swap);
  if (payloads.length === 0) {
    alert('⚠️ 該筆調課無法建立日曆行程（可能已作廢或日期異常）！');
    return;
  }
  window.open(buildGoogleCalendarTemplateUrl(payloads[0]), '_blank', 'noopener');
}

window.loadFeishaHolidays = loadFeishaHolidays;
window.getFeishaHolidays = getFeishaHolidays;
window.saveFeishaHolidays = saveFeishaHolidays;
window.getCalendarConfig = getCalendarConfig;
window.saveCalendarConfig = saveCalendarConfig;
window.getTeacherEmails = getTeacherEmails;
window.getTeacherEmail = getTeacherEmail;
window.saveTeacherEmail = saveTeacherEmail;
window.rocDateToIsoYmd = rocDateToIsoYmd;
window.getPeriodTimeRange = getPeriodTimeRange;
window.isRocDateTodayOrFuture = isRocDateTodayOrFuture;
window.buildCalendarEventPayloadForTask = buildCalendarEventPayloadForTask;
window.buildCalendarEventPayloadsForSwap = buildCalendarEventPayloadsForSwap;
window.buildGoogleCalendarTemplateUrl = buildGoogleCalendarTemplateUrl;
window.openGoogleCalendarForTask = openGoogleCalendarForTask;
window.openGoogleCalendarForSwap = openGoogleCalendarForSwap;
window.normalizeLeaveType = normalizeLeaveType;
window.getLeaveTypeConfig = getLeaveTypeConfig;
window.getDefaultHourlyRate = getDefaultHourlyRate;
window.populateLeaveTypeSelect = populateLeaveTypeSelect;

// 3. 班級常任導師對照表
window.FEISHA_HOMEROOM_MAP = {
  '701': '阮建安',
  '801': '蔡明振',
  '901': '張碧菁',
  '902': '林㞽鋌'
};

// 4. 全校作息時間表 (第 0 節早自習至第 8 節課輔)
window.FEISHA_PERIODS = [
  { period: 0, name: '早自習', startTime: '07:30', endTime: '08:15', isZero: true },
  { period: 1, name: '第一節', startTime: '08:30', endTime: '09:15' },
  { period: 2, name: '第二節', startTime: '09:25', endTime: '10:10' },
  { period: 3, name: '第三節', startTime: '10:20', endTime: '11:05' },
  { period: 4, name: '第四節', startTime: '11:15', endTime: '12:00' },
  { period: 5, name: '第五節', startTime: '13:15', endTime: '14:00' },
  { period: 6, name: '第六節', startTime: '14:10', endTime: '14:55' },
  { period: 7, name: '第七節', startTime: '15:05', endTime: '15:50' },
  { period: 8, name: '第八節', startTime: '16:10', endTime: '16:55', isEighth: true }
];

// 5. 全校 13 位編制教師名冊 (嚴格如實對齊試算表：蔡麗昭 主任為教導主任)
window.TEACHER_ROSTER = {
  '阮建安': { title: '701導師', subject: '國文/數學', baseHours: 16, overloadHours: 3, overloadPeriods: ['1-5', '2-1', '3-1'], password: '1234' },
  '吳靜瑜': { title: '專任教師', subject: '英語', baseHours: 18, overloadHours: 2, overloadPeriods: ['1-8', '3-8'], password: '1234' },
  '蔡明振': { title: '801導師', subject: '國文', baseHours: 16, overloadHours: 3, overloadPeriods: ['1-3', '2-6', '3-6'], password: '1234' },
  '張碧菁': { title: '901導師', subject: '數學', baseHours: 16, overloadHours: 1, overloadPeriods: ['5-4'], password: '1234' },
  '林㞽鋌': { title: '902導師', subject: '自然', baseHours: 16, overloadHours: 3, overloadPeriods: ['2-4', '3-4', '4-5'], password: '1234' },
  '施銘權': { title: '教務組長', subject: '數學', baseHours: 10, overloadHours: 2, overloadPeriods: ['1-7', '4-6'], password: '1234' },
  '林秋霞': { title: '訓導組長', subject: '體育', baseHours: 10, overloadHours: 1, overloadPeriods: ['2-2'], password: '1234' },
  '李貞慧': { title: '輔導主任', subject: '社會', baseHours: 2, overloadHours: 4, overloadPeriods: ['1-7', '2-1', '2-4', '4-3'], password: '1234' },
  '吳俊德': { title: '總務主任', subject: '生科/健體', baseHours: 2, overloadHours: 2, overloadPeriods: ['1-5', '2-3'], password: '1234' },
  '蔡芷儀': { title: '專任教師', subject: '藝術', baseHours: 18, overloadHours: 0, overloadPeriods: [], password: '1234' },
  '陳文鈴': { title: '專任教師', subject: '綜合/童軍', baseHours: 18, overloadHours: 0, overloadPeriods: [], password: '1234' },
  '蔡麗昭': { title: '教導主任', subject: '自然', baseHours: 2, overloadHours: 2, overloadPeriods: ['3-3', '4-3'], password: '1234' },
  '鄭宇涵': { title: '資源班導師', subject: '特教', baseHours: 16, overloadHours: 0, overloadPeriods: [], password: '1234' }
};

// 6. 官方 178 堂基準課表矩陣
const COMPACT_BASELINE_SCHEDULE = [
  // 701 (40)
  ['701',1,1,'國文','阮建安',0],['701',1,2,'英語','吳靜瑜',0],['701',1,3,'童軍','陳文鈴',0],['701',1,4,'自然','林㞽鋌',0],
  ['701',1,5,'社會','阮建安',1],['701',1,6,'藝術','蔡芷儀',0],['701',1,7,'健康','施銘權',1],['701',1,8,'數學_輔','施銘權',0],
  ['701',2,1,'社會','阮建安',1],['701',2,2,'體育','林秋霞',1],['701',2,3,'生活科技','吳俊德',0],['701',2,4,'資訊科技','林㞽鋌',1],
  ['701',2,5,'英語','吳靜瑜',0],['701',2,6,'數學','施銘權',0],['701',2,7,'國文','阮建安',0],['701',2,8,'國文_輔','阮建安',0],
  ['701',3,1,'社會','阮建安',1],['701',3,2,'國文','阮建安',0],['701',3,3,'藝術','蔡芷儀',0],['701',3,4,'飛海沙','林㞽鋌',1],
  ['701',3,5,'輔導','陳文鈴',0],['701',3,6,'數學','施銘權',0],['701',3,7,'藝起繪英語','吳靜瑜',0],['701',3,8,'自然_輔','林㞽鋌',0],
  ['701',4,1,'藝術','蔡芷儀',0],['701',4,2,'體育','林秋霞',0],['701',4,3,'國文','阮建安',0],['701',4,4,'數學','施銘權',0],
  ['701',4,5,'家政','陳文鈴',0],['701',4,6,'自然','林㞽鋌',0],['701',4,7,'英語','吳靜瑜',0],['701',4,8,'社會_輔','阮建安',0],
  ['701',5,1,'數學','施銘權',0],['701',5,2,'國文','阮建安',0],['701',5,3,'自然','林㞽鋌',0],['701',5,4,'閩南語','張碧菁',1],
  ['701',5,5,'飛中藝人','陳文鈴',0],['701',5,6,'飛中藝人','陳文鈴',0],['701',5,7,'飛中好品','阮建安',0],['701',5,8,'英語_輔','吳靜瑜',0],

  // 801 (40)
  ['801',1,1,'英語','吳靜瑜',0],['801',1,2,'體育','林秋霞',0],['801',1,3,'社會','蔡明振',1],['801',1,4,'數學','施銘權',0],
  ['801',1,5,'生活科技','吳俊德',0],['801',1,6,'自然','林㞽鋌',0],['801',1,7,'國文','蔡明振',0],['801',1,8,'國文_輔','蔡明振',0],
  ['801',2,1,'童軍','陳文鈴',0],['801',2,2,'國文','蔡明振',0],['801',2,3,'資訊科技','林㞽鋌',0],['801',2,4,'英語','吳靜瑜',0],
  ['801',2,5,'藝術','蔡芷儀',0],['801',2,6,'社會','蔡明振',1],['801',2,7,'數學','施銘權',0],['801',2,8,'自然_輔','林㞽鋌',0],
  ['801',3,1,'自然','林㞽鋌',0],['801',3,2,'輔導','陳文鈴',0],['801',3,3,'國文','蔡明振',0],['801',3,4,'數學','施銘權',0],
  ['801',3,5,'閩南語','張碧菁',0],['801',3,6,'社會','蔡明振',1],['801',3,7,'藝術','蔡芷儀',0],['801',3,8,'英語_輔','吳靜瑜',0],
  ['801',4,1,'國文','蔡明振',0],['801',4,2,'藝術','蔡芷儀',0],['801',4,3,'體育','林秋霞',0],['801',4,4,'英語','吳靜瑜',0],
  ['801',4,5,'說古道今','林㞽鋌',1],['801',4,6,'健康','施銘權',1],['801',4,7,'家政','陳文鈴',0],['801',4,8,'數學_輔','施銘權',0],
  ['801',5,1,'自然','林㞽鋌',0],['801',5,2,'大藝術家英語','吳靜瑜',0],['801',5,3,'數學','施銘權',0],['801',5,4,'國文','蔡明振',0],
  ['801',5,5,'飛中藝人','吳靜瑜',0],['801',5,6,'飛中藝人','吳靜瑜',0],['801',5,7,'飛中好品','蔡明振',0],['801',5,8,'社會_輔','蔡明振',0],

  // 901 (40)
  ['901',1,1,'數學','張碧菁',0],['901',1,2,'社會','李貞慧',0],['901',1,3,'體育','林秋霞',0],['901',1,4,'藝術','蔡芷儀',0],
  ['901',1,5,'家政','陳文鈴',0],['901',1,6,'英語','吳靜瑜',0],['901',1,7,'國文','阮建安',0],['901',1,8,'國文_輔','阮建安',0],
  ['901',2,1,'社會','李貞慧',1],['901',2,2,'資訊科技','林㞽鋌',0],['901',2,3,'國文','阮建安',0],['901',2,4,'世界之眼','李貞慧',1],
  ['901',2,5,'輔導','陳文鈴',0],['901',2,6,'數學','張碧菁',0],['901',2,7,'自然','蔡麗昭',0],['901',2,8,'數學_輔','張碧菁',0],
  ['901',3,1,'自然','蔡麗昭',0],['901',3,2,'健康','張碧菁',0],['901',3,3,'英語','吳靜瑜',0],['901',3,4,'國文','阮建安',0],
  ['901',3,5,'藝術','蔡芷儀',0],['901',3,6,'體育','林秋霞',0],['901',3,7,'數學','張碧菁',0],['901',3,8,'社會_輔','李貞慧',0],
  ['901',4,1,'國文','阮建安',0],['901',4,2,'英語','吳靜瑜',0],['901',4,3,'自然','蔡麗昭',1],['901',4,4,'社會','李貞慧',0],
  ['901',4,5,'書海飛閱','阮建安',0],['901',4,6,'藝術','蔡芷儀',0],['901',4,7,'生活科技','吳俊德',0],['901',4,8,'英語_輔','吳靜瑜',0],
  ['901',5,1,'數學','張碧菁',0],['901',5,2,'童軍','陳文鈴',0],['901',5,3,'國文','阮建安',0],['901',5,4,'神遊希臘神話','吳靜瑜',0],
  ['901',5,5,'飛中藝人','張碧菁',0],['901',5,6,'飛中藝人','張碧菁',0],['901',5,7,'飛中好品','張碧菁',0],['901',5,8,'自然_輔','蔡麗昭',0],

  // 902 (40)
  ['902',1,1,'國文','蔡明振',0],['902',1,2,'童軍','陳文鈴',0],['902',1,3,'健康','張碧菁',0],['902',1,4,'數學','張碧菁',0],
  ['902',1,5,'藝術','蔡芷儀',0],['902',1,6,'體育','林秋霞',0],['902',1,7,'世界之眼','李貞慧',1],['902',1,8,'英語_輔','吳靜瑜',0],
  ['902',2,1,'資訊科技','林㞽鋌',0],['902',2,2,'英語','吳靜瑜',0],['902',2,3,'輔導','陳文鈴',0],['902',2,4,'國文','蔡明振',0],
  ['902',2,5,'社會','李貞慧',0],['902',2,6,'自然','蔡麗昭',0],['902',2,7,'藝術','蔡芷儀',0],['902',2,8,'國文_輔','蔡明振',0],
  ['902',3,1,'國文','蔡明振',0],['902',3,2,'體育','林秋霞',0],['902',3,3,'自然','蔡麗昭',1],['902',3,4,'家政','陳文鈴',0],
  ['902',3,5,'神遊希臘神話','吳靜瑜',0],['902',3,6,'數學','張碧菁',0],['902',3,7,'社會','李貞慧',0],['902',3,8,'數學_輔','張碧菁',0],
  ['902',4,1,'英語','吳靜瑜',0],['902',4,2,'國文','蔡明振',0],['902',4,3,'社會','李貞慧',1],['902',4,4,'數學','張碧菁',0],
  ['902',4,5,'書海飛閱','蔡明振',0],['902',4,6,'生活科技','吳俊德',0],['902',4,7,'藝術','蔡芷儀',0],['902',4,8,'自然_輔','蔡麗昭',0],
  ['902',5,1,'英語','吳靜瑜',0],['902',5,2,'數學','張碧菁',0],['902',5,3,'國文','蔡明振',0],['902',5,4,'自然','蔡麗昭',0],
  ['902',5,5,'飛中藝人','蔡芷儀',0],['902',5,6,'飛中藝人','蔡芷儀',0],['902',5,7,'飛中好品','林㞽鋌',0],['902',5,8,'社會_輔','李貞慧',0],

  // 特教資源班抽離 (18)
  ['學701',1,1,'國文','鄭宇涵',0],['學701',2,6,'數學','鄭宇涵',0],['學701',2,7,'國文','鄭宇涵',0],
  ['學701',3,1,'學習策略','鄭宇涵',0],['學701',3,2,'國文','鄭宇涵',0],['學701',3,6,'數學','鄭宇涵',0],
  ['學701',4,3,'國文','鄭宇涵',0],['學701',4,4,'數學','鄭宇涵',0],['學701',5,1,'數學','鄭宇涵',0],
  ['學701',5,2,'國文','鄭宇涵',0],['學701',5,7,'社會技巧','鄭宇涵',0],
  ['學801',1,7,'國文','鄭宇涵',0],['學801',2,2,'國文','鄭宇涵',0],['學801',3,1,'學習策略','鄭宇涵',0],
  ['學801',3,3,'國文','鄭宇涵',0],['學801',4,1,'國文','鄭宇涵',0],['學801',5,4,'國文','鄭宇涵',0],
  ['學801',5,7,'社會技巧','鄭宇涵',0]
];

window.BASELINE_SCHEDULE_MATRIX = COMPACT_BASELINE_SCHEDULE.map(r => ({
  classId: r[0],
  day: r[1],
  period: r[2],
  subject: r[3],
  teacher: r[4],
  isOvertime: r[5] === 1,
  isSpecialEd: r[0].startsWith('學'),
  isAfterschool: r[2] === 8
}));