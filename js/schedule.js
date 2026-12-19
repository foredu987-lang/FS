/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 動態課表核心引擎 (js/schedule.js)
 * 
 * 核心修正：
 * 1. 全面根除「協同」字樣，統一正名為「調」或「代」：
 *    - 調課標記：調入 (調: 施銘權)、移至... (調: 施銘權)
 *    - 代課標記：代: 阮建安、由 施銘權 代
 * 2. 內建 cleanCourseName 字串過濾清洗，徹底去除舊資料之 (代...)、空堂等綴詞污染
 * 3. 雙向調課完整連動：申請教師與調課教師兩造課表皆正確反映「調出」與「調入」
 * 4. 左右雙色塊區分（左科目/右老師或班級）＋ 週一三五/週二四節奏欄位交錯
 */

window.currentWeek = 1;
window.scheduleViewMode = 'class';
window.mobileScheduleLayout = 'day'; // 'day' (單日卡片) | 'week' (全週橫捲)
window.mobileSelectedDay = (() => {
  const d = new Date().getDay();
  return (d >= 1 && d <= 5) ? d : 1;
})();
window._lastScheduleMobileData = null;

// 輔助函式：徹底清洗字串，去除 (代...)、(調...)、(協同...)、空堂等暫時綴詞
function cleanCourseName(str) {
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

function initAcademicWeek() {
  const config = window.FEISHA_SYSTEM_CONFIG || { startDate: '2026-08-31T00:00:00', totalWeeks: 21 };
  const semStart = new Date(config.startDate);
  const today = new Date();
  
  const diffTime = today.getTime() - semStart.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  
  let calculatedWeek = Math.floor(diffDays / 7) + 1;
  if (calculatedWeek < 1) calculatedWeek = 1;
  if (calculatedWeek > config.totalWeeks) calculatedWeek = config.totalWeeks;
  
  window.currentWeek = calculatedWeek;

  populateWeekSelect();
  initScheduleTargetSelect();
  renderScheduleGrid();
}

function getWeekDates(weekNum) {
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
    const rocStr = `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`;
    weekDates.push({ 
      day: i + 1,
      year: cur.getFullYear(),
      month: m, 
      date: d, 
      fullRoc: rocStr 
    });
  }
  return weekDates;
}

function populateWeekSelect() {
  const sel = document.getElementById('weekSelect');
  if (!sel) return;
  sel.innerHTML = '';
  for (let w = 1; w <= 21; w++) {
    const dates = getWeekDates(w);
    const opt = document.createElement('option');
    opt.value = w;
    opt.textContent = `第 ${w} 週 (${dates[0].month}/${dates[0].date} ~ ${dates[4].month}/${dates[4].date})`;
    if (w === window.currentWeek) opt.selected = true;
    sel.appendChild(opt);
  }
}

function onWeekSelectChange(v) {
  window.currentWeek = parseInt(v, 10);
  renderScheduleGrid();
}

function navigateWeek(d) {
  const t = window.currentWeek + d;
  if (t >= 1 && t <= 21) {
    window.currentWeek = t;
    const sel = document.getElementById('weekSelect');
    if (sel) sel.value = t;
    renderScheduleGrid();
  }
}

function goToCurrentWeek() {
  initAcademicWeek();
}

function initScheduleTargetSelect() {
  const sel = document.getElementById('targetSelect');
  if (!sel) return;
  const role = window.currentUser?.role || 'guest';

  if (window.scheduleViewMode === 'class' || role === 'guest') {
    const cur = sel.value;
    sel.innerHTML = `
      <option value="701" ${cur === '701' ? 'selected' : ''}>701 班課表</option>
      <option value="801" ${(!cur || cur === '801') ? 'selected' : ''}>801 班課表</option>
      <option value="901" ${cur === '901' ? 'selected' : ''}>901 班課表</option>
      <option value="902" ${cur === '902' ? 'selected' : ''}>902 班課表</option>
    `;
  } else {
    const roster = window.TEACHER_ROSTER || {};
    let h = '';
    const currentTeacher = window.currentUser?.teacherName;
    Object.keys(roster).forEach(name => {
      const isSel = (name === currentTeacher || (!currentTeacher && name === '蔡明振')) ? 'selected' : '';
      h += `<option value="${name}" ${isSel}>${name} 老師 (${roster[name].title})</option>`;
    });
    sel.innerHTML = h;
  }
}

function setViewMode(m) {
  const role = window.currentUser?.role || 'guest';
  if (role === 'guest' && m !== 'class') return;

  window.scheduleViewMode = m;
  const classBtn = document.getElementById('viewModeClassBtn');
  const teacherBtn = document.getElementById('viewModeTeacherBtn');
  if (classBtn) classBtn.className = m === 'class' ? "px-3 py-1 rounded-md bg-white shadow-xs text-slate-800 transition font-bold cursor-pointer" : "px-3 py-1 rounded-md text-slate-500 hover:text-slate-800 transition font-semibold cursor-pointer";
  if (teacherBtn) teacherBtn.className = m === 'teacher' ? "px-3 py-1 rounded-md bg-white shadow-xs text-slate-800 transition font-bold cursor-pointer" : "px-3 py-1 rounded-md text-slate-500 hover:text-slate-800 transition font-semibold cursor-pointer";
  initScheduleTargetSelect();
  renderScheduleGrid();
}

function extractClassId(str) {
  if (!str) return '';
  const m = String(str).match(/([7-9]0[1-2]|學[7-8]01)/);
  return m ? m[1] : '';
}

function extractPeriodNum(pVal, cpStr) {
  const p = parseInt(pVal, 10);
  if (!isNaN(p) && p >= 0 && p <= 8) return p;
  if (cpStr) {
    if (cpStr.includes('/')) {
      const num = parseInt(cpStr.split('/')[1].replace(/[^0-9]/g, ''), 10);
      if (!isNaN(num)) return num;
    }
    const m = cpStr.match(/第?\s*([0-8])\s*節?/);
    if (m) return parseInt(m[1], 10);
  }
  return 1;
}

function renderScheduleGrid() {
  const thead = document.getElementById('scheduleThead');
  const tbody = document.getElementById('scheduleTbody');
  const overloadCard = document.getElementById('teacherOverloadCard');
  const targetSelect = document.getElementById('targetSelect');
  const legendOvertime = document.getElementById('legendOvertimeItem');
  if (!thead || !tbody || !targetSelect) return;

  const role = window.currentUser?.role || 'guest';
  const isAdmin = role === 'admin';
  const target = targetSelect.value || (window.scheduleViewMode === 'class' ? '801' : '蔡明振');
  const weekDates = getWeekDates(window.currentWeek || 1);
  const wNames = ['週一', '週二', '週三', '週四', '週五'];
  const roster = window.TEACHER_ROSTER || {};
  const baselineMatrix = window.BASELINE_SCHEDULE_MATRIX || [];
  const periodsConfig = window.FEISHA_PERIODS || [];
  const homeroomMap = window.FEISHA_HOMEROOM_MAP || { '701': '阮建安', '801': '蔡明振', '901': '張碧菁', '902': '林㞽鋌' };

  const allTasks = window.appData?.tasks || [];
  const allSwaps = window.appData?.swaps || [];

  // 更新列印專用課表抬頭
  const printSub = document.getElementById('schedulePrintSubTitle');
  if (printSub && weekDates.length === 5) {
    const targetLabel = window.scheduleViewMode === 'class'
      ? `${target} 班課表`
      : `${target} 老師個人課表（${roster[target]?.title || '教師'}）`;
    printSub.textContent = `${targetLabel}　｜　第 ${window.currentWeek || 1} 週（${weekDates[0].month}/${weekDates[0].date} ～ ${weekDates[4].month}/${weekDates[4].date}）`;
  }

  if (legendOvertime) {
    if (isAdmin) {
      legendOvertime.classList.remove('hidden');
    } else {
      legendOvertime.classList.add('hidden');
    }
  }

  // 1. 表頭渲染：週一、三、五 (單數日藍底) vs 週二、四 (雙數日灰底)，左側節次欄支援橫捲固定
  let th = `<tr><th class="sticky left-0 z-20 py-2.5 px-1 text-xs font-bold text-slate-600 border-r border-slate-200 w-20 sm:w-24 bg-slate-50 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">節次</th>`;
  wNames.forEach((name, idx) => {
    const d = weekDates[idx];
    const isOddDay = (idx === 0 || idx === 2 || idx === 4);
    const thBg = isOddDay ? 'bg-indigo-50/80 text-indigo-950 border-indigo-200' : 'bg-slate-100 text-slate-700 border-slate-200';
    const tagDot = isOddDay ? '<span class="w-1.5 h-1.5 rounded-full bg-indigo-500 inline-block mr-1"></span>' : '';

    th += `
      <th class="py-2.5 px-1 border-r ${thBg} font-bold w-[calc((100%-5.5rem)/5)]">
        <div class="text-xs sm:text-sm flex items-center justify-center">${tagDot}${name}</div>
        <div class="text-[11px] font-mono opacity-70 mt-0.5">${d.month}/${d.date}</div>
      </th>
    `;
  });
  th += `</tr>`;
  thead.innerHTML = th;

  // 2. 教師兼課總覽資訊卡
  const canViewOverloadCard = isAdmin || (role === 'teacher' && window.currentUser?.teacherName === target);
  if (window.scheduleViewMode === 'teacher' && roster[target] && canViewOverloadCard) {
    overloadCard.classList.remove('hidden');
    const t = roster[target];
    document.getElementById('cardTeacherName').textContent = `${target} 老師`;
    document.getElementById('cardTeacherTitle').textContent = t.title;
    document.getElementById('cardWorkloadSummary').textContent = `基本授課 ${t.baseHours} 節 ＋ 兼課超鐘點 ${t.overloadHours} 節 ＝ 每週總授課 ${t.baseHours + t.overloadHours} 節`;
    const dMap = {'1':'週一','2':'週二','3':'週三','4':'週四','5':'週五'};
    let bHtml = (t.overloadPeriods || []).map(p => {
      const [day, per] = p.split('-');
      return `<span class="inline-flex items-center text-xs px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 font-bold">⚡ ${dMap[day]||day} 第 ${per} 節</span>`;
    }).join('');
    document.getElementById('cardOverloadPeriodsList').innerHTML = bHtml || '<span class="text-xs text-slate-400">無固定兼課超額</span>';
  } else {
    overloadCard.classList.add('hidden');
  }

  // 3. 課表格網主體（同步蒐集每日卡片供手機單日視圖使用）
  const cellsByDay = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  const dayHasChange = { 1: false, 2: false, 3: false, 4: false, 5: false };

  let tb = '';
  periodsConfig.forEach(per => {
    const pNum = per.period;
    const is0 = pNum === 0;
    const is8 = pNum === 8;

    tb += `
      <tr class="${is0 ? 'bg-amber-50/20' : (is8 ? 'bg-purple-50/20' : 'hover:bg-slate-50/40')}">
        <td class="sticky left-0 z-10 py-2 px-1 border-r border-slate-200 bg-slate-50 text-center align-middle w-20 sm:w-24 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]">
          <div class="text-xs sm:text-sm font-black ${is0 ? 'text-amber-800' : (is8 ? 'text-purple-900' : 'text-slate-800')}">${per.name}</div>
          <div class="text-[10px] text-slate-500 font-mono leading-tight mt-0.5">${per.startTime}</div>
          <div class="text-[10px] text-slate-500 font-mono leading-tight">${per.endTime}</div>
          ${is0 ? '<span class="inline-block mt-0.5 text-[9px] px-1 bg-amber-100 text-amber-800 font-bold rounded">晨光</span>' : ''}
          ${is8 ? '<span class="inline-block mt-0.5 text-[9px] px-1 bg-purple-100 text-purple-800 font-bold rounded">第八節</span>' : ''}
        </td>
    `;

    for (let dayIdx = 1; dayIdx <= 5; dayIdx++) {
      const dateInfo = weekDates[dayIdx - 1];
      const rocDateStr = dateInfo.fullRoc;
      const periodKey = `${dayIdx}-${pNum}`;
      const isOddDay = (dayIdx === 1 || dayIdx === 3 || dayIdx === 5);
      const colBg = isOddDay ? 'bg-white' : 'bg-slate-50/60';

      let cellHtml = '';
      let cellHasChange = false;

      // A. 第 0 節早自習 (左邊紅字「早 自 習」、右邊黑字「班級」)
      if (is0) {
        if (window.scheduleViewMode === 'class') {
          const defaultHomeroom = homeroomMap[target] || '導師';
          const homeroomTask = allTasks.find(t => String(t.date).trim() === rocDateStr && extractClassId(t.classPeriod) === target && (Number(t.homeroomFee) > 0 || String(t.classPeriod).includes('代導')));

          if (homeroomTask) {
            cellHasChange = true;
            cellHtml = `
              <div class="h-full w-full rounded-lg border-2 border-amber-400 bg-amber-50 flex overflow-hidden shadow-2xs">
                <div class="w-1/2 bg-amber-100/80 border-r border-amber-200 flex items-center justify-center px-1">
                  <span class="text-xs sm:text-sm font-black text-rose-600 tracking-wider">早 自 習</span>
                  <span class="text-[9px] px-1 ml-1 bg-amber-200 text-amber-900 font-bold rounded">代導</span>
                </div>
                <div class="w-1/2 bg-white flex items-center justify-center px-1">
                  <span class="text-xs sm:text-sm font-bold text-amber-900 truncate">${homeroomTask.subTeacher}</span>
                </div>
              </div>
            `;
          } else {
            cellHtml = `
              <div class="h-full w-full rounded-lg border border-dashed border-amber-300 bg-amber-50/40 flex overflow-hidden shadow-2xs">
                <div class="w-1/2 bg-amber-50/80 border-r border-amber-200 flex items-center justify-center px-1">
                  <span class="text-xs sm:text-sm font-black text-rose-600 tracking-wider">早 自 習</span>
                </div>
                <div class="w-1/2 bg-white flex items-center justify-center px-1">
                  <span class="text-xs sm:text-sm font-bold text-amber-900 truncate">${defaultHomeroom}</span>
                </div>
              </div>
            `;
          }
        } else {
          // 教師視角
          const isSubHomeroom = allTasks.find(t => String(t.date).trim() === rocDateStr && t.subTeacher === target && (Number(t.homeroomFee) > 0 || String(t.classPeriod).includes('代導')));
          const isOrigHomeroom = allTasks.find(t => String(t.date).trim() === rocDateStr && t.origTeacher === target && (Number(t.homeroomFee) > 0 || String(t.classPeriod).includes('代導')));
          const isHomeroomClass = Object.keys(homeroomMap).find(c => homeroomMap[c] === target);

          if (isSubHomeroom) {
            cellHasChange = true;
            cellHtml = `
              <div class="h-full w-full rounded-lg border-2 border-amber-400 bg-amber-100 flex overflow-hidden shadow-2xs">
                <div class="w-1/2 bg-amber-200/70 border-r border-amber-300 flex items-center justify-center px-1">
                  <span class="text-xs sm:text-sm font-black text-rose-600 tracking-wider">早 自 習</span>
                  <span class="text-[9px] px-1 ml-1 bg-amber-300 text-amber-950 font-bold rounded">代導</span>
                </div>
                <div class="w-1/2 bg-white flex items-center justify-center px-1">
                  <span class="text-xs sm:text-sm font-black text-amber-950 font-mono tracking-wider">${extractClassId(isSubHomeroom.classPeriod)}</span>
                </div>
              </div>
            `;
          } else if (isOrigHomeroom) {
            cellHasChange = true;
            cellHtml = `
              <div class="h-full w-full rounded-lg border border-rose-300 bg-rose-50 flex items-center justify-between px-2 shadow-2xs">
                <span class="text-xs font-bold text-rose-700 line-through">早自習 ${isHomeroomClass || ''}</span>
                <span class="text-[10px] text-rose-700 truncate ml-1">代:${isOrigHomeroom.subTeacher}</span>
              </div>
            `;
          } else if (isHomeroomClass) {
            cellHtml = `
              <div class="h-full w-full rounded-lg border border-slate-300 bg-white flex overflow-hidden shadow-2xs">
                <div class="w-1/2 bg-rose-50/80 border-r border-slate-200 flex items-center justify-center px-1">
                  <span class="text-xs sm:text-sm font-black text-rose-600 tracking-wider">早 自 習</span>
                </div>
                <div class="w-1/2 bg-white flex items-center justify-center px-1">
                  <span class="text-xs sm:text-sm font-black text-slate-800 font-mono tracking-wider">${isHomeroomClass}</span>
                </div>
              </div>
            `;
          } else {
            cellHtml = `<div class="h-full w-full flex items-center justify-center text-slate-300 text-xs">—</div>`;
          }
        }
        cellsByDay[dayIdx].push({ per, html: cellHtml, hasChange: cellHasChange });
        if (cellHasChange) dayHasChange[dayIdx] = true;
        tb += `<td class="p-1 border-r border-slate-200 ${colBg} min-h-[58px] h-16 align-middle text-left relative overflow-hidden">${cellHtml}</td>`;
        continue;
      }

      // B. 第 1 ~ 8 節
      if (window.scheduleViewMode === 'class') {
        const specialEdId = target === '701' ? '學701' : (target === '801' ? '學801' : null);
        const baseClass = baselineMatrix.find(b => b.classId === target && b.day === dayIdx && b.period === pNum);
        const specialClass = specialEdId ? baselineMatrix.find(b => b.classId === specialEdId && b.day === dayIdx && b.period === pNum) : null;
        
        // 代課檢索 (同時檢索原班與特教抽離班 學701/學801)
        const classTask = allTasks.find(t => String(t.date).trim() === rocDateStr && extractPeriodNum(t.period, t.classPeriod) === pNum && extractClassId(t.classPeriod) === target);
        const specialClassTask = specialEdId ? allTasks.find(t => String(t.date).trim() === rocDateStr && extractPeriodNum(t.period, t.classPeriod) === pNum && extractClassId(t.classPeriod) === specialEdId) : null;

        // 班級調課檢索：檢核當天此班此節是否有調入課堂
        let swapInClass = null;
        for (const s of allSwaps) {
          if (s.status === '已作廢') continue;
          if (String(s.origDate).trim() === rocDateStr && Number(s.origPeriod) === pNum && extractClassId(cleanCourseName(s.origClassSubject)) === target) {
            swapInClass = {
              course: cleanCourseName(s.targetClassSubject),
              teacher: s.targetTeacher,
              tag: '調'
            };
            break;
          }
          if (String(s.targetDate).trim() === rocDateStr && Number(s.targetPeriod) === pNum && extractClassId(cleanCourseName(s.targetClassSubject)) === target) {
            swapInClass = {
              course: cleanCourseName(s.origClassSubject),
              teacher: s.origTeacher,
              tag: '調'
            };
            break;
          }
        }

        // 課表公開隱私保護：僅「公假／一般專案(公假)」標註「公代」，其餘（身心調適假、病假、特殊專案、其它）一律中性顯示「代」且統一綠色，絕不洩露假別與事由
        const buildLeaveBadgeCfg = (taskObj) => {
          const normalized = typeof normalizeLeaveType === 'function'
            ? normalizeLeaveType(taskObj.feeType, taskObj.reason)
            : String(taskObj.feeType || '');
          const isPublicOfficial = (normalized === '公假' || normalized === '一般專案(公假)');
          const neutralStyle = {
            scheduleWrapClass: 'border-emerald-300 bg-emerald-50',
            scheduleLeftClass: 'bg-emerald-100/80 border-r border-emerald-200 text-emerald-950',
            scheduleTagClass: 'bg-emerald-200 text-emerald-900',
            scheduleRightTextClass: 'text-emerald-900'
          };
          const sTag = isPublicOfficial ? '公代' : '代';
          const safeTitle = isPublicOfficial
            ? `【公假代課】${taskObj.subTeacher} 代 ${taskObj.origTeacher || ''}`
            : `【課務代課】${taskObj.subTeacher} 代 ${taskObj.origTeacher || ''}`;
          return { cfg: neutralStyle, sTag, safeTitle };
        };

        if (baseClass && specialClass) {
          // 同時有原班課堂 ＋ 特教抽離課堂：左右分卡獨立支援原班代課/調課與特教抽離代課
          let leftCardHtml = `
            <div class="rounded-md border border-slate-300 bg-white flex overflow-hidden shadow-2xs">
              <div class="w-1/2 bg-indigo-50/80 border-r border-slate-200 flex items-center justify-center px-1">
                <span class="text-xs font-black text-indigo-950 text-center leading-tight truncate">${baseClass.subject}</span>
              </div>
              <div class="w-1/2 bg-white flex items-center justify-center px-1">
                <span class="text-xs font-bold text-slate-700 text-center truncate">${baseClass.teacher}</span>
              </div>
            </div>`;
          if (classTask) {
            const { cfg, sTag, safeTitle } = buildLeaveBadgeCfg(classTask);
            leftCardHtml = `
              <div class="rounded-md border ${cfg.scheduleWrapClass} flex overflow-hidden shadow-2xs" title="${safeTitle}">
                <div class="w-1/2 ${cfg.scheduleLeftClass} flex items-center justify-center px-1 truncate">
                  <span class="text-[11px] font-black truncate">${cleanCourseName(classTask.subject) || baseClass.subject}</span>
                  <span class="text-[8px] px-0.5 ml-0.5 rounded ${cfg.scheduleTagClass} font-extrabold flex-shrink-0">${sTag}</span>
                </div>
                <div class="w-1/2 bg-white flex items-center justify-center px-1">
                  <span class="text-[11px] font-bold ${cfg.scheduleRightTextClass} truncate">${classTask.subTeacher}(代)</span>
                </div>
              </div>`;
          } else if (swapInClass) {
            leftCardHtml = `
              <div class="rounded-md border-2 border-indigo-500 bg-indigo-50 flex overflow-hidden shadow-2xs">
                <div class="w-1/2 bg-indigo-100/80 border-r border-indigo-200 flex items-center justify-center px-1 truncate">
                  <span class="text-[11px] font-black text-indigo-950 truncate">${swapInClass.course}</span>
                  <span class="text-[8px] px-0.5 ml-0.5 rounded bg-indigo-200 text-indigo-900 font-extrabold flex-shrink-0">調</span>
                </div>
                <div class="w-1/2 bg-white flex items-center justify-center px-1">
                  <span class="text-[11px] font-bold text-indigo-900 truncate">${swapInClass.teacher}(調)</span>
                </div>
              </div>`;
          }

          let rightCardHtml = `
            <div class="rounded-md border border-purple-300 bg-purple-50/90 flex overflow-hidden relative shadow-2xs">
              <span class="absolute top-0 right-1 text-[10px] font-black text-rose-600 leading-none">抽</span>
              <div class="w-1/2 bg-purple-100/70 border-r border-purple-200 flex items-center justify-center px-1">
                <span class="text-xs font-black text-purple-950 text-center leading-tight truncate">${specialClass.subject}</span>
              </div>
              <div class="w-1/2 bg-white flex items-center justify-center px-1">
                <span class="text-xs font-bold text-purple-900 text-center truncate">${specialClass.teacher}</span>
              </div>
            </div>`;
          if (specialClassTask) {
            const { cfg, sTag, safeTitle } = buildLeaveBadgeCfg(specialClassTask);
            rightCardHtml = `
              <div class="rounded-md border-2 ${cfg.scheduleWrapClass} flex overflow-hidden relative shadow-2xs" title="特教抽離・${safeTitle}">
                <span class="absolute top-0 right-1 text-[10px] font-black text-rose-600 leading-none">抽</span>
                <div class="w-1/2 ${cfg.scheduleLeftClass} flex items-center justify-center px-1 truncate">
                  <span class="text-[11px] font-black truncate">${cleanCourseName(specialClassTask.subject) || specialClass.subject}</span>
                  <span class="text-[8px] px-0.5 ml-0.5 rounded ${cfg.scheduleTagClass} font-extrabold flex-shrink-0">${sTag}</span>
                </div>
                <div class="w-1/2 bg-white flex items-center justify-center px-1">
                  <span class="text-[11px] font-bold ${cfg.scheduleRightTextClass} truncate">${specialClassTask.subTeacher}(代)</span>
                </div>
              </div>`;
          }

          if (classTask || swapInClass || specialClassTask) cellHasChange = true;
          cellHtml = `<div class="grid grid-cols-2 gap-1 h-full w-full">${leftCardHtml}${rightCardHtml}</div>`;
        } else if (classTask) {
          cellHasChange = true;
          const { cfg, sTag, safeTitle } = buildLeaveBadgeCfg(classTask);
          cellHtml = `
            <div class="h-full w-full rounded-lg border ${cfg.scheduleWrapClass} flex overflow-hidden shadow-2xs" title="${safeTitle}">
              <div class="w-1/2 ${cfg.scheduleLeftClass} flex items-center justify-center px-1.5 truncate">
                <span class="text-xs sm:text-sm font-black truncate">${cleanCourseName(classTask.subject) || baseClass?.subject || '代課'}</span>
                <span class="text-[9px] px-1 ml-1 rounded ${cfg.scheduleTagClass} font-extrabold flex-shrink-0">${sTag}</span>
              </div>
              <div class="w-1/2 bg-white flex items-center justify-center px-1.5">
                <span class="text-xs sm:text-sm font-bold ${cfg.scheduleRightTextClass} truncate">${classTask.subTeacher} (代)</span>
              </div>
            </div>
          `;
        } else if (swapInClass) {
          cellHasChange = true;
          // 班級調課呈現
          cellHtml = `
            <div class="h-full w-full rounded-lg border-2 border-indigo-500 bg-indigo-50 flex overflow-hidden shadow-2xs">
              <div class="w-1/2 bg-indigo-100/80 border-r border-indigo-200 flex items-center justify-center px-1.5 truncate">
                <span class="text-xs sm:text-sm font-black text-indigo-950 truncate">${swapInClass.course}</span>
                <span class="text-[9px] px-1 ml-1 rounded bg-indigo-200 text-indigo-900 font-extrabold flex-shrink-0">調</span>
              </div>
              <div class="w-1/2 bg-white flex items-center justify-center px-1.5">
                <span class="text-xs sm:text-sm font-bold text-indigo-900 truncate">${swapInClass.teacher} (調)</span>
              </div>
            </div>
          `;
        } else if (baseClass) {
          // 一般單一常態課
          cellHtml = `
            <div class="h-full w-full rounded-lg border border-slate-200/90 bg-white hover:border-indigo-400 hover:shadow-2xs transition flex overflow-hidden shadow-2xs">
              <div class="w-1/2 bg-indigo-50/70 border-r border-slate-200 flex items-center justify-center px-2">
                <span class="text-xs sm:text-sm font-black text-indigo-950 tracking-wide truncate">${baseClass.subject}</span>
              </div>
              <div class="w-1/2 bg-white flex items-center justify-center px-2">
                <span class="text-xs sm:text-sm font-bold text-slate-700 truncate">${baseClass.teacher}</span>
              </div>
            </div>
          `;
        } else {
          cellHtml = `<div class="h-full w-full flex items-center justify-center text-slate-300 text-xs">—</div>`;
        }
      } else {
        // 教師個人視角
        const baseClass = baselineMatrix.find(b => b.teacher === target && b.day === dayIdx && b.period === pNum);
        
        // 代課判斷
        const subbingTask = allTasks.find(t => String(t.date).trim() === rocDateStr && extractPeriodNum(t.period, t.classPeriod) === pNum && t.subTeacher === target);
        const absentTask = allTasks.find(t => String(t.date).trim() === rocDateStr && extractPeriodNum(t.period, t.classPeriod) === pNum && t.origTeacher === target);
        
        // 調課雙向全面判定 (徹底杜絕「協同」字眼)
        let swapOutInfo = null;
        let swapInInfo = null;

        for (const s of allSwaps) {
          if (s.status === '已作廢') continue;

          // 狀況 1：當前教師是 origTeacher
          if (s.origTeacher === target) {
            if (String(s.origDate).trim() === rocDateStr && Number(s.origPeriod) === pNum) {
              swapOutInfo = {
                course: cleanCourseName(s.origClassSubject),
                partner: s.targetTeacher,
                movedTo: `${s.targetDate} 第${s.targetPeriod}節`
              };
              break;
            }
            if (String(s.targetDate).trim() === rocDateStr && Number(s.targetPeriod) === pNum) {
              swapInInfo = {
                course: cleanCourseName(s.origClassSubject),
                partner: s.targetTeacher
              };
              break;
            }
          }

          // 狀況 2：當前教師是 targetTeacher (調課教師)
          if (s.targetTeacher === target) {
            if (String(s.targetDate).trim() === rocDateStr && Number(s.targetPeriod) === pNum) {
              swapOutInfo = {
                course: cleanCourseName(s.targetClassSubject),
                partner: s.origTeacher,
                movedTo: `${s.origDate} 第${s.origPeriod}節`
              };
              break;
            }
            if (String(s.origDate).trim() === rocDateStr && Number(s.origPeriod) === pNum) {
              swapInInfo = {
                course: cleanCourseName(s.targetClassSubject) || cleanCourseName(s.origClassSubject),
                partner: s.origTeacher
              };
              break;
            }
          }
        }

        if (subbingTask) {
          cellHasChange = true;
          // 代他人之課（隱私保護：僅公假顯示「公代」，身心／病假／其它一律中性顯示「代」且統一綠色，不揭露假別與事由）
          const normType = typeof normalizeLeaveType === 'function'
            ? normalizeLeaveType(subbingTask.feeType, subbingTask.reason)
            : String(subbingTask.feeType || '');
          const isPublicOfficial = (normType === '公假' || normType === '一般專案(公假)');
          const shortTag = isPublicOfficial ? '公代' : '代';
          const safeTip = isPublicOfficial
            ? `【公假代課】代 ${subbingTask.origTeacher || ''}`
            : `【課務代課】代 ${subbingTask.origTeacher || ''}`;
          cellHtml = `
            <div class="h-full w-full rounded-lg border-2 border-emerald-500 bg-emerald-100/90 flex overflow-hidden shadow-2xs" title="${safeTip}">
              <div class="w-1/2 bg-emerald-200/70 border-r border-emerald-300 text-emerald-950 flex items-center justify-center px-1.5 truncate">
                <span class="text-xs sm:text-sm font-black truncate">${cleanCourseName(subbingTask.subject) || '代課'}</span>
                <span class="text-[9px] px-1 ml-1 rounded bg-emerald-300 text-emerald-950 font-black flex-shrink-0">${shortTag}</span>
              </div>
              <div class="w-1/2 bg-white flex items-center justify-center px-1.5">
                <span class="text-xs sm:text-sm font-bold text-emerald-900 truncate">${extractClassId(subbingTask.classPeriod)} (代:${subbingTask.origTeacher})</span>
              </div>
            </div>
          `;
        } else if (absentTask) {
          cellHasChange = true;
          // 自己課被他人代
          cellHtml = `
            <div class="h-full w-full rounded-lg border-2 border-dashed border-amber-400 bg-amber-50 flex items-center justify-between px-2.5 shadow-2xs">
              <span class="text-xs font-bold text-amber-900 line-through truncate">${baseClass ? (baseClass.classId + ' ' + baseClass.subject) : '原排課'}</span>
              <span class="text-xs font-bold text-amber-900 truncate ml-2">由 ${absentTask.subTeacher} 代</span>
            </div>
          `;
        } else if (swapOutInfo) {
          cellHasChange = true;
          // 調出課堂 (原課移至他處)
          cellHtml = `
            <div class="h-full w-full rounded-lg border border-slate-300 bg-slate-100 flex items-center justify-between px-2.5 opacity-75 shadow-2xs">
              <span class="text-xs font-bold text-slate-500 line-through truncate">${swapOutInfo.course}</span>
              <span class="text-[11px] text-indigo-700 font-semibold truncate ml-1">移至 ${swapOutInfo.movedTo} (調:${swapOutInfo.partner})</span>
            </div>
          `;
        } else if (swapInInfo) {
          cellHasChange = true;
          // 調入課堂 (正名為「調: 教師姓名」，徹底移除「協同」)
          cellHtml = `
            <div class="h-full w-full rounded-lg border-2 border-indigo-500 bg-indigo-100 flex items-center justify-between px-2.5 shadow-2xs">
              <span class="text-xs sm:text-sm font-black text-indigo-950 truncate">${swapInInfo.course}</span>
              <span class="text-xs font-bold text-indigo-900 truncate ml-2">調入 (調:${swapInInfo.partner})</span>
            </div>
          `;
        } else if (baseClass) {
          // 常態排定課
          const isOverload = (roster[target]?.overloadPeriods || []).includes(periodKey);
          cellHtml = `
            <div class="h-full w-full rounded-lg border border-slate-200/90 bg-white hover:border-indigo-400 hover:shadow-2xs transition flex overflow-hidden shadow-2xs">
              <div class="w-1/2 bg-indigo-50/70 border-r border-slate-200 flex items-center justify-center px-2 truncate">
                <span class="text-xs sm:text-sm font-black text-indigo-950 tracking-wide truncate">${baseClass.subject}</span>
                ${(isAdmin && (isOverload || baseClass.isOvertime)) ? '<span class="inline-flex items-center px-1 py-0.2 ml-1 rounded text-[9px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 flex-shrink-0">⚡兼</span>' : ''}
              </div>
              <div class="w-1/2 bg-white flex items-center justify-center px-2">
                <span class="text-xs sm:text-sm font-bold text-slate-700 truncate">${baseClass.classId} 班</span>
              </div>
            </div>
          `;
        } else {
          cellHtml = `<div class="h-full w-full flex items-center justify-center text-slate-300 text-xs">—</div>`;
        }
      }

      cellsByDay[dayIdx].push({ per, html: cellHtml, hasChange: cellHasChange });
      if (cellHasChange) dayHasChange[dayIdx] = true;
      tb += `<td class="p-1 border-r border-slate-200 ${colBg} min-h-[58px] h-16 align-middle text-left relative overflow-hidden">${cellHtml}</td>`;
    }
    tb += `</tr>`;
  });

  tbody.innerHTML = tb;
  window._lastScheduleMobileData = { weekDates, wNames, cellsByDay, dayHasChange };
  renderMobileScheduleView();
}

// ==========================================
// 手機版專屬：單日卡片課表 ＆ 全週橫捲切換引擎
// ==========================================
function setMobileScheduleLayout(mode) {
  window.mobileScheduleLayout = (mode === 'week') ? 'week' : 'day';
  renderMobileScheduleView();
}

function selectMobileScheduleDay(dayIdx) {
  const n = parseInt(dayIdx, 10);
  if (n >= 1 && n <= 5) {
    window.mobileSelectedDay = n;
    renderMobileScheduleView();
  }
}

function renderMobileScheduleView() {
  const dayBar = document.getElementById('scheduleMobileDayBar');
  const dayCards = document.getElementById('scheduleMobileDayCards');
  const desktopWrap = document.getElementById('scheduleDesktopWrapper');
  const dayBtn = document.getElementById('mobileLayoutDayBtn');
  const weekBtn = document.getElementById('mobileLayoutWeekBtn');
  const hintEl = document.getElementById('mobileScheduleHint');

  const isWeekMode = window.mobileScheduleLayout === 'week';

  if (dayBtn && weekBtn) {
    dayBtn.className = !isWeekMode
      ? 'px-2.5 py-1 rounded-md bg-white shadow-xs text-indigo-700 font-bold transition cursor-pointer'
      : 'px-2.5 py-1 rounded-md text-slate-500 font-semibold transition cursor-pointer';
    weekBtn.className = isWeekMode
      ? 'px-2.5 py-1 rounded-md bg-white shadow-xs text-indigo-700 font-bold transition cursor-pointer'
      : 'px-2.5 py-1 rounded-md text-slate-500 font-semibold transition cursor-pointer';
  }

  if (hintEl) {
    hintEl.textContent = isWeekMode ? '左右滑動檢視全週（左側節次固定）' : '點選星期查看當日課表';
  }

  if (desktopWrap) {
    if (isWeekMode) {
      desktopWrap.classList.remove('hidden');
      desktopWrap.classList.add('block');
    } else {
      desktopWrap.classList.add('hidden');
      desktopWrap.classList.remove('block');
    }
  }

  if (dayBar) dayBar.classList.toggle('hidden', isWeekMode);
  if (dayCards) dayCards.classList.toggle('hidden', isWeekMode);

  if (isWeekMode || !window._lastScheduleMobileData) return;

  const { weekDates, wNames, cellsByDay, dayHasChange } = window._lastScheduleMobileData;
  const selDay = (window.mobileSelectedDay >= 1 && window.mobileSelectedDay <= 5) ? window.mobileSelectedDay : 1;

  if (dayBar) {
    dayBar.innerHTML = wNames.map((name, idx) => {
      const dNum = idx + 1;
      const dObj = weekDates[idx];
      const active = dNum === selDay;
      const changed = dayHasChange[dNum];
      return `
        <button type="button" onclick="selectMobileScheduleDay(${dNum})"
          class="relative py-2 px-1 rounded-xl border text-center transition cursor-pointer ${
            active
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }">
          ${changed ? `<span class="absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${active ? 'bg-amber-300' : 'bg-emerald-500'}" title="本日有代課或調課異動"></span>` : ''}
          <div class="text-xs font-black leading-tight">${name}</div>
          <div class="text-[10px] font-mono mt-0.5 ${active ? 'text-indigo-100' : 'text-slate-400'}">${dObj ? `${dObj.month}/${dObj.date}` : ''}</div>
        </button>
      `;
    }).join('');
  }

  if (dayCards) {
    const dayItems = cellsByDay[selDay] || [];
    let html = '';
    dayItems.forEach(item => {
      const p = item.per;
      const is0 = p.period === 0;
      const is8 = p.period === 8;

      if (p.period === 5) {
        html += `
          <div class="flex items-center gap-2 py-1 px-2 text-[11px] font-bold text-slate-400">
            <div class="flex-1 h-px bg-slate-200"></div>
            <span>🍱 12:00 ～ 13:15 午休</span>
            <div class="flex-1 h-px bg-slate-200"></div>
          </div>
        `;
      }

      html += `
        <div class="bg-white rounded-xl border ${item.hasChange ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200'} p-2 flex items-stretch gap-2 shadow-2xs">
          <div class="w-[72px] flex-shrink-0 rounded-lg ${is0 ? 'bg-amber-50 border border-amber-200/70' : (is8 ? 'bg-purple-50 border border-purple-200/70' : 'bg-slate-50 border border-slate-200/70')} px-1.5 py-1.5 flex flex-col items-center justify-center text-center">
            <div class="text-xs font-black leading-tight ${is0 ? 'text-amber-800' : (is8 ? 'text-purple-900' : 'text-slate-800')}">${p.name}</div>
            <div class="text-[10px] font-mono text-slate-500 leading-tight mt-0.5">${p.startTime}</div>
            <div class="text-[10px] font-mono text-slate-400 leading-tight">${p.endTime}</div>
          </div>
          <div class="flex-1 min-w-0 min-h-[54px] flex items-stretch">
            ${item.html}
          </div>
        </div>
      `;
    });
    dayCards.innerHTML = html;
  }
}

window.cleanCourseName = cleanCourseName;
window.initAcademicWeek = initAcademicWeek;
window.getWeekDates = getWeekDates;
window.populateWeekSelect = populateWeekSelect;
window.onWeekSelectChange = onWeekSelectChange;
window.navigateWeek = navigateWeek;
window.goToCurrentWeek = goToCurrentWeek;
window.setViewMode = setViewMode;
window.renderScheduleGrid = renderScheduleGrid;
window.initScheduleTargetSelect = initScheduleTargetSelect;
window.setMobileScheduleLayout = setMobileScheduleLayout;
window.selectMobileScheduleDay = selectMobileScheduleDay;
window.renderMobileScheduleView = renderMobileScheduleView;