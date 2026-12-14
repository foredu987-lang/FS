/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 同仁自辦調代課核心引擎 (js/swaps.js)
 * 
 * 整合兩大功能模組：
 * 1. 方案一：同仁互調課 (Swap)
 *    - 嚴格限定「同一班級」內調課 (維持課綱法定領域時數平衡)
 *    - 杜絕自己調自己、重複調用已生效課堂、字串污染清洗
 *    - 方案 A 全天 1~8 節彩色進度條 ＋ 五欄式每週無衝堂推薦看板 ＋ 可選月月曆指示器
 * 
 * 2. 方案二：同仁自辦委託代課 (Substitute)
 *    - 委託人單向委託，受託代課教師在該時段必須為「完全空堂」
 *    - 即時檢核防撞堂：同一時段絕不允許一人代兩班，同一課堂不允許重複委託
 *    - 支援公假代課 ($455，需核准文號) 與私誼課務自理 (自費 $0)
 *    - 智慧空堂人選推薦看板 (同領域學科優先 ＋ 同班科任優先 ＋ 方案 A 8 節全景進度條)
 *    - 直接寫入 tasks 總母表，課表、月曆與月結清冊即刻全自動連動！
 */

// ==========================================
// 0. 模組 3 子頁籤切換：互調課 (swap) vs 自辦代課 (sub)
// ==========================================
let currentModule3SubTab = 'swap';

function switchModule3SubTab(tab) {
  currentModule3SubTab = tab;
  const swapPane = document.getElementById('mod3SwapPane');
  const subPane = document.getElementById('mod3SubPane');
  const swapBtn = document.getElementById('subtab-mod3-swap');
  const subBtn = document.getElementById('subtab-mod3-sub');

  if (tab === 'swap') {
    if (swapPane) swapPane.classList.remove('hidden');
    if (subPane) subPane.classList.add('hidden');
    if (swapBtn) {
      swapBtn.className = "px-4 py-2 rounded-xl font-bold text-xs bg-indigo-600 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5";
    }
    if (subBtn) {
      subBtn.className = "px-4 py-2 rounded-xl font-semibold text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer flex items-center gap-1.5";
    }
    renderSwapsTable();
  } else {
    if (swapPane) swapPane.classList.add('hidden');
    if (subPane) subPane.classList.remove('hidden');
    if (subBtn) {
      subBtn.className = "px-4 py-2 rounded-xl font-bold text-xs bg-emerald-600 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5";
    }
    if (swapBtn) {
      swapBtn.className = "px-4 py-2 rounded-xl font-semibold text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer flex items-center gap-1.5";
    }
    initSubFormControls();
    renderSubstitutesTable();
  }
}

// 月曆檢視內部狀態
window.swapCalendarState = {
  viewYear: 2026,
  viewMonth: 11
};

// ==========================================
// 1. 方案一：調課表單之週次與星期聯動控制
// ==========================================
function initSwapFormControls() {
  const origWeekSel = document.getElementById('swapOrigWeek');
  const targetWeekSel = document.getElementById('swapTargetWeek');
  if (!origWeekSel || !targetWeekSel) return;

  const curW = window.currentWeek || 1;

  origWeekSel.innerHTML = '';
  targetWeekSel.innerHTML = '';
  for (let w = 1; w <= 21; w++) {
    const dates = typeof getWeekDates === 'function' ? getWeekDates(w) : [];
    const label = dates.length ? `第 ${w} 週 (${dates[0].month}/${dates[0].date} ~ ${dates[4].month}/${dates[4].date})` : `第 ${w} 週`;
    origWeekSel.add(new Option(label, w, false, w === curW));
    targetWeekSel.add(new Option(label, w, false, w === curW));
  }

  syncModule3RoleLocks();
  updateOrigDayOptions();
  updateTargetDayOptions();
  syncCalendarToSelectedDates();
}

// 依目前登入身分鎖定模組 3 的本人選單與單價權限
function syncModule3RoleLocks() {
  const user = window.currentUser || { role: 'guest' };
  const isTeacher = (user.role === 'teacher' && Boolean(user.teacherName));
  const isAdmin = (user.role === 'admin');

  const swapOrigSel = document.getElementById('swapOrigTeacher');
  if (swapOrigSel) {
    if (isTeacher) {
      if (Array.from(swapOrigSel.options).some(o => o.value === user.teacherName)) {
        swapOrigSel.value = user.teacherName;
      }
      swapOrigSel.disabled = true;
      swapOrigSel.classList.add('bg-slate-100', 'text-slate-600', 'cursor-not-allowed');
      swapOrigSel.title = '一般教師身分已自動鎖定為本人';
    } else {
      swapOrigSel.disabled = false;
      swapOrigSel.classList.remove('bg-slate-100', 'text-slate-600', 'cursor-not-allowed');
      swapOrigSel.title = '';
    }
  }

  const subOrigSel = document.getElementById('subOrigTeacher');
  if (subOrigSel) {
    if (isTeacher) {
      if (Array.from(subOrigSel.options).some(o => o.value === user.teacherName)) {
        subOrigSel.value = user.teacherName;
      }
      subOrigSel.disabled = true;
      subOrigSel.classList.add('bg-slate-100', 'text-slate-600', 'cursor-not-allowed');
      subOrigSel.title = '一般教師身分已自動鎖定為本人';
    } else {
      subOrigSel.disabled = false;
      subOrigSel.classList.remove('bg-slate-100', 'text-slate-600', 'cursor-not-allowed');
      subOrigSel.title = '';
    }
  }

  const rateInput = document.getElementById('subHourlyRate');
  const rateHint = document.getElementById('subRateRoleHint');
  const eighthBtn = document.getElementById('subRateEighthBtn');
  if (rateInput) {
    if (isAdmin) {
      rateInput.readOnly = false;
      rateInput.classList.remove('bg-slate-100', 'text-slate-600');
      rateInput.classList.add('bg-indigo-50/40', 'text-indigo-950');
      if (rateHint) rateHint.textContent = '(組長權限：可自由輸入特殊價錢)';
      if (eighthBtn) eighthBtn.classList.remove('hidden');
    } else {
      rateInput.readOnly = true;
      rateInput.classList.remove('bg-indigo-50/40', 'text-indigo-950');
      rateInput.classList.add('bg-slate-100', 'text-slate-700');
      if (rateHint) rateHint.textContent = '(系統依假別/節次自動帶入；特殊價錢請洽組長)';
      if (eighthBtn) eighthBtn.classList.add('hidden');
    }
  }
}

function updateOrigDayOptions() {
  const weekSel = document.getElementById('swapOrigWeek');
  const daySel = document.getElementById('swapOrigDay');
  if (!weekSel || !daySel) return;

  const w = parseInt(weekSel.value, 10) || 1;
  const dates = typeof getWeekDates === 'function' ? getWeekDates(w) : [];
  const dayNames = ['週一', '週二', '週三', '週四', '週五'];

  daySel.innerHTML = '';
  dates.forEach((d, idx) => {
    const opt = new Option(`${dayNames[idx]} (${d.month}/${d.date})`, idx + 1);
    opt.dataset.roc = d.fullRoc;
    opt.dataset.year = d.year || (parseInt(d.fullRoc.slice(0, 3), 10) + 1911);
    opt.dataset.month = d.month;
    opt.dataset.date = d.date;
    daySel.add(opt);
  });

  updateOrigCourseOptions();
  renderSwapCalendar();
}

function updateTargetDayOptions() {
  const weekSel = document.getElementById('swapTargetWeek');
  const daySel = document.getElementById('swapTargetDay');
  if (!weekSel || !daySel) return;

  const w = parseInt(weekSel.value, 10) || 1;
  const dates = typeof getWeekDates === 'function' ? getWeekDates(w) : [];
  const dayNames = ['週一', '週二', '週三', '週四', '週五'];

  daySel.innerHTML = '';
  dates.forEach((d, idx) => {
    const opt = new Option(`${dayNames[idx]} (${d.month}/${d.date})`, idx + 1);
    opt.dataset.roc = d.fullRoc;
    opt.dataset.year = d.year || (parseInt(d.fullRoc.slice(0, 3), 10) + 1911);
    opt.dataset.month = d.month;
    opt.dataset.date = d.date;
    daySel.add(opt);
  });

  updateTargetCourseOptions();
  renderSwapCalendar();
}

function syncCalendarToSelectedDates() {
  const origDayOpt = document.getElementById('swapOrigDay')?.selectedOptions[0];
  if (origDayOpt && origDayOpt.dataset.year && origDayOpt.dataset.month) {
    window.swapCalendarState.viewYear = parseInt(origDayOpt.dataset.year, 10);
    window.swapCalendarState.viewMonth = parseInt(origDayOpt.dataset.month, 10);
  }
  renderSwapCalendar();
}

function changeSwapCalendarMonth(delta) {
  let m = window.swapCalendarState.viewMonth + delta;
  let y = window.swapCalendarState.viewYear;
  if (m < 1) {
    m = 12;
    y--;
  } else if (m > 12) {
    m = 1;
    y++;
  }
  window.swapCalendarState.viewYear = y;
  window.swapCalendarState.viewMonth = m;
  renderSwapCalendar();
}

function resetSwapCalendarToSelectedMonth() {
  syncCalendarToSelectedDates();
}

function renderSwapCalendar() {
  const titleEl = document.getElementById('swapCalendarTitle');
  const gridEl = document.getElementById('swapCalendarGrid');
  if (!titleEl || !gridEl) return;

  const y = window.swapCalendarState.viewYear;
  const m = window.swapCalendarState.viewMonth;
  titleEl.textContent = `${y}年 ${m}月`;

  const origDayOpt = document.getElementById('swapOrigDay')?.selectedOptions[0];
  const origRoc = origDayOpt ? origDayOpt.dataset.roc : '';
  const origTeacher = document.getElementById('swapOrigTeacher')?.value || '申請人';

  const targetDayOpt = document.getElementById('swapTargetDay')?.selectedOptions[0];
  const targetRoc = targetDayOpt ? targetDayOpt.dataset.roc : '';
  const targetTeacher = document.getElementById('swapTargetTeacher')?.value || '調課人';

  const firstDay = new Date(y, m - 1, 1).getDay(); // 0 is Sunday
  const daysInMonth = new Date(y, m, 0).getDate();

  let html = '';

  for (let i = 0; i < firstDay; i++) {
    html += `<div class="h-7 flex items-center justify-center text-slate-700 text-xs">—</div>`;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const roc = `${y - 1911}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`;
    const isOrig = (roc === origRoc);
    const isTarget = (roc === targetRoc);
    const dayOfWeek = (firstDay + d - 1) % 7;
    const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);

    let cellClass = "h-7 rounded-md flex flex-col items-center justify-center text-xs font-mono font-bold transition relative";
    let badgeText = '';

    if (isOrig && isTarget) {
      cellClass += " bg-gradient-to-r from-indigo-600 to-emerald-600 text-white shadow-xs ring-2 ring-indigo-300";
      badgeText = '<span class="text-[7px] leading-none text-white scale-75">原+調</span>';
    } else if (isOrig) {
      cellClass += " bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-300";
      badgeText = '<span class="text-[7px] leading-none text-indigo-100 scale-75">申請</span>';
    } else if (isTarget) {
      cellClass += " bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-300";
      badgeText = '<span class="text-[7px] leading-none text-emerald-100 scale-75">調移</span>';
    } else if (isWeekend) {
      cellClass += " text-slate-500 hover:bg-slate-800";
    } else {
      cellClass += " text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer";
    }

    html += `
      <div onclick="onCalendarDateClick(${y}, ${m}, ${d}, ${dayOfWeek})" class="${cellClass}" title="${isOrig ? '申請原課：' + origTeacher : (isTarget ? '調移目標：' + targetTeacher : '')}">
        <span>${d}</span>
        ${badgeText}
      </div>
    `;
  }

  gridEl.innerHTML = html;
}

function onCalendarDateClick(y, m, d, dayOfWeek) {
  if (dayOfWeek < 1 || dayOfWeek > 5) return;
  const targetRoc = `${y - 1911}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`;
  
  for (let w = 1; w <= 21; w++) {
    const dates = typeof getWeekDates === 'function' ? getWeekDates(w) : [];
    const matched = dates.find(item => item.fullRoc === targetRoc);
    if (matched) {
      const targetWeekSel = document.getElementById('swapTargetWeek');
      const targetDaySel = document.getElementById('swapTargetDay');
      if (targetWeekSel) {
        targetWeekSel.value = w;
        updateTargetDayOptions();
      }
      if (targetDaySel) {
        targetDaySel.value = matched.day;
        updateTargetCourseOptions();
      }
      renderSwapCalendar();
      findAndRenderSwapRecommendations();
      break;
    }
  }
}

// ==========================================
// 2. 動態排課疊加引擎：計算指定教師當日實時課表 (含既有調課與代課)
// ==========================================
function getTeacherDynamicSlotsOnDate(tName, rocDateStr, dayOfWeek) {
  const matrix = window.BASELINE_SCHEDULE_MATRIX || [];
  const allSwaps = window.appData?.swaps || [];
  const allTasks = window.appData?.tasks || [];

  const slots = {};
  for (let p = 1; p <= 8; p++) slots[p] = null;
  matrix.filter(c => c.teacher === tName && c.day === dayOfWeek).forEach(c => {
    slots[c.period] = `${c.classId} ${c.subject}`;
  });

  allSwaps.forEach(s => {
    if (s.status === '已作廢') return;

    if (s.origTeacher === tName && String(s.origDate).trim() === String(rocDateStr).trim()) {
      slots[Number(s.origPeriod)] = null;
    }

    if (s.targetTeacher === tName && String(s.origDate).trim() === String(rocDateStr).trim()) {
      slots[Number(s.origPeriod)] = `${cleanCourseName(s.origClassSubject)}`;
    }

    if (s.targetTeacher === tName && String(s.targetDate).trim() === String(rocDateStr).trim()) {
      slots[Number(s.targetPeriod)] = null;
    }

    if (s.origTeacher === tName && String(s.targetDate).trim() === String(rocDateStr).trim()) {
      slots[Number(s.targetPeriod)] = `${cleanCourseName(s.targetClassSubject)}`;
    }
  });

  allTasks.forEach(t => {
    if (String(t.date).trim() !== String(rocDateStr).trim()) return;
    const p = Number(t.period) || 1;
    if (t.subTeacher === tName) {
      slots[p] = `${t.classId} ${t.subject || '代課'}`;
    } else if (t.origTeacher === tName) {
      slots[p] = null;
    }
  });

  return slots;
}

// 計算指定教師當日「已請假被派代」的節次集合 (避免把請假中教師當空堂推薦！)
function getTeacherLeavePeriodsOnDate(tName, rocDateStr) {
  const allTasks = window.appData?.tasks || [];
  const leaveSet = new Set();
  allTasks.forEach(t => {
    if (String(t.date || '').trim() !== String(rocDateStr || '').trim()) return;
    if (t.origTeacher === tName) {
      const p = Number(t.period) || 0;
      if (p >= 1 && p <= 8) leaveSet.add(p);
    }
  });
  return leaveSet;
}

function cleanCourseName(str) {
  if (!str) return '';
  return String(str)
    .replace(/\(代.*?\)/g, '')
    .replace(/\(調入\)/g, '')
    .replace(/\(同班可調\)/g, '')
    .replace(/\(⚠️.*?\)/g, '')
    .replace(/空堂對調/g, '')
    .trim();
}

function updateOrigCourseOptions() {
  const teacherSel = document.getElementById('swapOrigTeacher');
  const daySel = document.getElementById('swapOrigDay');
  const courseSel = document.getElementById('swapOrigCourseSelect');
  const targetTeacherSel = document.getElementById('swapTargetTeacher');
  if (!teacherSel || !daySel || !courseSel) return;

  const teacher = teacherSel.value;
  const day = parseInt(daySel.value, 10) || 1;
  const opt = daySel.selectedOptions[0];
  const rocDateStr = opt ? opt.dataset.roc : '';

  // 1. 動態過濾調課教師選單：自動剔除本人
  if (targetTeacherSel) {
    const currentTarget = targetTeacherSel.value;
    const roster = window.TEACHER_ROSTER || {};
    targetTeacherSel.innerHTML = '';
    Object.keys(roster).forEach(name => {
      if (name === teacher) return; // 剔除本人！
      const o = document.createElement('option');
      o.value = name;
      o.textContent = `${name} (${roster[name]?.title || '教師'})`;
      targetTeacherSel.appendChild(o);
    });
    if (currentTarget && currentTarget !== teacher) {
      targetTeacherSel.value = currentTarget;
    }
  }

  // 2. 取得申請教師當日動態排課
  const dynamicSlots = getTeacherDynamicSlotsOnDate(teacher, rocDateStr, day);

  courseSel.innerHTML = '';
  let count = 0;
  for (let p = 1; p <= 8; p++) {
    const courseDesc = dynamicSlots[p];
    if (courseDesc) {
      count++;
      const is8 = (p === 8);
      const parts = cleanCourseName(courseDesc).split(' ');
      const classId = parts[0] || '班級';
      const subject = parts.slice(1).join(' ') || '科目';
      const text = `第 ${p} 節：${classId} 班 ${subject} ${is8 ? '[第八節]' : ''}`;
      const val = `${p}|${classId}|${subject}`;
      courseSel.add(new Option(text, val));
    }
  }

  if (count === 0) {
    courseSel.add(new Option('(該日目前無排定課堂，請換日期)', ''));
  }

  updateTargetCourseOptions();
  findAndRenderSwapRecommendations();
}

function updateTargetCourseOptions() {
  const teacherSel = document.getElementById('swapTargetTeacher');
  const daySel = document.getElementById('swapTargetDay');
  const courseSel = document.getElementById('swapTargetCourseSelect');
  const origCourseSel = document.getElementById('swapOrigCourseSelect');
  if (!teacherSel || !daySel || !courseSel) return;

  const teacher = teacherSel.value;
  const day = parseInt(daySel.value, 10) || 1;
  const opt = daySel.selectedOptions[0];
  const rocDateStr = opt ? opt.dataset.roc : '';

  const origVal = origCourseSel?.value || '';
  const origClassId = origVal ? origVal.split('|')[1] : '';

  const dynamicSlots = getTeacherDynamicSlotsOnDate(teacher, rocDateStr, day);

  courseSel.innerHTML = '';
  for (let p = 1; p <= 8; p++) {
    const courseDesc = dynamicSlots[p];
    if (courseDesc) {
      const cleanDesc = cleanCourseName(courseDesc);
      const is8 = (p === 8);
      const parts = cleanDesc.split(' ');
      const cId = parts[0] || '';
      const isSameClass = (origClassId && cId === origClassId);
      const tag = isSameClass ? ' (同班可調)' : ' (⚠️跨班-限教學組長)';
      const text = `第 ${p} 節：${cleanDesc}${tag} ${is8 ? '[第八節]' : ''}`;
      const val = `${p}|${cleanDesc}`;
      courseSel.add(new Option(text, val));
    } else {
      const is8 = (p === 8);
      const text = `第 ${p} 節：【空堂】${is8 ? '(第八節無課)' : '(無排課)'}`;
      const val = `${p}|空堂對調`;
      courseSel.add(new Option(text, val));
    }
  }
}

// 方案 A 橫向 8 節全景條平行推薦
function findAndRenderSwapRecommendations() {
  const origTeacherSel = document.getElementById('swapOrigTeacher');
  const origDaySel = document.getElementById('swapOrigDay');
  const origCourseSel = document.getElementById('swapOrigCourseSelect');
  if (!origTeacherSel || !origDaySel || !origCourseSel) return;

  const origCourseVal = origCourseSel.value;
  if (!origCourseVal) {
    for (let d = 1; d <= 5; d++) {
      const listEl = document.getElementById(`swapRecColList_${d}`);
      if (listEl) listEl.innerHTML = '<span class="text-xs text-slate-400">請選課堂...</span>';
      const countEl = document.getElementById(`recColCount_${d}`);
      if (countEl) countEl.textContent = '0 門';
    }
    return;
  }

  const [origPeriodStr, origClassId, origSubject] = origCourseVal.split('|');
  const origPeriod = parseInt(origPeriodStr, 10);
  const origTeacher = origTeacherSel.value;
  const origDay = parseInt(origDaySel.value, 10) || 1;
  const origRocDateStr = origDaySel.selectedOptions[0]?.dataset.roc || '';

  const matrix = window.BASELINE_SCHEDULE_MATRIX || [];
  const roster = window.TEACHER_ROSTER || {};

  const targetWeekSel = document.getElementById('swapTargetWeek');
  const targetW = parseInt(targetWeekSel?.value, 10) || parseInt(document.getElementById('swapOrigWeek')?.value, 10) || 1;
  const targetWeekDates = typeof getWeekDates === 'function' ? getWeekDates(targetW) : [];

  const origTeacherSubject = roster[origTeacher]?.subject || '';
  const dayNames = ['週一', '週二', '週三', '週四', '週五'];

  function calcMaxConsecutive(slots, extraPeriod) {
    let maxC = 0, currC = 0;
    for (let p = 1; p <= 8; p++) {
      if (slots[p] !== null || p === extraPeriod) {
        currC++;
        if (currC > maxC) maxC = currC;
      } else {
        currC = 0;
      }
    }
    return maxC;
  }

  let totalRecCount = 0;

  for (let dayIdx = 1; dayIdx <= 5; dayIdx++) {
    const listEl = document.getElementById(`swapRecColList_${dayIdx}`);
    const countEl = document.getElementById(`recColCount_${dayIdx}`);
    const headerEl = document.getElementById(`recColHeader_${dayIdx}`);
    if (!listEl) continue;

    const targetDateInfo = targetWeekDates[dayIdx - 1] || {};
    const targetRocDate = targetDateInfo.fullRoc || '';
    if (headerEl && targetDateInfo.month) {
      headerEl.textContent = `${dayNames[dayIdx - 1]} (${targetDateInfo.month}/${targetDateInfo.date})`;
    }

    const dayRecs = [];

    matrix.forEach(c => {
      const candTeacher = c.teacher;
      const candDay = c.day;
      const candPeriod = c.period;
      const candClassId = c.classId;
      const candSubject = c.subject;

      if (candDay !== dayIdx) return;
      if (candTeacher === origTeacher) return;
      if (candClassId !== origClassId) return;

      const candSlotsOnOrigDate = getTeacherDynamicSlotsOnDate(candTeacher, origRocDateStr, origDay);
      const candLeaveOnOrigDate = getTeacherLeavePeriodsOnDate(candTeacher, origRocDateStr);
      if (candSlotsOnOrigDate[origPeriod] !== null || candLeaveOnOrigDate.has(origPeriod)) return;

      const origSlotsOnTargetDate = getTeacherDynamicSlotsOnDate(origTeacher, targetRocDate, dayIdx);
      const origLeaveOnTargetDate = getTeacherLeavePeriodsOnDate(origTeacher, targetRocDate);
      if (origSlotsOnTargetDate[candPeriod] !== null || origLeaveOnTargetDate.has(candPeriod)) return;

      const candLeaveOnTargetDate = getTeacherLeavePeriodsOnDate(candTeacher, targetRocDate);
      if (candLeaveOnTargetDate.has(candPeriod)) return;

      if ((origPeriod === 8) !== (candPeriod === 8)) return;

      const candSlotsOnTargetDate = getTeacherDynamicSlotsOnDate(candTeacher, targetRocDate, dayIdx);
      const candMaxConsec = calcMaxConsecutive(candSlotsOnTargetDate, candPeriod);

      let score = 100;
      const badges = [];

      const candSubj = roster[candTeacher]?.subject || '';
      if (candSubj && origTeacherSubject && (candSubj.includes(origTeacherSubject) || origTeacherSubject.includes(candSubj))) {
        score += 50;
        badges.push({ text: '同領域', bg: 'bg-emerald-100 text-emerald-800' });
      }

      const candTitle = roster[candTeacher]?.title || '專任教師';
      if (candTitle.includes('專任')) {
        score += 20;
        badges.push({ text: '專任', bg: 'bg-indigo-100 text-indigo-800' });
      } else if (candTitle.includes('導師')) {
        score += 10;
        badges.push({ text: '導師', bg: 'bg-blue-100 text-blue-800' });
      }

      if (candMaxConsec >= 4) {
        score -= 60;
        badges.push({ text: '連4堂⚠️', bg: 'bg-rose-100 text-rose-800 font-bold' });
      } else if (candMaxConsec === 3) {
        score -= 30;
        badges.push({ text: '連3堂⚠️', bg: 'bg-amber-100 text-amber-800 font-bold' });
      } else {
        badges.push({ text: '無連堂', bg: 'bg-teal-50 text-teal-800' });
      }

      dayRecs.push({
        teacher: candTeacher,
        title: candTitle,
        day: candDay,
        period: candPeriod,
        classId: candClassId,
        subject: candSubject,
        score: score,
        badges: badges,
        candSlotsTargetDate: candSlotsOnTargetDate,
        candMaxConsec: candMaxConsec,
        targetSlot: candPeriod
      });
    });

    dayRecs.sort((a, b) => b.score - a.score);
    totalRecCount += dayRecs.length;

    if (countEl) countEl.textContent = `${dayRecs.length} 門`;

    if (dayRecs.length === 0) {
      listEl.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs">無合適推薦</div>';
      continue;
    }

    let cardsHtml = '';
    dayRecs.forEach(r => {
      let miniBarHtml = '<div class="flex items-center gap-0.5 w-full justify-between pt-1 select-none">';

      // 上午 1 ~ 4 節
      miniBarHtml += '<div class="flex items-center gap-0.5">';
      for (let p = 1; p <= 4; p++) {
        const isTarget = (p === r.targetSlot);
        const slotVal = r.candSlotsTargetDate[p];
        if (isTarget) {
          miniBarHtml += `<div class="w-5 h-5 rounded bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center ring-1 ring-emerald-300" title="第${p}節：★調入點">★調</div>`;
        } else if (slotVal) {
          const cName = slotVal.split(' ')[0] || '課';
          miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-700 text-slate-200 font-bold text-[8px] flex items-center justify-center truncate" title="第${p}節已有課：${slotVal}">${cName}</div>`;
        } else {
          miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-100 text-slate-400 text-[9px] flex items-center justify-center font-mono" title="第${p}節：空堂">空</div>`;
        }
      }
      miniBarHtml += '</div>';

      miniBarHtml += '<span class="text-slate-300 text-[10px]">|</span>';

      // 下午 5 ~ 7 節
      miniBarHtml += '<div class="flex items-center gap-0.5">';
      for (let p = 5; p <= 7; p++) {
        const isTarget = (p === r.targetSlot);
        const slotVal = r.candSlotsTargetDate[p];
        if (isTarget) {
          miniBarHtml += `<div class="w-5 h-5 rounded bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center ring-1 ring-emerald-300" title="第${p}節：★調入點">★調</div>`;
        } else if (slotVal) {
          const cName = slotVal.split(' ')[0] || '課';
          miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-700 text-slate-200 font-bold text-[8px] flex items-center justify-center truncate" title="第${p}節已有課：${slotVal}">${cName}</div>`;
        } else {
          miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-100 text-slate-400 text-[9px] flex items-center justify-center font-mono" title="第${p}節：空堂">空</div>`;
        }
      }
      miniBarHtml += '</div>';

      miniBarHtml += '<span class="text-slate-300 text-[10px]">|</span>';

      // 第 8 節
      const isTarget8 = (r.targetSlot === 8);
      const slotVal8 = r.candSlotsTargetDate[8];
      if (isTarget8) {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center ring-1 ring-emerald-300" title="第8節：★調入點">★8</div>`;
      } else if (slotVal8) {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-purple-900 text-purple-100 font-bold text-[8px] flex items-center justify-center" title="第8節課輔">輔</div>`;
      } else {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-100 text-slate-400 text-[9px] flex items-center justify-center font-mono" title="第8節：空堂">空</div>`;
      }

      miniBarHtml += '</div>';

      const cardData = JSON.stringify(r).replace(/"/g, '&quot;');
      const badgesHtml = r.badges.map(b => `<span class="text-[9px] px-1 py-0.2 rounded ${b.bg}">${b.text}</span>`).join(' ');

      cardsHtml += `
        <div class="p-2 rounded-lg border ${r.candMaxConsec >= 4 ? 'border-rose-200 bg-rose-50/20' : (r.candMaxConsec === 3 ? 'border-amber-200 bg-amber-50/20' : 'border-slate-200 bg-slate-50/60')} hover:border-indigo-400 transition shadow-2xs space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-black text-slate-900">${r.teacher}</span>
            <span class="text-[10px] text-slate-500 font-medium">(${r.title})</span>
          </div>

          <div class="flex items-center justify-between text-xs font-bold text-indigo-700 bg-white px-1.5 py-0.5 rounded border border-indigo-100">
            <span>第 ${r.period} 節</span>
            <span class="truncate ml-1">${r.classId} ${r.subject}</span>
          </div>

          ${miniBarHtml}

          <div class="flex items-center justify-between pt-0.5">
            <div class="flex items-center gap-1 flex-wrap">
              ${badgesHtml}
            </div>
            <button type="button" onclick="applySwapRecommendation('${cardData}')" class="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold shadow-2xs transition cursor-pointer">
              套用 ➔
            </button>
          </div>
        </div>
      `;
    });

    listEl.innerHTML = cardsHtml;
  }

  const globalHint = document.getElementById('swapRecommendGlobalHint');
  if (globalHint) {
    globalHint.textContent = `(全週共找到 ${totalRecCount} 門合適課堂)`;
  }
}

function applySwapRecommendation(jsonStr) {
  try {
    const r = JSON.parse(jsonStr.replace(/&quot;/g, '"'));
    const targetTeacherSel = document.getElementById('swapTargetTeacher');
    const targetDaySel = document.getElementById('swapTargetDay');
    const targetWeekSel = document.getElementById('swapTargetWeek');
    const origWeekSel = document.getElementById('swapOrigWeek');

    if (!targetTeacherSel || !targetDaySel) return;

    if (r.candMaxConsec >= 4) {
      const confirmContinuous = window.confirm(`⚠️ 【高負載連堂提醒】\n${r.teacher} 老師在此調動後，當日將「連續上課 ${r.candMaxConsec} 節」！\n\n請問確認仍要套用此推薦人選嗎？`);
      if (!confirmContinuous) return;
    }

    if (targetWeekSel && origWeekSel) {
      targetWeekSel.value = origWeekSel.value;
      updateTargetDayOptions();
    }

    targetTeacherSel.value = r.teacher;
    targetDaySel.value = r.day;
    updateTargetCourseOptions();

    const targetCourseSel = document.getElementById('swapTargetCourseSelect');
    if (targetCourseSel) {
      const matchVal = `${r.period}|${r.classId} ${r.subject}`;
      targetCourseSel.value = matchVal;

      targetCourseSel.classList.add('ring-2', 'ring-emerald-500');
      setTimeout(() => targetCourseSel.classList.remove('ring-2', 'ring-emerald-500'), 1200);
    }

    renderSwapCalendar();

  } catch (e) {
    console.error('套用推薦失敗：', e);
  }
}

function setQuickReason(text) {
  const reasonInput = document.getElementById('swapReason');
  if (reasonInput) {
    reasonInput.value = text;
    reasonInput.focus();
  }
}

function renderSwapsTable() {
  const tbody = document.getElementById('swapsTbody');
  const emptyHint = document.getElementById('swapsEmptyHint');
  if (!tbody) return;

  initSwapFormControls();

  const swaps = window.appData?.swaps || [];
  const currentUser = window.currentUser || { role: 'guest' };
  const isAdmin = currentUser.role === 'admin';
  const teacherName = currentUser.teacherName;

  if (swaps.length === 0) {
    tbody.innerHTML = '';
    if (emptyHint) emptyHint.classList.remove('hidden');
    return;
  }

  if (emptyHint) emptyHint.classList.add('hidden');

  let html = '';
  swaps.forEach((s, idx) => {
    const isCancelled = s.status === '已作廢';
    const canCancel = !isCancelled && (isAdmin || (currentUser.role === 'teacher' && s.origTeacher === teacherName));
    const pureOrigCourse = cleanCourseName(s.origClassSubject);
    const pureTargetCourse = cleanCourseName(s.targetClassSubject);

    html += `
      <tr class="${isCancelled ? 'bg-slate-100/60 opacity-60 text-slate-400' : 'hover:bg-slate-50'} border-b border-slate-100 transition text-xs">
        <td class="py-2.5 px-3 font-bold ${isCancelled ? 'line-through text-slate-400' : 'text-slate-800'}">
          ${s.origTeacher}
        </td>
        <td class="py-2.5 px-3 font-mono font-semibold">
          ${s.origDate} 第${s.origPeriod}節
        </td>
        <td class="py-2.5 px-3">
          <span class="px-2 py-0.5 rounded ${isCancelled ? 'bg-slate-200 text-slate-500' : 'bg-indigo-50 text-indigo-700 font-bold border border-indigo-200'}">
            ${pureOrigCourse}
          </span>
        </td>
        <td class="py-2.5 px-3 text-center text-slate-400 font-black">
          ${isCancelled ? '✖' : '⇄'}
        </td>
        <td class="py-2.5 px-3 font-bold ${isCancelled ? 'line-through text-slate-400' : 'text-slate-800'}">
          ${s.targetTeacher}
        </td>
        <td class="py-2.5 px-3 font-mono font-semibold">
          ${s.targetDate} 第${s.targetPeriod}節
        </td>
        <td class="py-2.5 px-3">
          <span class="px-2 py-0.5 rounded ${isCancelled ? 'bg-slate-200 text-slate-500' : 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-200'}">
            ${pureTargetCourse}
          </span>
        </td>
        <td class="py-2.5 px-3 text-slate-500 max-w-[150px] truncate" title="${s.reason || ''}">
          ${s.reason || '無事由'}
        </td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap">
          ${isCancelled ? `
            <span class="text-[11px] font-bold text-rose-500 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">已作廢</span>
          ` : `
            <div class="inline-flex items-center gap-1">
              <button onclick="openGoogleCalendarForSwap('${s.id || idx}')" class="px-2 py-1 text-[11px] font-bold rounded ${String(s.calendarStatus || '').startsWith('已同步') ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-300'} transition cursor-pointer" title="${String(s.calendarStatus || '').startsWith('已同步') ? '已同步學校日曆（點擊亦可另存個人日曆）' : '加入個人 Google 日曆'}">
                ${String(s.calendarStatus || '').startsWith('已同步') ? '📅✓' : '📅'}
              </button>
              ${canCancel ? `
                <button onclick="handleCancelSwap('${s.id || idx}')" class="px-2.5 py-1 text-[11px] font-bold rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 transition shadow-2xs cursor-pointer">
                  撤銷
                </button>
              ` : `
                <span class="text-slate-400 text-[11px]">無權限</span>
              `}
            </div>
          `}
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

async function handleAddSwapSubmit(e) {
  e.preventDefault();

  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role === 'guest') {
    alert('⚠️ 請先以教師或課務組長身分登入後再進行調課！');
    if (typeof openLoginModal === 'function') openLoginModal();
    return;
  }

  const origTeacher = document.getElementById('swapOrigTeacher')?.value.trim();
  const origDayOpt = document.getElementById('swapOrigDay')?.selectedOptions[0];
  const origDate = origDayOpt?.dataset.roc || '';
  const origCourseVal = document.getElementById('swapOrigCourseSelect')?.value;

  const targetTeacher = document.getElementById('swapTargetTeacher')?.value.trim();
  const targetDayOpt = document.getElementById('swapTargetDay')?.selectedOptions[0];
  const targetDate = targetDayOpt?.dataset.roc || '';
  const targetCourseVal = document.getElementById('swapTargetCourseSelect')?.value;
  const reason = document.getElementById('swapReason')?.value.trim();

  if (!origCourseVal) {
    alert('⚠️ 申請教師在該日無排定課堂，無法調課！請更換授課日期。');
    return;
  }

  if (origTeacher === targetTeacher) {
    alert('❌ 【調課邏輯錯誤】：禁止申請教師與調課教師為同一人！\n若為個人請假或私誼調課，必須由另一位教師協助代課或對調。');
    return;
  }

  const [origPeriodStr, origClassId, origSubject] = origCourseVal.split('|');
  const [targetPeriodStr, rawTargetCourse] = targetCourseVal.split('|');
  const origPeriod = parseInt(origPeriodStr, 10);
  const targetPeriod = parseInt(targetPeriodStr, 10);

  const cleanOrigCourse = cleanCourseName(`${origClassId} ${origSubject}`);
  const cleanTargetCourse = cleanCourseName(rawTargetCourse);

  const allSwaps = window.appData?.swaps || [];
  const isOrigAlreadySwapped = allSwaps.some(s => 
    s.status === '生效中' && 
    s.origTeacher === origTeacher && 
    String(s.origDate).trim() === String(origDate).trim() && 
    Number(s.origPeriod) === origPeriod
  );
  if (isOrigAlreadySwapped) {
    alert(`❌ 【時段已被佔用】：【${origTeacher} 老師】在 ${origDate} 第${origPeriod}節 已經有一筆生效中的調課申請，不可重複調出！`);
    return;
  }

  const isTargetAlreadyOccupied = allSwaps.some(s => 
    s.status === '生效中' && 
    s.targetTeacher === targetTeacher && 
    String(s.targetDate).trim() === String(targetDate).trim() && 
    Number(s.targetPeriod) === targetPeriod
  );
  if (isTargetAlreadyOccupied) {
    alert(`❌ 【調課教師時段衝突】：【${targetTeacher} 老師】在 ${targetDate} 第${targetPeriod}節 已經排有調課行程，不可重複調用！`);
    return;
  }

  const origClass = extractClassId(cleanOrigCourse);
  const targetClass = extractClassId(cleanTargetCourse);
  const isSameClass = (origClass && targetClass && origClass === targetClass);

  if (!isSameClass) {
    if (currentUser.role !== 'admin') {
      alert(`🚫 【調課限制：只能在同一班級內調課】\n\n依學校課綱授課平衡規定，同仁自辦調課僅限於「同一班級」內互調（例如：${origClass} 社會 換 ${origClass} 數學）。\n\n您選擇了跨班調動（${origClass} 換 ${targetClass || '空堂'}）。\n若有跨班交換或特殊調動需求，請洽【教學組長】協助處理！`);
      return;
    } else {
      const confirmCross = window.confirm(`⚠️ 【教學組長權限提示】\n此筆調課為「跨班調動」（${origClass} 換 ${targetClass || '空堂'}）。\n\n請問確認要以教學組長權限核准此項特殊調動嗎？`);
      if (!confirmCross) return;
    }
  }

  const isOrigEighth = (origPeriod === 8);
  const isTargetEighth = (targetPeriod === 8);
  if (isOrigEighth !== isTargetEighth) {
    const rates = typeof getFeishaRates === 'function' ? getFeishaRates() : { regularHourlyRate: 455, eighthHourlyRate: 500 };
    alert(`🚫 【會計鐘點管制】\n日間正規課 (第1~7節，公款鐘點 $${rates.regularHourlyRate}) 嚴格禁止與第 8 節課後輔導 (代收代付 $${rates.eighthHourlyRate}) 跨界互調！\n\n日間課請與日間課對調，第八節僅能與第八節互調。`);
    return;
  }

  const baselineMatrix = window.BASELINE_SCHEDULE_MATRIX || [];
  const targetDay = parseInt(document.getElementById('swapTargetDay')?.value, 10) || 1;
  const specialEdConflicts = baselineMatrix.filter(b => 
    b.isSpecialEd && b.day === targetDay && b.period === targetPeriod
  );

  if (specialEdConflicts.length > 0) {
    const spInfo = specialEdConflicts.map(s => `${s.classId} (${s.teacher}老師 ${s.subject})`).join('、');
    const proceed = window.confirm(`⚠️ 【特教抽離時段重疊警示】\n目標時段 (週${targetDay} 第${targetPeriod}節) 與特教資源班抽離課堂重疊：\n${spInfo}\n\n調課可能影響資源班學生抽離行程，是否確認仍要送出調課？`);
    if (!proceed) return;
  }

  const isAdmin = currentUser.role === 'admin';
  if (!isAdmin) {
    if (currentUser.teacherName !== origTeacher) {
      alert(`❌ 權限不符：您目前登入身分為【${currentUser.teacherName}】，無法代表【${origTeacher} 老師】發起調課！`);
      return;
    }

    const inputPin = window.prompt(`🔑 請輸入【${origTeacher} 老師】的調課密碼以確認送出：`);
    if (inputPin === null) return;

    const roster = window.TEACHER_ROSTER || {};
    const correctPin = String(roster[origTeacher]?.password || '1234').trim();
    if (String(inputPin).trim() !== correctPin) {
      alert('❌ 調課密碼不正確！調課申請未送出。');
      return;
    }
  }

  const newSwap = {
    id: 'SW_' + Date.now().toString(36).toUpperCase(),
    origTeacher,
    origDate,
    origPeriod,
    origClassSubject: cleanOrigCourse,
    targetTeacher,
    targetDate,
    targetPeriod,
    targetClassSubject: cleanTargetCourse,
    reason,
    status: '生效中',
    timestamp: new Date().toLocaleString('zh-TW', { hour12: false })
  };

  if (!window.appData) window.appData = { swaps: [] };
  if (!Array.isArray(window.appData.swaps)) window.appData.swaps = [];
  window.appData.swaps.unshift(newSwap);

  try {
    localStorage.setItem('feisha_swaps_115_1', JSON.stringify(window.appData.swaps));
  } catch (err) {}

  renderSwapsTable();
  updateOrigCourseOptions();
  renderSwapCalendar();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();

  const cloudRes = await syncSwapToCloud(newSwap);
  const cloudHint = (cloudRes && cloudRes.success)
    ? '☁️ 已同步寫入雲端試算表。'
    : `⚠️ 雲端同步未完成（${cloudRes?.error || '離線模式'}），資料已暫存本機，請檢查網路連線！`;

  document.getElementById('swapReason').value = '';
  alert(`✅ 互調課申請已成功登記！\n【${origTeacher} 老師】與【${targetTeacher} 老師】的課表與空堂狀態已即時連動更新。\n${cloudHint}`);
}

async function handleCancelSwap(swapIdOrIndex) {
  const currentUser = window.currentUser || { role: 'guest' };
  const isAdmin = currentUser.role === 'admin';
  const swaps = window.appData?.swaps || [];

  const targetSwap = swaps.find(s => s.id === swapIdOrIndex) || swaps[swapIdOrIndex];
  if (!targetSwap) {
    alert('找不到該筆調課紀錄！');
    return;
  }

  if (!isAdmin && targetSwap.origTeacher !== currentUser.teacherName) {
    alert('❌ 您只能撤銷由您本人發起的調課申請！');
    return;
  }

  if (!isAdmin) {
    const inputPin = window.prompt(`🔑 請輸入【${currentUser.teacherName} 老師】的密碼以確認撤銷調課：`);
    if (inputPin === null) return;
    const roster = window.TEACHER_ROSTER || {};
    const correctPin = String(roster[currentUser.teacherName]?.password || '1234').trim();
    if (String(inputPin).trim() !== correctPin) {
      alert('❌ 密碼不正確！撤銷失敗。');
      return;
    }
  } else {
    if (!window.confirm(`確定要以課務組長權限撤銷【${targetSwap.origTeacher}】與【${targetSwap.targetTeacher}】的這筆調課嗎？`)) {
      return;
    }
  }

  targetSwap.status = '已作廢';

  try {
    localStorage.setItem('feisha_swaps_115_1', JSON.stringify(swaps));
  } catch (err) {}

  renderSwapsTable();
  updateOrigCourseOptions();
  renderSwapCalendar();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();

  let cloudHint = '';
  if (typeof cancelSwapInCloud === 'function') {
    const cloudRes = await cancelSwapInCloud(targetSwap.id, currentUser.role, currentUser.teacherName || '課務組長');
    cloudHint = (cloudRes && cloudRes.success)
      ? '\n☁️ 雲端試算表已同步作廢。'
      : `\n⚠️ 雲端同步未完成（${cloudRes?.error || '離線模式'}），本機已先還原。`;
  }

  alert(`✅ 該筆調課已作廢，雙方課表與空堂狀態已即刻還原！${cloudHint}`);
}

// ==========================================
// 3. 方案二：同仁自辦委託代課核心引擎 (Substitute Workflow)
// ==========================================

function initSubFormControls() {
  const origTeacherSel = document.getElementById('subOrigTeacher');
  const weekSel = document.getElementById('subOrigWeek');
  if (!origTeacherSel || !weekSel) return;

  const roster = window.TEACHER_ROSTER || {};
  const currentTeacher = window.currentUser?.teacherName;
  origTeacherSel.innerHTML = '';
  Object.keys(roster).forEach(name => {
    const isSel = (name === currentTeacher || (!currentTeacher && name === '阮建安'));
    origTeacherSel.add(new Option(`${name} (${roster[name]?.title || '教師'})`, name, false, isSel));
  });

  const curW = window.currentWeek || 1;
  weekSel.innerHTML = '';
  for (let w = 1; w <= 21; w++) {
    const dates = typeof getWeekDates === 'function' ? getWeekDates(w) : [];
    const label = dates.length ? `第 ${w} 週 (${dates[0].month}/${dates[0].date} ~ ${dates[4].month}/${dates[4].date})` : `第 ${w} 週`;
    weekSel.add(new Option(label, w, false, w === curW));
  }

  const subFeeSel = document.getElementById('subFeeType');
  const isAdmin = window.currentUser?.role === 'admin';
  if (subFeeSel && typeof populateLeaveTypeSelect === 'function') {
    populateLeaveTypeSelect(subFeeSel, { includeAll: false, includeAdminOnly: isAdmin, showPriceHint: true });
  }
  const roleHint = document.getElementById('subFeeRoleHint');
  if (roleHint) {
    roleHint.textContent = isAdmin ? '(組長權限：已解鎖特殊專案)' : '(特殊專案限組長排代)';
  }

  syncModule3RoleLocks();
  updateSubOrigDayOptions();
  onSubFeeTypeChange();
}

function onSubFeeTypeChange() {
  const feeType = document.getElementById('subFeeType')?.value || '公假';
  const courseVal = document.getElementById('subOrigCourseSelect')?.value || '';
  const origPeriod = courseVal ? (parseInt(courseVal.split('|')[0], 10) || 1) : 1;
  const rateInput = document.getElementById('subHourlyRate');
  const reasonInput = document.getElementById('subReason');
  const docLabel = document.getElementById('subDocNoLabel');
  const regBtn = document.getElementById('subRateRegularBtn');
  const zeroBtn = document.getElementById('subRateZeroBtn');
  const isAdmin = window.currentUser?.role === 'admin';

  if (rateInput && typeof getDefaultHourlyRate === 'function') {
    rateInput.value = getDefaultHourlyRate(feeType, origPeriod);
  }
  // 非組長於第 8 節鎖定第 8 節基準價，日間僅病假／其它開放切換「日間公費」或「自理 $0」
  if (!isAdmin) {
    const canToggleZero = (origPeriod !== 8) && (feeType === '病假' || feeType === '其它');
    if (regBtn) regBtn.classList.toggle('hidden', !canToggleZero);
    if (zeroBtn) zeroBtn.classList.toggle('hidden', !canToggleZero);
  } else {
    if (regBtn) regBtn.classList.remove('hidden');
    if (zeroBtn) zeroBtn.classList.remove('hidden');
  }
  if (typeof getLeaveTypeConfig === 'function') {
    const cfg = getLeaveTypeConfig(feeType);
    if (reasonInput && cfg.reasonPlaceholder) reasonInput.placeholder = cfg.reasonPlaceholder;
    if (docLabel && cfg.docNoHint) docLabel.textContent = `${cfg.docNoHint}：`;
  }
}

function updateSubOrigDayOptions() {
  const weekSel = document.getElementById('subOrigWeek');
  const daySel = document.getElementById('subOrigDay');
  if (!weekSel || !daySel) return;

  const w = parseInt(weekSel.value, 10) || 1;
  const dates = typeof getWeekDates === 'function' ? getWeekDates(w) : [];
  const dayNames = ['週一', '週二', '週三', '週四', '週五'];

  daySel.innerHTML = '';
  dates.forEach((d, idx) => {
    const opt = new Option(`${dayNames[idx]} (${d.month}/${d.date})`, idx + 1);
    opt.dataset.roc = d.fullRoc;
    opt.dataset.year = d.year || (parseInt(d.fullRoc.slice(0, 3), 10) + 1911);
    opt.dataset.month = d.month;
    opt.dataset.date = d.date;
    daySel.add(opt);
  });

  updateSubOrigCourseOptions();
}

function updateSubOrigCourseOptions() {
  const teacherSel = document.getElementById('subOrigTeacher');
  const daySel = document.getElementById('subOrigDay');
  const courseSel = document.getElementById('subOrigCourseSelect');
  if (!teacherSel || !daySel || !courseSel) return;

  const teacher = teacherSel.value;
  const day = parseInt(daySel.value, 10) || 1;
  const opt = daySel.selectedOptions[0];
  const rocDateStr = opt ? opt.dataset.roc : '';

  const dynamicSlots = getTeacherDynamicSlotsOnDate(teacher, rocDateStr, day);

  courseSel.innerHTML = '';
  let count = 0;
  for (let p = 1; p <= 8; p++) {
    const courseDesc = dynamicSlots[p];
    if (courseDesc) {
      count++;
      const is8 = (p === 8);
      const parts = cleanCourseName(courseDesc).split(' ');
      const classId = parts[0] || '班級';
      const subject = parts.slice(1).join(' ') || '科目';
      const text = `第 ${p} 節：${classId} 班 ${subject} ${is8 ? '[第八節]' : ''}`;
      const val = `${p}|${classId}|${subject}`;
      courseSel.add(new Option(text, val));
    }
  }

  if (count === 0) {
    courseSel.add(new Option('(該日目前無排定課堂，請換日期)', ''));
  }

  updateSubTargetTeacherOptions();
  findAndRenderSubRecommendations();
  onSubFeeTypeChange();
}

function updateSubTargetTeacherOptions() {
  const targetSel = document.getElementById('subTargetTeacher');
  const origTeacherSel = document.getElementById('subOrigTeacher');
  const daySel = document.getElementById('subOrigDay');
  const courseSel = document.getElementById('subOrigCourseSelect');
  if (!targetSel || !origTeacherSel || !daySel || !courseSel) return;

  const origTeacher = origTeacherSel.value;
  const day = parseInt(daySel.value, 10) || 1;
  const opt = daySel.selectedOptions[0];
  const rocDateStr = opt ? opt.dataset.roc : '';
  const courseVal = courseSel.value;
  const origPeriod = courseVal ? parseInt(courseVal.split('|')[0], 10) : 1;

  const roster = window.TEACHER_ROSTER || {};
  targetSel.innerHTML = '';

  let availableCount = 0;
  Object.keys(roster).forEach(name => {
    if (name === origTeacher) return; // 排除自己！

    // 檢核該教師在當天該節次是否為空堂且非請假中
    const dynamicSlots = getTeacherDynamicSlotsOnDate(name, rocDateStr, day);
    const leavePeriods = getTeacherLeavePeriodsOnDate(name, rocDateStr);
    if (dynamicSlots[origPeriod] === null && !leavePeriods.has(origPeriod)) {
      availableCount++;
      const o = document.createElement('option');
      o.value = name;
      const leaveNote = leavePeriods.size > 0 ? ` ⚠️當日另有${leavePeriods.size}節請假` : '';
      o.textContent = `${name} (${roster[name]?.title || '教師'}) - 該節空堂可代${leaveNote}`;
      targetSel.appendChild(o);
    }
  });

  if (availableCount === 0) {
    const o = document.createElement('option');
    o.value = '';
    o.textContent = '(該節次全校同仁皆有排課，請洽教務組長)';
    targetSel.appendChild(o);
  }
}

// 智慧代課候選人推薦看板 (方案 A 8 節彩色進度條)
function findAndRenderSubRecommendations() {
  const origTeacherSel = document.getElementById('subOrigTeacher');
  const daySel = document.getElementById('subOrigDay');
  const courseSel = document.getElementById('subOrigCourseSelect');
  const listEl = document.getElementById('subRecommendCardsList');
  const countHint = document.getElementById('subRecommendCountHint');
  if (!origTeacherSel || !daySel || !courseSel || !listEl) return;

  const courseVal = courseSel.value;
  if (!courseVal) {
    listEl.innerHTML = '<div class="col-span-full p-4 text-center text-slate-400 text-xs">請先選取欲委託代課之課堂...</div>';
    if (countHint) countHint.textContent = '';
    return;
  }

  const [origPeriodStr, origClassId, origSubject] = courseVal.split('|');
  const origPeriod = parseInt(origPeriodStr, 10);
  onSubFeeTypeChange();
  const origTeacher = origTeacherSel.value;
  const day = parseInt(daySel.value, 10) || 1;
  const rocDateStr = daySel.selectedOptions[0]?.dataset.roc || '';

  const matrix = window.BASELINE_SCHEDULE_MATRIX || [];
  const roster = window.TEACHER_ROSTER || {};
  const origTeacherSubject = roster[origTeacher]?.subject || '';

  function calcMaxConsecutive(slots, extraPeriod) {
    let maxC = 0, currC = 0;
    for (let p = 1; p <= 8; p++) {
      if (slots[p] !== null || p === extraPeriod) {
        currC++;
        if (currC > maxC) maxC = currC;
      } else {
        currC = 0;
      }
    }
    return maxC;
  }

  const candidates = [];

  Object.keys(roster).forEach(candTeacher => {
    if (candTeacher === origTeacher) return; // 排除委託人自己

    // 1. 檢核該教師在當天該節是否為絕對空堂且非請假中
    const dynamicSlots = getTeacherDynamicSlotsOnDate(candTeacher, rocDateStr, day);
    const leavePeriods = getTeacherLeavePeriodsOnDate(candTeacher, rocDateStr);
    if (dynamicSlots[origPeriod] !== null || leavePeriods.has(origPeriod)) return; // 已佔用或請假中，跳過！

    // 2. 分析代課後的最高連續上課節數
    const maxConsec = calcMaxConsecutive(dynamicSlots, origPeriod);

    let score = 100;
    const badges = [];
    if (leavePeriods.size > 0) {
      score -= 80;
      badges.push({ text: `當日請假(${leavePeriods.size}節)⚠️`, bg: 'bg-rose-100 text-rose-800 font-bold border border-rose-300' });
    }

    // 權重 1: 同領域學科
    const candSubj = roster[candTeacher]?.subject || '';
    if (candSubj && origTeacherSubject && (candSubj.includes(origTeacherSubject) || origTeacherSubject.includes(candSubj))) {
      score += 50;
      badges.push({ text: '同領域學科★', bg: 'bg-emerald-100 text-emerald-800' });
    }

    // 權重 2: 同班任課教師
    const teachesSameClass = matrix.some(c => c.teacher === candTeacher && c.classId === origClassId);
    if (teachesSameClass) {
      score += 30;
      badges.push({ text: `${origClassId}任課`, bg: 'bg-indigo-100 text-indigo-800' });
    }

    // 權重 3: 職務身分
    const candTitle = roster[candTeacher]?.title || '專任教師';
    if (candTitle.includes('專任')) {
      score += 20;
      badges.push({ text: '專任', bg: 'bg-blue-100 text-blue-800' });
    } else if (candTitle.includes('導師')) {
      score += 10;
      badges.push({ text: '導師', bg: 'bg-purple-100 text-purple-800' });
    } else {
      score += 5;
      badges.push({ text: '行政', bg: 'bg-amber-100 text-amber-800' });
    }

    // 權重 4: 疲勞連堂懲罰
    if (maxConsec >= 4) {
      score -= 60;
      badges.push({ text: '連4堂⚠️', bg: 'bg-rose-100 text-rose-800 font-bold' });
    } else if (maxConsec === 3) {
      score -= 30;
      badges.push({ text: '連3堂⚠️', bg: 'bg-amber-100 text-amber-800 font-bold' });
    } else {
      badges.push({ text: '無連堂', bg: 'bg-teal-50 text-teal-800' });
    }

    candidates.push({
      teacher: candTeacher,
      title: candTitle,
      score: score,
      badges: badges,
      maxConsec: maxConsec,
      dynamicSlots: dynamicSlots,
      leavePeriods: leavePeriods,
      targetSlot: origPeriod
    });
  });

  candidates.sort((a, b) => b.score - a.score);

  if (countHint) {
    countHint.textContent = `(該時段共 ${candidates.length} 位同仁為完全空堂)`;
  }

  if (candidates.length === 0) {
    listEl.innerHTML = '<div class="col-span-full p-4 text-center text-amber-800 bg-amber-50 rounded-xl border border-amber-200 text-xs">⚠️ 該時段全校同仁皆有排課或已有代課行程，暫無可用空堂人選。請洽教務組長專案調度！</div>';
    return;
  }

  let cardsHtml = '';
  candidates.forEach(r => {
    // 方案 A 橫向 8 節全景彩色進度條
    let miniBarHtml = '<div class="flex items-center gap-0.5 w-full justify-between pt-1 select-none">';

    // 上午 1 ~ 4 節
    miniBarHtml += '<div class="flex items-center gap-0.5">';
    for (let p = 1; p <= 4; p++) {
      const isTarget = (p === r.targetSlot);
      const slotVal = r.dynamicSlots[p];
      if (isTarget) {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center ring-1 ring-emerald-300" title="第${p}節：★代課點">★代</div>`;
      } else if (r.leavePeriods && r.leavePeriods.has(p)) {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-amber-300 text-amber-950 font-black text-[9px] flex items-center justify-center" title="第${p}節：當日請假中">假</div>`;
      } else if (slotVal) {
        const cName = slotVal.split(' ')[0] || '課';
        miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-700 text-slate-200 font-bold text-[8px] flex items-center justify-center truncate" title="第${p}節已有課：${slotVal}">${cName}</div>`;
      } else {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-100 text-slate-400 text-[9px] flex items-center justify-center font-mono" title="第${p}節：空堂">空</div>`;
      }
    }
    miniBarHtml += '</div>';

    miniBarHtml += '<span class="text-slate-300 text-[10px]">|</span>';

    // 下午 5 ~ 7 節
    miniBarHtml += '<div class="flex items-center gap-0.5">';
    for (let p = 5; p <= 7; p++) {
      const isTarget = (p === r.targetSlot);
      const slotVal = r.dynamicSlots[p];
      if (isTarget) {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center ring-1 ring-emerald-300" title="第${p}節：★代課點">★代</div>`;
      } else if (r.leavePeriods && r.leavePeriods.has(p)) {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-amber-300 text-amber-950 font-black text-[9px] flex items-center justify-center" title="第${p}節：當日請假中">假</div>`;
      } else if (slotVal) {
        const cName = slotVal.split(' ')[0] || '課';
        miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-700 text-slate-200 font-bold text-[8px] flex items-center justify-center truncate" title="第${p}節已有課：${slotVal}">${cName}</div>`;
      } else {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-100 text-slate-400 text-[9px] flex items-center justify-center font-mono" title="第${p}節：空堂">空</div>`;
      }
    }
    miniBarHtml += '</div>';

    miniBarHtml += '<span class="text-slate-300 text-[10px]">|</span>';

    // 第 8 節
    const isTarget8 = (r.targetSlot === 8);
    const slotVal8 = r.dynamicSlots[8];
    if (isTarget8) {
      miniBarHtml += `<div class="w-5 h-5 rounded bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center ring-1 ring-emerald-300" title="第8節：★代課點">★8</div>`;
    } else if (slotVal8) {
      miniBarHtml += `<div class="w-5 h-5 rounded bg-purple-900 text-purple-100 font-bold text-[8px] flex items-center justify-center" title="第8節課輔">輔</div>`;
    } else {
      miniBarHtml += `<div class="w-5 h-5 rounded bg-slate-100 text-slate-400 text-[9px] flex items-center justify-center font-mono" title="第8節：空堂">空</div>`;
    }

    miniBarHtml += '</div>';

    const badgesHtml = r.badges.map(b => `<span class="text-[9px] px-1.5 py-0.2 rounded ${b.bg}">${b.text}</span>`).join(' ');

    cardsHtml += `
      <div class="bg-white p-3 rounded-xl border ${r.maxConsec >= 4 ? 'border-rose-200 bg-rose-50/20' : (r.maxConsec === 3 ? 'border-amber-200 bg-amber-50/20' : 'border-slate-200')} shadow-2xs hover:border-emerald-400 transition space-y-1.5">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-1.5">
            <span class="text-xs font-black text-slate-900">${r.teacher} 老師</span>
            <span class="text-[10px] text-slate-500">(${r.title})</span>
          </div>
          <span class="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            第 ${r.targetSlot} 節【空堂可代】
          </span>
        </div>

        ${miniBarHtml}

        <div class="flex items-center justify-between pt-1">
          <div class="flex items-center gap-1 flex-wrap">
            ${badgesHtml}
          </div>
          <button type="button" onclick="applySubCandidate('${r.teacher}')" class="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shadow-2xs transition cursor-pointer">
            指定代課 ➔
          </button>
        </div>
      </div>
    `;
  });

  listEl.innerHTML = cardsHtml;
}

function applySubCandidate(teacherName) {
  const targetSel = document.getElementById('subTargetTeacher');
  if (targetSel) {
    targetSel.value = teacherName;
    targetSel.classList.add('ring-2', 'ring-emerald-500');
    setTimeout(() => targetSel.classList.remove('ring-2', 'ring-emerald-500'), 1200);
  }
}

function setQuickSubReason(text) {
  const reasonInput = document.getElementById('subReason');
  if (reasonInput) {
    reasonInput.value = text;
    reasonInput.focus();
  }
}

// 處理送出自辦代課登記
async function handleAddSubSubmit(e) {
  e.preventDefault();

  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role === 'guest') {
    alert('⚠️ 請先以教師或課務組長身分登入後再進行代課登記！');
    if (typeof openLoginModal === 'function') openLoginModal();
    return;
  }

  const origTeacher = document.getElementById('subOrigTeacher')?.value.trim();
  const dayOpt = document.getElementById('subOrigDay')?.selectedOptions[0];
  const rocDate = dayOpt?.dataset.roc || '';
  const dayOfWeek = parseInt(document.getElementById('subOrigDay')?.value, 10) || 1;
  const courseVal = document.getElementById('subOrigCourseSelect')?.value;

  const subTeacher = document.getElementById('subTargetTeacher')?.value.trim();
  const feeType = document.getElementById('subFeeType')?.value || '公假';
  const docNo = document.getElementById('subDocNo')?.value.trim();
  const reason = document.getElementById('subReason')?.value.trim();

  if (feeType === '特殊專案' && currentUser.role !== 'admin') {
    alert('🚫 【權限管制】：「特殊專案」僅限課務組長排代，一般教師請選擇其他假別！');
    return;
  }

  if (!courseVal) {
    alert('⚠️ 委託教師在該日無排定課堂，無法委託代課！請換日期。');
    return;
  }

  if (!subTeacher) {
    alert('⚠️ 請先指定一位受託代課教師！');
    return;
  }

  if (origTeacher === subTeacher) {
    alert('❌ 【排代邏輯錯誤】：委託教師與代課教師不能為同一人！');
    return;
  }

  const [origPeriodStr, origClassId, origSubject] = courseVal.split('|');
  const origPeriod = parseInt(origPeriodStr, 10);

  // 1. 檢核受託人該節是否真的是完全空堂且非請假中 (防幽靈分身排課)
  const dynamicSlots = getTeacherDynamicSlotsOnDate(subTeacher, rocDate, dayOfWeek);
  const subLeavePeriods = getTeacherLeavePeriodsOnDate(subTeacher, rocDate);
  if (subLeavePeriods.has(origPeriod)) {
    alert(`❌ 【請假衝突阻斷】：【${subTeacher} 老師】在 ${rocDate} 第${origPeriod}節 正在請假，無法接手代課！`);
    return;
  }
  if (dynamicSlots[origPeriod] !== null) {
    alert(`❌ 【撞堂阻斷】：【${subTeacher} 老師】在 ${rocDate} 第${origPeriod}節 已經排有課堂或代課任務，無法再接代課！`);
    return;
  }
  if (subLeavePeriods.size > 0) {
    const ok = window.confirm(`⚠️ 【當日請假提醒】\n【${subTeacher} 老師】在 ${rocDate} 當天已有 ${subLeavePeriods.size} 節請假紀錄。\n若該師為半日請假確認可到校代課，請按確定繼續；否則請改派其他同仁。`);
    if (!ok) return;
  }

  // 2. 檢核該課堂是否已被重複委託 (防一課雙委託)
  const allTasks = window.appData?.tasks || [];
  const isAlreadyDelegated = allTasks.some(t => 
    String(t.date).trim() === String(rocDate).trim() && 
    Number(t.period) === origPeriod && 
    t.origTeacher === origTeacher
  );
  if (isAlreadyDelegated) {
    alert(`❌ 【課堂已排代】：【${origTeacher} 老師】在 ${rocDate} 第${origPeriod}節 已經委託排代，不可重複委託！`);
    return;
  }

  // 3. 身分驗證 (非組長需比對委託人本人 PIN)
  const isAdmin = currentUser.role === 'admin';
  if (!isAdmin) {
    if (currentUser.teacherName !== origTeacher) {
      alert(`❌ 權限不符：您目前登入身分為【${currentUser.teacherName}】，無法代表【${origTeacher} 老師】委託代課！`);
      return;
    }

    const inputPin = window.prompt(`🔑 請輸入【${origTeacher} 老師】的密碼以確認送出代課委託：`);
    if (inputPin === null) return;

    const roster = window.TEACHER_ROSTER || {};
    const correctPin = String(roster[origTeacher]?.password || '1234').trim();
    if (String(inputPin).trim() !== correctPin) {
      alert('❌ 密碼不正確！代課委託未送出。');
      return;
    }
  }

  const roster = window.TEACHER_ROSTER || {};
  const rates = typeof getFeishaRates === 'function'
    ? getFeishaRates()
    : { regularHourlyRate: 455, eighthHourlyRate: 500 };
  const rawRateInput = parseInt(document.getElementById('subHourlyRate')?.value, 10);
  let hourlyRate = !isNaN(rawRateInput) && rawRateInput >= 0
    ? rawRateInput
    : (typeof getDefaultHourlyRate === 'function' ? getDefaultHourlyRate(feeType, origPeriod) : rates.regularHourlyRate);

  // 非組長單價防呆：僅允許標準費率（第8節固定第8節單價；日間病假/其它可為公費或自理$0；其餘假別依標準單價）
  if (!isAdmin) {
    if (origPeriod === 8) {
      hourlyRate = rates.eighthHourlyRate;
    } else if (feeType === '病假' || feeType === '其它') {
      if (hourlyRate !== 0 && hourlyRate !== rates.regularHourlyRate) {
        alert(`⚠️ 一般教師僅可選用標準鐘點單價（$${rates.regularHourlyRate} 或自理 $0）；若有特殊價錢請洽課務組長調整！`);
        return;
      }
    } else {
      hourlyRate = getDefaultHourlyRate(feeType, origPeriod);
    }
  }

  // 4. 建立標準 tasks 母表物件 (16 欄架構)
  const newTask = {
    id: 'TASK_' + Date.now().toString(36).toUpperCase(),
    semester: '115-1',
    feeType: feeType,
    subTeacher: subTeacher,
    subTitle: roster[subTeacher]?.title || '專任教師',
    docNo: docNo || '',
    date: rocDate,
    period: origPeriod,
    classId: origClassId,
    subject: origSubject,
    hours: 1,
    hourlyRate: hourlyRate,
    homeroomFee: 0,
    totalAmount: hourlyRate,
    origTeacher: origTeacher,
    reason: reason,
    calendarStatus: '未同步',
    classPeriod: `${origClassId}/${origPeriod}`
  };

  if (!window.appData) window.appData = { tasks: [] };
  if (!Array.isArray(window.appData.tasks)) window.appData.tasks = [];
  window.appData.tasks.unshift(newTask);

  try {
    localStorage.setItem('feisha_tasks_115_1', JSON.stringify(window.appData.tasks));
  } catch (err) {}

  // 5. 即時更新代課清冊、推薦看板與動態課表
  renderSubstitutesTable();
  updateSubOrigCourseOptions();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
  if (typeof renderTasksTable === 'function') renderTasksTable();
  if (typeof renderReportTable === 'function') renderReportTable();

  // 6. 同步至 Google 試算表 tasks 分頁
  const cloudRes = await syncTaskToCloud(newTask);
  const cloudHint = (cloudRes && cloudRes.success)
    ? '☁️ 已同步寫入雲端試算表。'
    : `⚠️ 雲端同步未完成（${cloudRes?.error || '離線模式'}），資料已暫存本機，請檢查網路連線！`;

  document.getElementById('subReason').value = '';
  document.getElementById('subDocNo').value = '';
  alert(`✅ 代課委託已成功登記！\n【${origTeacher} 老師】在 ${rocDate} 第${origPeriod}節 已由【${subTeacher} 老師】接手代課。\n全校課表已即時連動更新！\n${cloudHint}`);
}

// 渲染自辦代課審計清冊
function renderSubstitutesTable() {
  const tbody = document.getElementById('substitutesTbody');
  const emptyHint = document.getElementById('substitutesEmptyHint');
  if (!tbody) return;

  const allTasks = window.appData?.tasks || [];
  const currentUser = window.currentUser || { role: 'guest' };
  const isAdmin = currentUser.role === 'admin';
  const teacherName = currentUser.teacherName;

  // 過濾自辦代課 (有 origTeacher 者)
  const selfTasks = allTasks.filter(t => t.origTeacher && t.origTeacher.trim().length > 0);

  if (selfTasks.length === 0) {
    tbody.innerHTML = '';
    if (emptyHint) emptyHint.classList.remove('hidden');
    return;
  }

  if (emptyHint) emptyHint.classList.add('hidden');

  let html = '';
  selfTasks.forEach((t, idx) => {
    const isOwner = (currentUser.role === 'teacher' && t.origTeacher === teacherName);
    const canCancel = (isAdmin || isOwner);
    const ltCfg = typeof getLeaveTypeConfig === 'function'
      ? getLeaveTypeConfig(t.feeType, t.reason)
      : { label: t.feeType || '公假', badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300' };
    const isPublicOfficial = (ltCfg.label === '公假' || ltCfg.label === '一般專案(公假)');
    // 隱私保護：非組長且非本人檢視「非公假」（如身心調適假、病假、其它）時，不顯示敏感假別與事由
    const showSensitiveDetail = isAdmin || isOwner || isPublicOfficial;
    const rateNum = Number(t.hourlyRate) || 0;
    const rateLabel = rateNum > 0 ? `$${rateNum}` : '自理$0';
    const badgeCls = showSensitiveDetail ? ltCfg.badgeClass : 'bg-emerald-50 text-emerald-800 border border-emerald-200';
    const badgeText = showSensitiveDetail ? `${ltCfg.label} (${rateLabel})` : '請假代課';
    const docText = showSensitiveDetail ? (t.docNo || '無') : '—';
    const reasonText = showSensitiveDetail ? (t.reason || '無') : '（不公開）';

    html += `
      <tr class="hover:bg-slate-50 border-b border-slate-100 transition text-xs">
        <td class="py-2.5 px-3 font-bold text-slate-800">
          ${t.origTeacher}
        </td>
        <td class="py-2.5 px-3 font-mono font-semibold">
          ${t.date} 第${t.period}節
        </td>
        <td class="py-2.5 px-3">
          <span class="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
            ${t.classId} ${t.subject}
          </span>
        </td>
        <td class="py-2.5 px-3 text-center font-bold text-emerald-800">
          ${t.subTeacher}
        </td>
        <td class="py-2.5 px-3 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded text-[11px] font-bold ${badgeCls}">
            ${badgeText}
          </span>
        </td>
        <td class="py-2.5 px-3 font-mono text-[11px] text-slate-600">
          ${docText}
        </td>
        <td class="py-2.5 px-3 text-slate-500 max-w-[150px] truncate" title="${showSensitiveDetail ? (t.reason || '') : ''}">
          ${reasonText}
        </td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            <button onclick="openGoogleCalendarForTask('${t.id || idx}')" class="px-2 py-1 text-[11px] font-bold rounded ${String(t.calendarStatus || '').startsWith('已同步') ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-300'} transition cursor-pointer" title="${String(t.calendarStatus || '').startsWith('已同步') ? '已同步學校日曆（點擊亦可另存個人日曆）' : '加入個人 Google 日曆'}">
              ${String(t.calendarStatus || '').startsWith('已同步') ? '📅✓' : '📅'}
            </button>
            ${canCancel ? `
              <button onclick="handleCancelSub('${t.id || idx}')" class="px-2.5 py-1 text-[11px] font-bold rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 transition shadow-2xs cursor-pointer">
                撤銷
              </button>
            ` : `
              <span class="text-slate-400 text-[11px]">無權限</span>
            `}
          </div>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

// 處理撤銷代課
async function handleCancelSub(taskIdOrIndex) {
  const currentUser = window.currentUser || { role: 'guest' };
  const isAdmin = currentUser.role === 'admin';
  const allTasks = window.appData?.tasks || [];

  const targetIdx = allTasks.findIndex(t => t.id === taskIdOrIndex || String(t) === String(taskIdOrIndex));
  const targetTask = targetIdx > -1 ? allTasks[targetIdx] : allTasks[taskIdOrIndex];

  if (!targetTask) {
    alert('找不到該筆代課紀錄！');
    return;
  }

  if (!isAdmin && targetTask.origTeacher !== currentUser.teacherName) {
    alert('❌ 您只能撤銷由您本人發起的代課委託！');
    return;
  }

  if (!isAdmin) {
    const inputPin = window.prompt(`🔑 請輸入【${currentUser.teacherName} 老師】的密碼以確認撤銷代課：`);
    if (inputPin === null) return;
    const roster = window.TEACHER_ROSTER || {};
    const correctPin = String(roster[currentUser.teacherName]?.password || '1234').trim();
    if (String(inputPin).trim() !== correctPin) {
      alert('❌ 密碼不正確！撤銷失敗。');
      return;
    }
  } else {
    if (!window.confirm(`確定要以課務組長權限撤銷【${targetTask.origTeacher}】委託【${targetTask.subTeacher}】的這筆代課嗎？`)) {
      return;
    }
  }

  // 自清冊中移除
  if (targetIdx > -1) {
    allTasks.splice(targetIdx, 1);
  } else {
    allTasks.splice(taskIdOrIndex, 1);
  }

  try {
    localStorage.setItem('feisha_tasks_115_1', JSON.stringify(allTasks));
  } catch (err) {}

  renderSubstitutesTable();
  updateSubOrigCourseOptions();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
  if (typeof renderTasksTable === 'function') renderTasksTable();
  if (typeof renderReportTable === 'function') renderReportTable();
  let cloudHint = '';
  if (targetTask.id && typeof deleteTaskFromCloud === 'function') {
    const cloudRes = await deleteTaskFromCloud(targetTask.id);
    cloudHint = (cloudRes && cloudRes.success)
      ? '\n☁️ 雲端試算表已同步移除。'
      : `\n⚠️ 雲端同步未完成（${cloudRes?.error || '離線模式'}），本機已先還原。`;
  }

  alert(`✅ 該筆代課已成功撤銷，課表已立即還原為原任課狀態！${cloudHint}`);
}

async function syncTaskToCloud(taskData) {
  if (typeof syncTasksBatchToCloud === 'function') {
    return await syncTasksBatchToCloud([taskData]);
  }
  return { success: false, offline: true, error: '雲端橋接模組未載入' };
}

async function syncSwapToCloud(swapData) {
  if (typeof addSwapToCloud === 'function') {
    return await addSwapToCloud(swapData);
  }
  return { success: false, offline: true, error: '雲端橋接模組未載入' };
}

// 註冊至全域 window
window.switchModule3SubTab = switchModule3SubTab;

// 調課 (Swap)
window.initSwapFormControls = initSwapFormControls;
window.updateOrigDayOptions = updateOrigDayOptions;
window.updateTargetDayOptions = updateTargetDayOptions;
window.updateOrigCourseOptions = updateOrigCourseOptions;
window.updateTargetCourseOptions = updateTargetCourseOptions;
window.findAndRenderSwapRecommendations = findAndRenderSwapRecommendations;
window.applySwapRecommendation = applySwapRecommendation;
window.changeSwapCalendarMonth = changeSwapCalendarMonth;
window.resetSwapCalendarToSelectedMonth = resetSwapCalendarToSelectedMonth;
window.renderSwapCalendar = renderSwapCalendar;
window.onCalendarDateClick = onCalendarDateClick;
window.setQuickReason = setQuickReason;
window.renderSwapsTable = renderSwapsTable;
window.handleAddSwapSubmit = handleAddSwapSubmit;
window.handleCancelSwap = handleCancelSwap;

// 代課 (Substitute)
window.syncModule3RoleLocks = syncModule3RoleLocks;
window.getTeacherLeavePeriodsOnDate = getTeacherLeavePeriodsOnDate;
window.onSubFeeTypeChange = onSubFeeTypeChange;
window.initSubFormControls = initSubFormControls;
window.updateSubOrigDayOptions = updateSubOrigDayOptions;
window.updateSubOrigCourseOptions = updateSubOrigCourseOptions;
window.updateSubTargetTeacherOptions = updateSubTargetTeacherOptions;
window.findAndRenderSubRecommendations = findAndRenderSubRecommendations;
window.applySubCandidate = applySubCandidate;
window.setQuickSubReason = setQuickSubReason;
window.handleAddSubSubmit = handleAddSubSubmit;
window.renderSubstitutesTable = renderSubstitutesTable;
window.handleCancelSub = handleCancelSub;

window.getTeacherDynamicSlotsOnDate = getTeacherDynamicSlotsOnDate;
window.cleanCourseName = cleanCourseName;
