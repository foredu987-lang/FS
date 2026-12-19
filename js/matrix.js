/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 智慧排代與空堂作業矩陣引擎 (js/matrix.js)
 * 
 * 核心升級與視覺修正：
 * 1. 矩陣排代狀態精準視覺化：
 *    - 接代課教師該節次：亮綠底 【701代】(title 顯示完整代課資訊：代 阮建安 701社會)
 *    - 請假被代教師該節次：橘黃底 【假(代)】(title 顯示完整請假資訊：請假由 施銘權 代課)
 *    - 空堂：純白底 【空】(文字淡綠色)
 *    - 常態課：灰底 【科目/班級】
 *    - 調課：藍底 【調】
 * 2. 模組 4 底部新增「📋 當週已排代課堂審計明細」：
 *    - 自動篩選當週生效中之 tasks 紀錄
 *    - 表列：請假教師、代課教師、代課日期節次、班級科目、假別、核准文號、事由、操作(撤銷)
 * 3. 補齊控制台「受託代課教師」選單與「🔒 確認指派派代送出」按鈕
 * 4. 點擊矩陣中任一格快速帶入請假課堂與候選人
 */

window.matrixCurrentWeek = 1;

// 備援預設名冊 (確保名冊資料永不為空)
const MATRIX_FALLBACK_ROSTER = {
  '阮建安': { title: '701導師', subject: '國文/數學' },
  '吳靜瑜': { title: '專任教師', subject: '英語' },
  '蔡明振': { title: '801導師', subject: '國文' },
  '張碧菁': { title: '901導師', subject: '數學' },
  '林㞽鋌': { title: '902導師', subject: '自然' },
  '施銘權': { title: '教務組長', subject: '數學' },
  '林秋霞': { title: '訓導組長', subject: '體育' },
  '李貞慧': { title: '輔導主任', subject: '社會' },
  '吳俊德': { title: '總務主任', subject: '生科/健體' },
  '蔡芷儀': { title: '專任教師', subject: '藝術' },
  '陳文鈴': { title: '專任教師', subject: '綜合/童軍' },
  '蔡麗昭': { title: '教導主任', subject: '自然' },
  '鄭宇涵': { title: '資源班導師', subject: '特教' }
};

// 獨立計算特定週次之日期清單
function matrixGetWeekDates(weekNum) {
  if (typeof window.getWeekDates === 'function') {
    const res = window.getWeekDates(weekNum);
    if (res && res.length === 5) return res;
  }
  const config = window.FEISHA_SYSTEM_CONFIG || { startDate: '2026-08-31T00:00:00' };
  const semStart = new Date(config.startDate);
  const monday = new Date(semStart);
  monday.setDate(monday.getDate() + (weekNum - 1) * 7);

  const weekDates = [];
  for (let i = 0; i < 5; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    const y = cur.getFullYear() - 1911;
    const m = cur.getMonth() + 1;
    const d = cur.getDate();
    weekDates.push({ 
      day: i + 1,
      year: cur.getFullYear(),
      month: m, 
      date: d, 
      fullRoc: `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`
    });
  }
  return weekDates;
}

// 獨立字串清洗函式
function matrixCleanCourseName(str) {
  if (!str) return '';
  return String(str)
    .replace(/\(代.*?\)/g, '')
    .replace(/\(調.*?\)/g, '')
    .replace(/\(協同.*?\)/g, '')
    .replace(/\(同班可調\)/g, '')
    .replace(/\(⚠️.*?\)/g, '')
    .replace(/空堂對調/g, '')
    .trim();
}

// 獨立計算教師當日動態排課
function matrixGetTeacherDynamicSlotsOnDate(tName, rocDateStr, dayOfWeek) {
  if (typeof window.getTeacherDynamicSlotsOnDate === 'function') {
    return window.getTeacherDynamicSlotsOnDate(tName, rocDateStr, dayOfWeek);
  }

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
      slots[Number(s.origPeriod)] = matrixCleanCourseName(s.origClassSubject);
    }
    if (s.targetTeacher === tName && String(s.targetDate).trim() === String(rocDateStr).trim()) {
      slots[Number(s.targetPeriod)] = null;
    }
    if (s.origTeacher === tName && String(s.targetDate).trim() === String(rocDateStr).trim()) {
      slots[Number(s.targetPeriod)] = matrixCleanCourseName(s.targetClassSubject);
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

// ==========================================
// 初始化模組 4 控制項
// ==========================================
function initMatrixModule() {
  const weekSel = document.getElementById('matrixWeekSelect');
  const teacherSel = document.getElementById('matrixLeaveTeacher');
  if (!weekSel || !teacherSel) return;

  const curW = window.currentWeek || 1;
  window.matrixCurrentWeek = curW;

  // 1. 週次選單
  weekSel.innerHTML = '';
  for (let w = 1; w <= 21; w++) {
    const dates = matrixGetWeekDates(w);
    const label = dates.length ? `第 ${w} 週 (${dates[0].month}/${dates[0].date} ~ ${dates[4].month}/${dates[4].date})` : `第 ${w} 週`;
    weekSel.add(new Option(label, w, false, w === curW));
  }

  // 2. 請假教師選單 (全校 13 位教師)
  const roster = window.TEACHER_ROSTER || MATRIX_FALLBACK_ROSTER;
  teacherSel.innerHTML = '';
  Object.keys(roster).forEach(name => {
    const t = roster[name];
    teacherSel.add(new Option(`${name} (${t?.title || '教師'})`, name));
  });

  const feeSel = document.getElementById('matrixFeeType');
  if (feeSel && typeof populateLeaveTypeSelect === 'function') {
    populateLeaveTypeSelect(feeSel, { includeAll: false, includeAdminOnly: true, showPriceHint: true });
  }

  updateMatrixDayOptions();
  onMatrixFeeTypeChange();
}

function onMatrixFeeTypeChange() {
  const feeType = document.getElementById('matrixFeeType')?.value || '公假';
  const courseVal = document.getElementById('matrixLeaveCourse')?.value || '';
  const origPeriod = courseVal ? (parseInt(courseVal.split('|')[0], 10) || 1) : 1;
  const rateInput = document.getElementById('matrixHourlyRate');
  const reasonInput = document.getElementById('matrixReason');

  if (rateInput && typeof getDefaultHourlyRate === 'function') {
    rateInput.value = getDefaultHourlyRate(feeType, origPeriod);
  }
  if (reasonInput && typeof getLeaveTypeConfig === 'function') {
    const cfg = getLeaveTypeConfig(feeType);
    if (cfg && cfg.reasonPlaceholder) reasonInput.placeholder = cfg.reasonPlaceholder;
  }
}

// 切換週次
function onMatrixWeekChange(v) {
  window.matrixCurrentWeek = parseInt(v, 10);
  updateMatrixDayOptions();
}

// 更新星期選單
function updateMatrixDayOptions() {
  const daySel = document.getElementById('matrixDaySelect');
  if (!daySel) return;

  const w = window.matrixCurrentWeek || 1;
  const dates = matrixGetWeekDates(w);
  const dayNames = ['週一', '週二', '週三', '週四', '週五'];

  daySel.innerHTML = '';
  dates.forEach((d, idx) => {
    const opt = new Option(`${dayNames[idx]} (${d.month}/${d.date})`, idx + 1);
    opt.dataset.roc = d.fullRoc;
    opt.dataset.year = d.year;
    opt.dataset.month = d.month;
    opt.dataset.date = d.date;
    daySel.add(opt);
  });

  updateMatrixLeaveCourseOptions();
  renderMatrixView();
  renderMatrixWeeklyAuditTable();
}

// 根據選定之請假教師與日期，反查其當日排定課堂
function updateMatrixLeaveCourseOptions() {
  const teacherSel = document.getElementById('matrixLeaveTeacher');
  const daySel = document.getElementById('matrixDaySelect');
  const courseSel = document.getElementById('matrixLeaveCourse');
  if (!teacherSel || !daySel || !courseSel) return;

  const teacher = teacherSel.value;
  const day = parseInt(daySel.value, 10) || 1;
  const opt = daySel.selectedOptions[0];
  const rocDateStr = opt ? opt.dataset.roc : '';

  const dynamicSlots = matrixGetTeacherDynamicSlotsOnDate(teacher, rocDateStr, day);

  courseSel.innerHTML = '';
  let count = 0;
  for (let p = 1; p <= 8; p++) {
    const courseDesc = dynamicSlots[p];
    if (courseDesc) {
      count++;
      const is8 = (p === 8);
      const cleanDesc = matrixCleanCourseName(courseDesc);
      const parts = cleanDesc.split(' ');
      const classId = parts[0] || '班級';
      const subject = parts.slice(1).join(' ') || '科目';
      const text = `第 ${p} 節：${classId} 班 ${subject} ${is8 ? '[第八節]' : ''}`;
      const val = `${p}|${classId}|${subject}`;
      courseSel.add(new Option(text, val));
    }
  }

  if (count === 0) {
    courseSel.add(new Option('(該教師當日無排定課堂，請換日期或教師)', ''));
  }

  const remBadge = document.getElementById('matrixRemainingCoursesBadge');
  if (remBadge) {
    remBadge.textContent = count > 0 ? `(當日尚餘 ${count} 節待排)` : '(當日已無待排課堂)';
  }

  updateMatrixHomeroomBar(teacher, rocDateStr);
  findAndRenderMatrixSubCandidates();
  onMatrixFeeTypeChange();
}

// 檢核所選請假教師是否為班級導師，顯示「一鍵登記代導」快捷列
function updateMatrixHomeroomBar(teacherName, rocDateStr) {
  const bar = document.getElementById('matrixHomeroomDispatchBar');
  const labelEl = document.getElementById('matrixHomeroomLabel');
  const statusBadge = document.getElementById('matrixHomeroomStatusBadge');
  const subSel = document.getElementById('matrixHomeroomSubTeacher');
  if (!bar) return;

  const homeroomMap = window.FEISHA_HOMEROOM_MAP || {};
  const matchedClass = Object.keys(homeroomMap).find(cls => homeroomMap[cls] === teacherName);

  if (!matchedClass) {
    bar.classList.add('hidden');
    return;
  }

  bar.classList.remove('hidden');
  if (labelEl) labelEl.textContent = `${teacherName} 為 ${matchedClass} 班導師`;

  const allTasks = window.appData?.tasks || [];
  const existingHr = allTasks.find(t =>
    String(t.date || '').trim() === String(rocDateStr || '').trim() &&
    t.origTeacher === teacherName &&
    (Number(t.homeroomFee) > 0 || String(t.classPeriod || '').includes('代導') || t.classId === '代導')
  );

  if (statusBadge) {
    if (existingHr) {
      statusBadge.textContent = `✅ 當日已登記由 ${existingHr.subTeacher} 代導 ($${Number(existingHr.homeroomFee) || 0})`;
      statusBadge.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-900 border border-emerald-300';
    } else {
      statusBadge.textContent = '尚未登記當日代導';
      statusBadge.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-200 text-amber-950';
    }
  }

  if (subSel) {
    const roster = window.TEACHER_ROSTER || MATRIX_FALLBACK_ROSTER;
    const prev = subSel.value;
    subSel.innerHTML = '';
    Object.keys(roster).forEach(name => {
      if (name === teacherName) return;
      subSel.add(new Option(`${name} (${roster[name]?.title || '教師'})`, name));
    });
    if (prev && prev !== teacherName && Array.from(subSel.options).some(o => o.value === prev)) {
      subSel.value = prev;
    }
  }
}

async function dispatchHomeroomTaskFromMatrix() {
  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role !== 'admin') {
    alert('❌ 權限限制：僅限課務組長可登記代理導師費！');
    return;
  }

  const origTeacher = document.getElementById('matrixLeaveTeacher')?.value;
  const daySel = document.getElementById('matrixDaySelect');
  const rocDate = daySel?.selectedOptions[0]?.dataset.roc || '';
  const subTeacher = document.getElementById('matrixHomeroomSubTeacher')?.value;
  const homeroomFee = parseInt(document.getElementById('matrixHomeroomFeeInput')?.value, 10);
  const feeType = document.getElementById('matrixFeeType')?.value || '公假';
  const docNo = document.getElementById('matrixDocNo')?.value.trim() || '';
  const reason = document.getElementById('matrixReason')?.value.trim() || '導師請假代理導師';

  const homeroomMap = window.FEISHA_HOMEROOM_MAP || {};
  const matchedClass = Object.keys(homeroomMap).find(cls => homeroomMap[cls] === origTeacher);
  if (!matchedClass) {
    alert('⚠️ 所選教師並非班級導師！');
    return;
  }
  if (!subTeacher || !rocDate) {
    alert('⚠️ 請確認代理導師與日期！');
    return;
  }
  if (isNaN(homeroomFee) || homeroomFee < 0) {
    alert('⚠️ 請輸入有效的代理導師費金額！');
    return;
  }

  const allTasks = window.appData?.tasks || [];
  const alreadyHr = allTasks.find(t =>
    String(t.date || '').trim() === String(rocDate).trim() &&
    t.origTeacher === origTeacher &&
    (Number(t.homeroomFee) > 0 || String(t.classPeriod || '').includes('代導') || t.classId === '代導')
  );
  if (alreadyHr) {
    alert(`⚠️ 【重複攔截】：${origTeacher} 老師在 ${rocDate} 已登記由【${alreadyHr.subTeacher}】代導 ($${Number(alreadyHr.homeroomFee) || 0})，無須重複登記！`);
    return;
  }

  if (!window.confirm(`🏫 【確認登記當日代理導師費（代導）】\n\n• 請假導師：${origTeacher}（${matchedClass} 班導師）\n• 代理導師：${subTeacher} 老師\n• 代理日期：${rocDate}\n• 假別分類：${feeType}\n• 代理導師費：$${homeroomFee}\n• 核准文號：${docNo || '(無)'}\n• 事由：${reason}\n\n確定建立此筆代導紀錄嗎？`)) {
    return;
  }

  const roster = window.TEACHER_ROSTER || MATRIX_FALLBACK_ROSTER;
  const newHrTask = {
    id: 'TASK_' + Date.now().toString(36).toUpperCase(),
    semester: '115-1',
    feeType,
    subTeacher,
    subTitle: roster[subTeacher]?.title || '教師',
    docNo,
    date: rocDate,
    period: 0,
    classId: '代導',
    subject: `${matchedClass}導師`,
    hours: 0,
    hourlyRate: 0,
    homeroomFee,
    totalAmount: homeroomFee,
    origTeacher,
    reason,
    calendarStatus: '未同步',
    classPeriod: `${matchedClass}代導`
  };

  if (!window.appData) window.appData = { tasks: [] };
  if (!Array.isArray(window.appData.tasks)) window.appData.tasks = [];
  window.appData.tasks.unshift(newHrTask);

  try {
    localStorage.setItem('feisha_tasks_115_1', JSON.stringify(window.appData.tasks));
  } catch (err) {}

  updateMatrixHomeroomBar(origTeacher, rocDate);
  renderMatrixWeeklyAuditTable();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
  if (typeof renderTasksTable === 'function') renderTasksTable();
  if (typeof renderReportTable === 'function') renderReportTable();

  let cloudHint = '';
  if (typeof syncTasksBatchToCloud === 'function') {
    const cloudRes = await syncTasksBatchToCloud([newHrTask]);
    cloudHint = (cloudRes && cloudRes.success)
      ? '\n☁️ 已同步寫入雲端試算表。'
      : `\n⚠️ 雲端同步未完成（${cloudRes?.error || '離線模式'}），資料已暫存本機！`;
  }

  alert(`✅ 已登記【${subTeacher}】於 ${rocDate} 代理 ${matchedClass} 班導師（$${homeroomFee}）！\n模組 1 早自習課表與模組 5 核銷清冊已同步更新。${cloudHint}`);
}

function onMatrixLeaveCourseChange() {
  findAndRenderMatrixSubCandidates();
  onMatrixFeeTypeChange();
}

function setQuickMatrixReason(txt) {
  const input = document.getElementById('matrixReason');
  if (input) {
    input.value = txt;
    input.focus();
  }
}

function updateMatrixSubTeacherSelect(candidates) {
  const subTeacherSel = document.getElementById('matrixSubTeacher');
  if (!subTeacherSel) return;

  const currentVal = subTeacherSel.value;
  subTeacherSel.innerHTML = '';

  if (!candidates || candidates.length === 0) {
    subTeacherSel.add(new Option('(該節次無完全空堂教師)', ''));
    return;
  }

  candidates.forEach((c, idx) => {
    const badgeTxt = c.badges.map(b => b.text).join(' ');
    const optText = `${c.teacher} (${c.title}) - ${badgeTxt}`;
    const opt = new Option(optText, c.teacher);
    if (c.teacher === currentVal || (!currentVal && idx === 0)) {
      opt.selected = true;
    }
    subTeacherSel.add(opt);
  });
}

function onSelectMatrixCandidate(teacherName) {
  const subTeacherSel = document.getElementById('matrixSubTeacher');
  const submitBtn = document.getElementById('matrixSubmitBtn');
  if (subTeacherSel) {
    subTeacherSel.value = teacherName;
    subTeacherSel.classList.add('ring-2', 'ring-emerald-500');
    setTimeout(() => subTeacherSel.classList.remove('ring-2', 'ring-emerald-500'), 1500);
  }

  const panel = document.getElementById('matrixControlConsole');
  if (panel) {
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (submitBtn) {
    submitBtn.classList.add('ring-4', 'ring-emerald-400', 'animate-pulse');
    setTimeout(() => submitBtn.classList.remove('ring-4', 'ring-emerald-400', 'animate-pulse'), 2000);
  }
}

function handleMatrixConsoleSubmit() {
  const courseSel = document.getElementById('matrixLeaveCourse');
  const subTeacherSel = document.getElementById('matrixSubTeacher');

  if (!courseSel || !courseSel.value) {
    alert('⚠️ 請先選取欲排代之課堂！');
    return;
  }

  const subTeacher = subTeacherSel ? subTeacherSel.value.trim() : '';
  if (!subTeacher) {
    alert('⚠️ 請先選取受託代課教師！(可於上方選單選取，或直接點選下方推薦卡片)');
    return;
  }

  dispatchSubstituteCandidate(subTeacher);
}

// ==========================================
// 核心推薦運算：全校空堂候選人看板 (方案 A 全景彩色進度條)
// ==========================================
function findAndRenderMatrixSubCandidates() {
  const teacherSel = document.getElementById('matrixLeaveTeacher');
  const daySel = document.getElementById('matrixDaySelect');
  const courseSel = document.getElementById('matrixLeaveCourse');
  const listEl = document.getElementById('matrixSubCardsList');
  const countHint = document.getElementById('matrixSubCountHint');
  if (!teacherSel || !daySel || !courseSel || !listEl) return;

  const courseVal = courseSel.value;
  if (!courseVal) {
    listEl.innerHTML = '<div class="col-span-full p-4 text-center text-slate-400 text-xs">請先選取請假教師與欲排代之課堂...</div>';
    if (countHint) countHint.textContent = '';
    updateMatrixSubTeacherSelect([]);
    return;
  }

  const [origPeriodStr, origClassId, origSubject] = courseVal.split('|');
  const origPeriod = parseInt(origPeriodStr, 10);
  const origTeacher = teacherSel.value;
  const day = parseInt(daySel.value, 10) || 1;
  const rocDateStr = daySel.selectedOptions[0]?.dataset.roc || '';

  const matrix = window.BASELINE_SCHEDULE_MATRIX || [];
  const roster = window.TEACHER_ROSTER || MATRIX_FALLBACK_ROSTER;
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
  const getLeaveSet = (name, dt) => (typeof getTeacherLeavePeriodsOnDate === 'function'
    ? getTeacherLeavePeriodsOnDate(name, dt)
    : new Set((window.appData?.tasks || [])
      .filter(t => String(t.date || '').trim() === String(dt || '').trim() && t.origTeacher === name)
      .map(t => Number(t.period) || 0).filter(p => p >= 1 && p <= 8)));

  Object.keys(roster).forEach(candTeacher => {
    if (candTeacher === origTeacher) return; // 排除請假教師本人

    const dynamicSlots = matrixGetTeacherDynamicSlotsOnDate(candTeacher, rocDateStr, day);
    const leavePeriods = getLeaveSet(candTeacher, rocDateStr);
    if (dynamicSlots[origPeriod] !== null || leavePeriods.has(origPeriod)) return; // 已有課、已接代課或該節請假中，排除！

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
      badges.push({ text: '同領域★', bg: 'bg-emerald-100 text-emerald-800' });
    }

    // 權重 2: 同班任課教師
    const teachesSameClass = matrix.some(c => c.teacher === candTeacher && c.classId === origClassId);
    if (teachesSameClass) {
      score += 30;
      badges.push({ text: `${origClassId}任課`, bg: 'bg-indigo-100 text-indigo-800' });
    }

    // 權重 3: 職務身分 (專任/導師/行政)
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

  updateMatrixSubTeacherSelect(candidates);

  if (countHint) {
    countHint.textContent = `(第 ${origPeriod} 節共 ${candidates.length} 位同仁為完全空堂)`;
  }

  if (candidates.length === 0) {
    listEl.innerHTML = '<div class="col-span-full p-4 text-center text-amber-800 bg-amber-50 rounded-xl border border-amber-200 text-xs font-bold">⚠️ 該時段全校同仁皆有排課或已有代課行程，無可用空堂人選！請考慮調課或專案調配。</div>';
    return;
  }

  let cardsHtml = '';
  candidates.forEach(r => {
    let miniBarHtml = '<div class="flex items-center gap-0.5 w-full justify-between pt-1 select-none">';

    // 上午 1 ~ 4 節
    miniBarHtml += '<div class="flex items-center gap-0.5">';
    for (let p = 1; p <= 4; p++) {
      const isTarget = (p === r.targetSlot);
      const slotVal = r.dynamicSlots[p];
      if (isTarget) {
        miniBarHtml += `<div class="w-5 h-5 rounded bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center ring-1 ring-emerald-300" title="第${p}節：★擬派代時段">★代</div>`;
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
        miniBarHtml += `<div class="w-5 h-5 rounded bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center ring-1 ring-emerald-300" title="第${p}節：★擬派代時段">★代</div>`;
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
      miniBarHtml += `<div class="w-5 h-5 rounded bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center ring-1 ring-emerald-300" title="第8節：★擬派代時段">★8</div>`;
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
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="onSelectMatrixCandidate('${r.teacher}')" class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold border border-indigo-200 transition cursor-pointer">
              選擇帶入 ➔
            </button>
            <button type="button" onclick="dispatchSubstituteCandidate('${r.teacher}')" class="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shadow-2xs transition cursor-pointer">
              直接派代 ➔
            </button>
          </div>
        </div>
      </div>
    `;
  });

  listEl.innerHTML = cardsHtml;
}

// 執行公假派代成單
async function dispatchSubstituteCandidate(subTeacher) {
  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role !== 'admin') {
    alert('❌ 權限限制：此模組為【課務組長】專屬功能！請以課務組長身分登入後再進行公務派代。');
    return;
  }

  const teacherSel = document.getElementById('matrixLeaveTeacher');
  const daySel = document.getElementById('matrixDaySelect');
  const courseSel = document.getElementById('matrixLeaveCourse');
  const subTeacherSel = document.getElementById('matrixSubTeacher');
  const feeType = document.getElementById('matrixFeeType')?.value || '公假';
  const docNo = document.getElementById('matrixDocNo')?.value.trim() || '';
  const reason = document.getElementById('matrixReason')?.value.trim() || '公務派代';

  if (!courseSel || !courseSel.value) {
    alert('⚠️ 請先選取欲排代之課堂！');
    return;
  }

  const targetSubTeacher = (subTeacher || (subTeacherSel ? subTeacherSel.value : '')).trim();
  if (!targetSubTeacher) {
    alert('⚠️ 請先選取受託代課教師！(可於上方選單選取，或直接點選下方推薦卡片)');
    return;
  }

  const [origPeriodStr, origClassId, origSubject] = courseSel.value.split('|');
  const origPeriod = parseInt(origPeriodStr, 10);
  const origTeacher = teacherSel.value;
  const rocDate = daySel.selectedOptions[0]?.dataset.roc || '';
  const day = parseInt(daySel.value, 10) || 1;

  if (origTeacher === targetSubTeacher) {
    alert('❌ 【排代邏輯錯誤】：請假教師與代課教師不能為同一人！');
    return;
  }

  // 1. 防呆檢核：不可一人同一時段代兩班，且不可派給該節正在請假中之教師
  const dynamicSlots = matrixGetTeacherDynamicSlotsOnDate(targetSubTeacher, rocDate, day);
  const subLeaveSet = typeof getTeacherLeavePeriodsOnDate === 'function'
    ? getTeacherLeavePeriodsOnDate(targetSubTeacher, rocDate)
    : new Set();
  if (subLeaveSet.has(origPeriod)) {
    alert(`❌ 【請假衝突阻斷】：【${targetSubTeacher} 老師】在 ${rocDate} 第${origPeriod}節 正在請假，無法接手派代！`);
    return;
  }
  if (dynamicSlots[origPeriod] !== null) {
    alert(`❌ 【撞堂阻斷】：【${targetSubTeacher} 老師】在 ${rocDate} 第${origPeriod}節 已經排有課堂或代課任務，無法再接派代！`);
    return;
  }
  if (subLeaveSet.size > 0) {
    const okLeave = window.confirm(`⚠️ 【當日請假提醒】\n【${targetSubTeacher} 老師】在 ${rocDate} 當天已有 ${subLeaveSet.size} 節請假紀錄。\n若該師為半日請假確認可到校代課，請按確定繼續。`);
    if (!okLeave) return;
  }

  // 2. 檢核該課堂是否已排代
  const allTasks = window.appData?.tasks || [];
  const isAlreadyDelegated = allTasks.some(t => 
    String(t.date).trim() === String(rocDate).trim() && 
    Number(t.period) === origPeriod && 
    t.origTeacher === origTeacher
  );
  if (isAlreadyDelegated) {
    alert(`❌ 【課堂已排代】：【${origTeacher} 老師】在 ${rocDate} 第${origPeriod}節 已經委託排代，不可重複派代！`);
    return;
  }

  const rawRateVal = parseInt(document.getElementById('matrixHourlyRate')?.value, 10);
  const hourlyRate = !isNaN(rawRateVal) && rawRateVal >= 0
    ? rawRateVal
    : (typeof getDefaultHourlyRate === 'function' ? getDefaultHourlyRate(feeType, origPeriod) : 455);

  const confirmMsg = `📋 【確認以課務組長權限建立排代】\n\n` +
    `• 請假教師：${origTeacher} 老師\n` +
    `• 排代日期：${rocDate} 第 ${origPeriod} 節 (${origClassId} 班 ${origSubject})\n` +
    `• 指派代課：${targetSubTeacher} 老師\n` +
    `• 假別分類：${feeType}（單價 $${hourlyRate}）\n` +
    `• 核准文號：${docNo || '(無)'}\n` +
    `• 派代事由：${reason}\n\n` +
    `請問確認建立此筆派代任務嗎？`;

  if (!window.confirm(confirmMsg)) return;

  const roster = window.TEACHER_ROSTER || MATRIX_FALLBACK_ROSTER;

  // 建立標準 tasks 16 欄母表物件
  const newTask = {
    id: 'TASK_' + Date.now().toString(36).toUpperCase(),
    semester: '115-1',
    feeType: feeType,
    subTeacher: targetSubTeacher,
    subTitle: roster[targetSubTeacher]?.title || '專任教師',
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

  // 連派模式：勾選時保留假別、文號與事由，自動切換到該師當日下一節待排課堂；未勾選則清空文號與事由
  const keepForm = document.getElementById('matrixKeepFormCheck')?.checked !== false;
  if (!keepForm) {
    const docInput = document.getElementById('matrixDocNo');
    const reasonInput = document.getElementById('matrixReason');
    if (docInput) docInput.value = '';
    if (reasonInput) reasonInput.value = '';
  }

  // 即時更新全模組 (含矩陣圖與當週審計明細)
  updateMatrixLeaveCourseOptions();
  renderMatrixView();
  renderMatrixWeeklyAuditTable();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
  if (typeof renderTasksTable === 'function') renderTasksTable();
  if (typeof renderReportTable === 'function') renderReportTable();

  let cloudHint = '';
  if (typeof syncTasksBatchToCloud === 'function') {
    const cloudRes = await syncTasksBatchToCloud([newTask]);
    cloudHint = (cloudRes && cloudRes.success)
      ? '\n☁️ 已同步寫入雲端試算表。'
      : `\n⚠️ 雲端同步未完成（${cloudRes?.error || '離線模式'}），資料已暫存本機！`;
  }

  const nextCourseSel = document.getElementById('matrixLeaveCourse');
  const nextHint = (keepForm && nextCourseSel && nextCourseSel.value)
    ? `\n🔁 連派模式已自動切換至下一節：${nextCourseSel.selectedOptions[0]?.textContent || ''}（假別、文號與事由已保留）。`
    : '';

  alert(`✅ 公務派代指派成功！\n【${origTeacher} 老師】的 ${origClassId} 班 ${origSubject} 已由【${targetSubTeacher} 老師】接手。\n全校動態課表、矩陣圖與核銷總冊已同步更新！${cloudHint}${nextHint}`);
}

// ==========================================
// 全校 13 位教師每週空堂全景矩陣 (狀態高亮精準修復)
// ==========================================
function renderMatrixView() {
  const container = document.getElementById('matrixGridContainer');
  if (!container) return;

  const w = window.matrixCurrentWeek || 1;
  const dates = matrixGetWeekDates(w);
  const roster = window.TEACHER_ROSTER || MATRIX_FALLBACK_ROSTER;
  const baselineMatrix = window.BASELINE_SCHEDULE_MATRIX || [];
  const allTasks = window.appData?.tasks || [];
  const allSwaps = window.appData?.swaps || [];

  const dayNames = ['週一', '週二', '週三', '週四', '週五'];

  // 表頭渲染 (5 天 x 8 節 = 40 欄)
  let html = `
    <div class="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-2xs">
      <table class="w-full border-collapse text-center table-fixed text-xs select-none">
        <thead>
          <tr class="bg-slate-100 border-b border-slate-200">
            <th class="py-2.5 px-2 w-28 border-r border-slate-200 font-black text-slate-700 bg-slate-200/80 sticky left-0 z-20">
              教師編制 (13位)
            </th>
  `;

  dates.forEach((d, dIdx) => {
    const isOdd = (dIdx === 0 || dIdx === 2 || dIdx === 4);
    html += `
      <th colspan="8" class="py-1.5 px-1 border-r border-slate-200 font-bold ${isOdd ? 'bg-indigo-50/80 text-indigo-950' : 'bg-slate-100 text-slate-800'}">
        <div class="text-xs font-black">${dayNames[dIdx]} (${d.month}/${d.date})</div>
      </th>
    `;
  });

  html += `
            <th class="py-2 px-2 w-20 border-r border-slate-200 font-black text-slate-700 bg-slate-100">當週授課</th>
            <th class="py-2 px-2 w-20 font-black text-emerald-800 bg-emerald-50">當週空堂</th>
          </tr>
          <tr class="bg-slate-50 border-b border-slate-200 text-[10px] text-slate-500 font-mono">
            <th class="py-1 px-1 border-r border-slate-200 sticky left-0 bg-slate-50 z-20">節次 ➔</th>
  `;

  // 1 ~ 8 節次小標題
  dates.forEach((d, dIdx) => {
    for (let p = 1; p <= 8; p++) {
      html += `<th class="py-1 px-0.5 border-r border-slate-200 font-bold ${p === 8 ? 'bg-purple-50/40 text-purple-900' : ''}">第${p}</th>`;
    }
  });

  html += `
            <th class="py-1 px-1 border-r border-slate-200 text-slate-400">總節數</th>
            <th class="py-1 px-1 text-emerald-600 font-bold">總空堂</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
  `;

  // 走訪全校 13 位教師
  Object.keys(roster).forEach((tName) => {
    const tInfo = roster[tName];
    let weekTeachingCount = 0;
    let weekFreeCount = 0;

    html += `
      <tr class="hover:bg-indigo-50/30 transition">
        <td class="py-2 px-2 border-r border-slate-200 font-black text-slate-900 text-left sticky left-0 bg-white z-10 shadow-2xs whitespace-nowrap">
          <div class="flex items-center justify-between">
            <span class="text-xs">${tName}</span>
            <span class="text-[9px] px-1 rounded bg-slate-100 text-slate-600 font-normal">
              ${tInfo.title.includes('專任') ? '專任' : (tInfo.title.includes('導師') ? '導師' : '行政')}
            </span>
          </div>
        </td>
    `;

    dates.forEach((d, dIdx) => {
      const dayNum = dIdx + 1;
      const rocDate = d.fullRoc;

      for (let p = 1; p <= 8; p++) {
        // 1. 檢核是否為代課任務 (代他人上課)
        const subTask = allTasks.find(t => String(t.date).trim() === rocDate && Number(t.period) === p && t.subTeacher === tName);

        // 2. 檢核是否為請假課堂 (自己課堂已派代)
        const absentTask = allTasks.find(t => String(t.date).trim() === rocDate && Number(t.period) === p && t.origTeacher === tName);

        // 3. 檢核互調課 (同時涵蓋申請教師 origTeacher 與受調教師 targetTeacher 雙向狀態！)
        let swapOutInfo = null;
        let swapInInfo = null;
        for (const s of allSwaps) {
          if (s.status === '已作廢') continue;
          if (s.origTeacher === tName) {
            if (String(s.origDate).trim() === rocDate && Number(s.origPeriod) === p) {
              swapOutInfo = { movedTo: `${s.targetDate} 第${s.targetPeriod}節`, partner: s.targetTeacher };
              break;
            }
            if (String(s.targetDate).trim() === rocDate && Number(s.targetPeriod) === p) {
              swapInInfo = { course: matrixCleanCourseName(s.origClassSubject), partner: s.targetTeacher };
              break;
            }
          }
          if (s.targetTeacher === tName) {
            if (String(s.targetDate).trim() === rocDate && Number(s.targetPeriod) === p) {
              swapOutInfo = { movedTo: `${s.origDate} 第${s.origPeriod}節`, partner: s.origTeacher };
              break;
            }
            if (String(s.origDate).trim() === rocDate && Number(s.origPeriod) === p) {
              swapInInfo = { course: matrixCleanCourseName(s.targetClassSubject || s.origClassSubject), partner: s.origTeacher };
              break;
            }
          }
        }

        // 4. 常態基準排課
        const baseClass = baselineMatrix.find(b => b.teacher === tName && b.day === dayNum && b.period === p);

        if (subTask) {
          // 接代課教師：亮綠色底 + 標註【701代】
          weekTeachingCount++;
          const subLt = typeof getLeaveTypeConfig === 'function' ? getLeaveTypeConfig(subTask.feeType, subTask.reason) : { label: subTask.feeType || '代課' };
          html += `
            <td onclick="onMatrixQuickPick('${tName}', ${dayNum}, ${p})" class="py-1 px-0.5 border-r border-slate-200/80 bg-emerald-500 text-white font-black hover:ring-2 hover:ring-emerald-400 transition cursor-pointer text-center truncate shadow-2xs" title="【${subLt.label}・$${Number(subTask.hourlyRate) || 0}】由 ${tName} 代 ${subTask.origTeacher}（${subTask.classId} 班 ${subTask.subject}）">
              <span class="inline-block text-[9px] leading-tight truncate max-w-[28px]">${subTask.classId}代</span>
            </td>
          `;
        } else if (absentTask) {
          // 請假被代課教師：橘黃色底 + 標註【假(代)】
          html += `
            <td onclick="onMatrixQuickPick('${tName}', ${dayNum}, ${p})" class="py-1 px-0.5 border-r border-slate-200/80 bg-amber-400 text-amber-950 font-black hover:ring-2 hover:ring-amber-500 transition cursor-pointer text-center truncate shadow-2xs" title="【請假已排代】${tName} 原排定課已由 ${absentTask.subTeacher} 接手代課">
              <span class="inline-block text-[9px] leading-tight truncate max-w-[28px]">假(代)</span>
            </td>
          `;
        } else if (swapOutInfo) {
          // 調出課堂：灰底 + 標註【調出】
          html += `
            <td onclick="onMatrixQuickPick('${tName}', ${dayNum}, ${p})" class="py-1 px-0.5 border-r border-slate-200/80 bg-slate-200 text-slate-500 font-bold hover:ring-1 hover:ring-indigo-300 transition cursor-pointer text-center truncate" title="【調出】原課已與 ${swapOutInfo.partner} 調移至 ${swapOutInfo.movedTo}">
              <span class="inline-block text-[9px] leading-tight truncate max-w-[28px]">調出</span>
            </td>
          `;
        } else if (swapInInfo) {
          // 調入課堂：藍底 + 標註【調入】
          weekTeachingCount++;
          html += `
            <td onclick="onMatrixQuickPick('${tName}', ${dayNum}, ${p})" class="py-1 px-0.5 border-r border-slate-200/80 bg-indigo-500 text-white font-black hover:ring-2 hover:ring-indigo-400 transition cursor-pointer text-center truncate shadow-2xs" title="【調入】與 ${swapInInfo.partner} 互調授課（${swapInInfo.course}）">
              <span class="inline-block text-[9px] leading-tight truncate max-w-[28px]">調入</span>
            </td>
          `;
        } else if (baseClass) {
          // 常態排定課
          weekTeachingCount++;
          const is8 = (p === 8);
          const bgClass = is8 ? "bg-purple-100/70 text-purple-900 border border-purple-200" : "bg-slate-100 text-slate-700";
          html += `
            <td onclick="onMatrixQuickPick('${tName}', ${dayNum}, ${p})" class="py-1 px-0.5 border-r border-slate-200/80 ${bgClass} hover:ring-1 hover:ring-indigo-400 transition cursor-pointer text-center truncate" title="${tName} ${dayNames[dIdx]} 第${p}節：${baseClass.classId} 班 ${baseClass.subject}">
              <span class="inline-block text-[9px] font-bold truncate max-w-[28px]">${baseClass.classId}</span>
            </td>
          `;
        } else {
          // 絕對空堂
          weekFreeCount++;
          html += `
            <td onclick="onMatrixQuickPick('${tName}', ${dayNum}, ${p})" class="py-1 px-0.5 border-r border-slate-200/80 bg-white hover:bg-emerald-100 hover:ring-1 hover:ring-emerald-400 transition cursor-pointer text-center" title="點擊載入：${tName} ${dayNames[dIdx]} 第${p}節【空堂】">
              <span class="inline-block text-[9px] font-mono text-emerald-600 font-bold">空</span>
            </td>
          `;
        }
      }
    });

    html += `
        <td class="py-2 px-1 border-r border-slate-200 font-mono font-bold text-slate-700 bg-slate-50/60">${weekTeachingCount}</td>
        <td class="py-2 px-1 font-mono font-black text-emerald-700 bg-emerald-50/40">${weekFreeCount}</td>
      </tr>
    `;
  });

  html += `
        </tbody>
      </table>
    </div>
  `;

  container.innerHTML = html;
}

// ==========================================
// 模組 4 底部：當週已排代課堂審計清冊 (直通 tasks 總母表)
// ==========================================
function renderMatrixWeeklyAuditTable() {
  const tbody = document.getElementById('matrixWeeklyTasksTbody');
  const countBadge = document.getElementById('matrixWeeklyTasksCount');
  const emptyHint = document.getElementById('matrixWeeklyTasksEmpty');
  if (!tbody) return;

  const w = window.matrixCurrentWeek || 1;
  const dates = matrixGetWeekDates(w);
  const weekRocDates = dates.map(d => String(d.fullRoc).trim());

  const allTasks = window.appData?.tasks || [];
  // 過濾屬於本週五個工作天內的排代資料
  const weekTasks = allTasks.filter(t => weekRocDates.includes(String(t.date).trim()));

  if (countBadge) countBadge.textContent = `${weekTasks.length} 筆`;

  if (weekTasks.length === 0) {
    tbody.innerHTML = '';
    if (emptyHint) emptyHint.classList.remove('hidden');
    if (typeof renderSlipBuilder === 'function') renderSlipBuilder();
    return;
  }

  if (emptyHint) emptyHint.classList.add('hidden');

  let html = '';
  weekTasks.forEach((t) => {
    const ltCfg = typeof getLeaveTypeConfig === 'function'
      ? getLeaveTypeConfig(t.feeType, t.reason)
      : { label: t.feeType || '公假', badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300' };
    const rateNum = Number(t.hourlyRate) || 0;
    html += `
      <tr class="hover:bg-slate-50 border-b border-slate-100 transition text-xs">
        <td class="py-2.5 px-3 font-bold text-amber-900 bg-amber-50/30">
          ${t.origTeacher || '無'}
        </td>
        <td class="py-2.5 px-3 font-black text-emerald-800 bg-emerald-50/30">
          ${t.subTeacher}
        </td>
        <td class="py-2.5 px-3 font-mono font-semibold">
          ${t.date} 第${t.period}節
        </td>
        <td class="py-2.5 px-3">
          <span class="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
            ${t.classId} 班 ${t.subject}
          </span>
        </td>
        <td class="py-2.5 px-3 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded text-[11px] font-bold ${ltCfg.badgeClass}" title="${t.feeType || ''}">
            ${ltCfg.label} ($${rateNum})
          </span>
        </td>
        <td class="py-2.5 px-3 font-mono text-[11px] text-slate-600">
          ${t.docNo || '無'}
        </td>
        <td class="py-2.5 px-3 text-slate-600 max-w-[160px] truncate" title="${t.reason || ''}">
          ${t.reason || '無'}
        </td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            <button onclick="openGoogleCalendarForTask('${t.id}')" class="px-2 py-1 text-[11px] font-bold rounded ${String(t.calendarStatus || '').startsWith('已同步') ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-300'} transition cursor-pointer" title="${String(t.calendarStatus || '').startsWith('已同步') ? '已同步學校日曆（點擊亦可另存個人日曆）' : '加入個人 Google 日曆'}">
              ${String(t.calendarStatus || '').startsWith('已同步') ? '📅✓' : '📅'}
            </button>
            <button onclick="handleCancelMatrixTask('${t.id}')" class="px-2.5 py-1 text-[11px] font-bold rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 transition shadow-2xs cursor-pointer">
              撤銷
            </button>
          </div>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
  if (typeof renderSlipBuilder === 'function') renderSlipBuilder();
}

// 撤銷排代任務
async function handleCancelMatrixTask(taskId) {
  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role !== 'admin') {
    alert('❌ 權限限制：此功能僅限課務組長執行！');
    return;
  }

  const allTasks = window.appData?.tasks || [];
  const targetTask = allTasks.find(t => t.id === taskId);
  if (!targetTask) return;

  if (!window.confirm(`確定要以課務組長權限撤銷【${targetTask.origTeacher}】由【${targetTask.subTeacher}】代課的這筆排代嗎？`)) {
    return;
  }

  const idx = allTasks.findIndex(t => t.id === taskId);
  if (idx > -1) {
    allTasks.splice(idx, 1);
  }

  try {
    localStorage.setItem('feisha_tasks_115_1', JSON.stringify(allTasks));
  } catch (err) {}

  updateMatrixLeaveCourseOptions();
  renderMatrixView();
  renderMatrixWeeklyAuditTable();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
  if (typeof renderTasksTable === 'function') renderTasksTable();
  if (typeof renderReportTable === 'function') renderReportTable();
  let cloudHint = '';
  if (typeof deleteTaskFromCloud === 'function') {
    const cloudRes = await deleteTaskFromCloud(taskId);
    cloudHint = (cloudRes && cloudRes.success)
      ? '\n☁️ 雲端試算表已同步移除。'
      : `\n⚠️ 雲端同步未完成（${cloudRes?.error || '離線模式'}），本機已先還原！`;
  }

  alert(`✅ 該筆排代已成功撤銷，課表矩陣已立即還原！${cloudHint}`);
}

// 點擊矩陣中任一儲存格，直接將教師、日期、節次載入至上方排代面板
function onMatrixQuickPick(tName, dayNum, period) {
  const teacherSel = document.getElementById('matrixLeaveTeacher');
  const daySel = document.getElementById('matrixDaySelect');
  if (!teacherSel || !daySel) return;

  teacherSel.value = tName;
  daySel.value = dayNum;
  updateMatrixLeaveCourseOptions();

  const courseSel = document.getElementById('matrixLeaveCourse');
  if (courseSel && courseSel.options.length > 0) {
    for (let i = 0; i < courseSel.options.length; i++) {
      if (courseSel.options[i].value.startsWith(`${period}|`)) {
        courseSel.selectedIndex = i;
        break;
      }
    }
  }

  findAndRenderMatrixSubCandidates();

  const panel = document.getElementById('matrixControlConsole');
  if (panel) {
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    panel.classList.add('ring-2', 'ring-indigo-500');
    setTimeout(() => panel.classList.remove('ring-2', 'ring-indigo-500'), 1200);
  }
}

// ==========================================
// 多重自動初始化保證 (Auto-Initialization Guarantee)
// ==========================================
function autoBootstrapMatrix() {
  const weekSel = document.getElementById('matrixWeekSelect');
  if (weekSel && weekSel.options.length === 0) {
    initMatrixModule();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoBootstrapMatrix);
} else {
  setTimeout(autoBootstrapMatrix, 50);
}

window.addEventListener('load', autoBootstrapMatrix);

document.addEventListener('click', function(e) {
  if (e.target.closest('#tab-module4')) {
    setTimeout(initMatrixModule, 30);
  }
});

window.addEventListener('DOMContentLoaded', function() {
  const mod4El = document.getElementById('module4');
  if (mod4El && window.MutationObserver) {
    const observer = new MutationObserver(function(mutations) {
      mutations.forEach(function(m) {
        if (m.attributeName === 'class' && !mod4El.classList.contains('hidden')) {
          initMatrixModule();
        }
      });
    });
    observer.observe(mod4El, { attributes: true });
  }
});

// 註冊至全域 window
window.initMatrixModule = initMatrixModule;
window.onMatrixWeekChange = onMatrixWeekChange;
window.updateMatrixDayOptions = updateMatrixDayOptions;
window.updateMatrixLeaveCourseOptions = updateMatrixLeaveCourseOptions;
window.onMatrixLeaveCourseChange = onMatrixLeaveCourseChange;
window.onMatrixFeeTypeChange = onMatrixFeeTypeChange;
window.setQuickMatrixReason = setQuickMatrixReason;
window.findAndRenderMatrixSubCandidates = findAndRenderMatrixSubCandidates;
window.updateMatrixSubTeacherSelect = updateMatrixSubTeacherSelect;
window.onSelectMatrixCandidate = onSelectMatrixCandidate;
window.handleMatrixConsoleSubmit = handleMatrixConsoleSubmit;
window.dispatchSubstituteCandidate = dispatchSubstituteCandidate;
window.updateMatrixHomeroomBar = updateMatrixHomeroomBar;
window.dispatchHomeroomTaskFromMatrix = dispatchHomeroomTaskFromMatrix;
window.renderMatrixView = renderMatrixView;
window.renderMatrixWeeklyAuditTable = renderMatrixWeeklyAuditTable;
window.handleCancelMatrixTask = handleCancelMatrixTask;
window.onMatrixQuickPick = onMatrixQuickPick;