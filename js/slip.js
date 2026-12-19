/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 模組 4 子頁面：代調課單產製引擎（勾選排代／互調課 → 純淨公文版 B5/A4 直式列印）
 *
 * 設計規範：
 * 1. 作息時間：採用本校現行作息時間（07:30 早自習、08:30 第1節 ~ 16:10 第8節，午休 12:00~13:15）
 * 2. 格內格式（寫法 A）：
 *    - 上格（科目列）：科目（粗體）＋ 原：原上課老師
 *    - 下格（任課班級列）：班級（粗體）＋ 代：代課老師（互調課顯示 改：對調接課老師）
 * 3. 版面：純淨無插圖公文版，完整還原校內「代調課單」雙線外框與左側直書結構
 * 4. 隱私規範：嚴格隱藏假別（如身心調適假、病假等）與請假事由
 */

window.module4SubTab = 'matrix';
window.slipSelectedIds = new Set();
window.slipLastWeekKey = null;

// ==========================================
// 0. 教師 3D 完全擬真玩偶對照表（優先採用 doll-kit/doll-assets.js 去背 3D 全身公仔，備援 Mii人偶/）
// ==========================================
const FEISHA_DOLL_NAME_ALIAS = {
  '林㞽鋌': '林峸鋌',
  '施銘權': '銘權',
  '林秋霞': '秋霞',
  '蔡芷儀': '芷儀',
  '陳文鈴': '文鈴',
  '蔡麗昭': '麗昭'
};

const FEISHA_MII_FALLBACK_FILE_MAP = {
  '阮建安': '阮建安.jpeg',
  '吳俊德': '吳俊德.jpeg',
  '吳靜瑜': '吳靜瑜.jpeg',
  '張碧菁': '張碧菁.jpeg',
  '陳文鈴': '文鈴.jpeg',
  '文鈴': '文鈴.jpeg',
  '曹采毓': '曹采毓.jpeg',
  '李妤婕': '李妤婕.jpeg',
  '李貞慧': '李貞慧.jpeg',
  '林㞽鋌': '林峸鋌.jpeg',
  '林峸鋌': '林峸鋌.jpeg',
  '林秋霞': '秋霞.jpeg',
  '秋霞': '秋霞.jpeg',
  '楊惠茹': '楊惠茹.jpeg',
  '蔡芷儀': '芷儀.jpeg',
  '芷儀': '芷儀.jpeg',
  '范霈穎': '范霈穎.jpeg',
  '蔡世纓': '蔡世纓.jpeg',
  '蔡明振': '蔡明振.jpeg',
  '鄭宇涵': '鄭宇涵.jpeg',
  '施銘權': '銘權.jpeg',
  '銘權': '銘權.jpeg',
  '陳昭龍': '陳昭龍.jpeg',
  '蔡麗昭': '麗昭.jpeg',
  '麗昭': '麗昭.jpeg',
  '阿隆': '阿隆.jpeg',
  '雅萍': '雅萍.jpeg'
};

function resolveTeacherMiiUrl(teacherName) {
  const clean = String(teacherName || '')
    .replace(/\(.*?\)/g, '')
    .replace(/老師/g, '')
    .trim();
  if (!clean) return null;

  // 1. 優先從 doll-kit/doll-assets.js 取得 3D 完全擬真去背全身玩偶 (full3d)
  const dollList = window.DollAssets && Array.isArray(window.DollAssets.dolls)
    ? window.DollAssets.dolls
    : [];
  if (dollList.length > 0) {
    const candidates = [clean];
    if (FEISHA_DOLL_NAME_ALIAS[clean]) candidates.push(FEISHA_DOLL_NAME_ALIAS[clean]);
    if (clean.length >= 2) candidates.push(clean.slice(-2));

    for (let i = 0; i < candidates.length; i++) {
      const targetName = candidates[i];
      const matched = dollList.find(d => d && d.name === targetName && d.full3d);
      if (matched && matched.full3d) {
        return matched.full3d;
      }
    }
  }

  // 2. 備援：若 doll-assets.js 尚未載入完成，回退至 Mii人偶/ 圖檔
  let filename = FEISHA_MII_FALLBACK_FILE_MAP[clean];
  if (!filename && clean.length >= 2) {
    filename = FEISHA_MII_FALLBACK_FILE_MAP[clean.slice(-2)];
  }
  if (!filename) return null;
  return encodeURI(`Mii人偶/${filename}`);
}

function collectSheetMiiDolls(slots) {
  const seen = new Set();
  const dolls = [];
  const tryAdd = (name) => {
    const clean = String(name || '').trim();
    if (!clean || clean === '未指定' || clean.startsWith('調至') || seen.has(clean)) return;
    seen.add(clean);
    const src = resolveTeacherMiiUrl(clean);
    if (src) dolls.push({ name: clean, src });
  };
  (slots || []).forEach(sl => {
    tryAdd(sl.origTeacher);
    if (!sl.isShiftOut) tryAdd(sl.actingTeacher);
  });
  return dolls;
}

// ==========================================
// 1. 模組 4 子頁籤切換
// ==========================================
function switchModule4SubTab(tabName) {
  window.module4SubTab = (tabName === 'slip') ? 'slip' : 'matrix';

  const panelMatrix = document.getElementById('mod4-panel-matrix');
  const panelSlip = document.getElementById('mod4-panel-slip');
  const btnMatrix = document.getElementById('subtab-mod4-matrix');
  const btnSlip = document.getElementById('subtab-mod4-slip');

  const activeCls = 'px-4 py-2 rounded-xl font-bold text-xs bg-indigo-600 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5';
  const inactiveCls = 'px-4 py-2 rounded-xl font-semibold text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer flex items-center gap-1.5';

  if (window.module4SubTab === 'slip') {
    if (panelMatrix) panelMatrix.classList.add('hidden');
    if (panelSlip) panelSlip.classList.remove('hidden');
    if (btnMatrix) btnMatrix.className = inactiveCls;
    if (btnSlip) btnSlip.className = activeCls;
    renderSlipBuilder();
  } else {
    if (panelMatrix) panelMatrix.classList.remove('hidden');
    if (panelSlip) panelSlip.classList.add('hidden');
    if (btnMatrix) btnMatrix.className = activeCls;
    if (btnSlip) btnSlip.className = inactiveCls;
  }
}

// ==========================================
// 2. 輔助工具（日期、科目補齊、課表清洗）
// ==========================================
function slipEscapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slipNormalizeRocDate(dateStr) {
  let clean = String(dateStr || '').replace(/[^0-9]/g, '').trim();
  if (clean.length === 6) clean = '0' + clean;
  return clean;
}

function slipParseRocMonthDay(rocStr) {
  const clean = slipNormalizeRocDate(rocStr);
  if (clean.length !== 7) return null;
  return {
    rocYear: parseInt(clean.slice(0, 3), 10),
    month: parseInt(clean.slice(3, 5), 10),
    day: parseInt(clean.slice(5, 7), 10)
  };
}

function slipFormatShortRocDate(rocStr) {
  const md = slipParseRocMonthDay(rocStr);
  if (!md) return String(rocStr || '');
  return `${md.month}/${md.day}`;
}

function slipGetCurrentPeriods() {
  const defaults = [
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
  const src = Array.isArray(window.FEISHA_PERIODS) && window.FEISHA_PERIODS.length >= 9
    ? window.FEISHA_PERIODS
    : defaults;
  const map = {};
  src.forEach(p => { map[Number(p.period)] = p; });
  return defaults.map(d => map[d.period] || d);
}

function slipLookupBaselineSubject(classId, dayOfWeek, periodNum, origTeacher) {
  const baseline = window.BASELINE_SCHEDULE_MATRIX || [];
  const cid = String(classId || '').trim();
  const p = Number(periodNum);
  const d = Number(dayOfWeek);

  if (cid && d >= 1 && d <= 5 && p >= 1 && p <= 8) {
    const exact = baseline.find(b =>
      String(b.classId).trim() === cid &&
      Number(b.day) === d &&
      Number(b.period) === p &&
      (!origTeacher || String(b.teacher).trim() === String(origTeacher).trim())
    );
    if (exact && exact.subject) return String(exact.subject).trim();

    const byClass = baseline.find(b =>
      String(b.classId).trim() === cid &&
      Number(b.day) === d &&
      Number(b.period) === p
    );
    if (byClass && byClass.subject) return String(byClass.subject).trim();
  }

  if (origTeacher && d >= 1 && d <= 5 && p >= 1 && p <= 8) {
    const byTeacher = baseline.find(b =>
      String(b.teacher).trim() === String(origTeacher).trim() &&
      Number(b.day) === d &&
      Number(b.period) === p
    );
    if (byTeacher && byTeacher.subject) return String(byTeacher.subject).trim();
  }

  return '';
}

function slipParseClassAndSubject(rawText) {
  const cleaned = typeof matrixCleanCourseName === 'function'
    ? matrixCleanCourseName(rawText)
    : String(rawText || '').trim();
  if (!cleaned) return { classId: '', subject: '' };
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return { classId: parts[0], subject: parts.slice(1).join(' ') };
  }
  if (/^\d{3}|^學\d{3}/.test(parts[0])) {
    return { classId: parts[0], subject: '' };
  }
  return { classId: '', subject: parts[0] };
}

function slipFindHomeroomClass(teacherName) {
  const hrMap = window.FEISHA_HOMEROOM_MAP || {};
  return Object.keys(hrMap).find(cls => hrMap[cls] === teacherName) || '';
}

// ==========================================
// 3. 彙整本週可勾選紀錄（含實務排代、代導與同仁互調課）
// ==========================================
function collectWeeklySlipItems(weekNum) {
  const weekDates = typeof matrixGetWeekDates === 'function' ? matrixGetWeekDates(weekNum) : [];
  if (!weekDates || weekDates.length === 0) return { weekDates: [], items: [] };

  const rocToDay = {};
  weekDates.forEach(d => { rocToDay[d.fullRoc] = d; });
  const dayNames = ['', '週一', '週二', '週三', '週四', '週五'];

  const includeSwaps = document.getElementById('slipIncludeSwapsCheck')
    ? document.getElementById('slipIncludeSwapsCheck').checked
    : true;

  const items = [];

  // A. 本週實務排代與代導 (window.appData.tasks)
  const allTasks = window.appData?.tasks || [];
  allTasks.forEach((t, idx) => {
    const roc = slipNormalizeRocDate(t.date);
    const dayObj = rocToDay[roc];
    if (!dayObj) return;

    const isHr = Number(t.homeroomFee) > 0 ||
      String(t.classPeriod || '').includes('代導') ||
      String(t.classId || '').trim() === '代導';

    let classId = String(t.classId || '').trim();
    let period = Number(t.period) || 0;
    if ((!classId || !period) && t.classPeriod && String(t.classPeriod).includes('/')) {
      const parts = String(t.classPeriod).split('/');
      if (!classId) classId = String(parts[0] || '').trim();
      if (!period) period = Number(parts[1]) || 0;
    }

    const origTeacher = String(t.origTeacher || '').trim();
    const subTeacher = String(t.subTeacher || '').trim();

    if (isHr) {
      const hrClass = slipFindHomeroomClass(origTeacher) || (classId !== '代導' ? classId : '') || '導師';
      items.push({
        uid: `task:${t.id || idx}`,
        kind: 'homeroom',
        isMock: false,
        origTeacher: origTeacher || '未指定',
        subTeacher: subTeacher || '未指定',
        summaryDate: `${dayNames[dayObj.day]} (${dayObj.month}/${dayObj.date}) 早自習／全日代導`,
        summaryCourse: `${hrClass} 代理導師`,
        sortKey: `${roc}_00_${idx}`,
        slots: [
          {
            rocDate: roc,
            day: dayObj.day,
            period: 0,
            classId: hrClass,
            subject: '代理導師',
            origTeacher: origTeacher || '未指定',
            actingTeacher: subTeacher || '未指定',
            kind: 'homeroom',
            note: ''
          }
        ]
      });
    } else {
      const safePeriod = period >= 1 && period <= 8 ? period : 1;
      let subject = String(t.subject || '').trim();
      if (!subject || subject === '代課') {
        subject = slipLookupBaselineSubject(classId, dayObj.day, safePeriod, origTeacher) || '代課';
      }
      items.push({
        uid: `task:${t.id || idx}`,
        kind: 'sub',
        isMock: false,
        origTeacher: origTeacher || '未指定',
        subTeacher: subTeacher || '未指定',
        summaryDate: `${dayNames[dayObj.day]} (${dayObj.month}/${dayObj.date}) 第 ${safePeriod} 節`,
        summaryCourse: `${classId || '班級'} ${subject}`.trim(),
        sortKey: `${roc}_${String(safePeriod).padStart(2, '0')}_${idx}`,
        slots: [
          {
            rocDate: roc,
            day: dayObj.day,
            period: safePeriod,
            classId: classId || '',
            subject: subject,
            origTeacher: origTeacher || '未指定',
            actingTeacher: subTeacher || '未指定',
            kind: 'sub',
            note: ''
          }
        ]
      });
    }
  });

  // B. 本週實務互調課 (window.appData.swaps)
  if (includeSwaps) {
    const allSwaps = window.appData?.swaps || [];
    allSwaps.forEach((s, idx) => {
      if (String(s.status || '').trim() === '已作廢') return;
      const origRoc = slipNormalizeRocDate(s.origDate);
      const targetRoc = slipNormalizeRocDate(s.targetDate);
      const origDayObj = rocToDay[origRoc];
      const targetDayObj = rocToDay[targetRoc];
      if (!origDayObj && !targetDayObj) return;

      const origTeacher = String(s.origTeacher || '').trim();
      const targetTeacher = String(s.targetTeacher || '').trim();
      const origPeriod = Number(s.origPeriod) || 1;
      const targetPeriod = Number(s.targetPeriod) || 1;

      const origParsed = slipParseClassAndSubject(s.origClassSubject);
      const targetRaw = String(s.targetClassSubject || '');
      const isEmptyShift = targetRaw.includes('空堂') || targetRaw.includes('無課') || !targetTeacher || targetTeacher === origTeacher;
      const targetParsed = slipParseClassAndSubject(targetRaw);

      const slots = [];
      if (origDayObj) {
        let subj1 = origParsed.subject || slipLookupBaselineSubject(origParsed.classId, origDayObj.day, origPeriod, origTeacher) || '調課';
        if (isEmptyShift) {
          slots.push({
            rocDate: origRoc,
            day: origDayObj.day,
            period: origPeriod,
            classId: origParsed.classId,
            subject: `${subj1}(移出)`,
            origTeacher: origTeacher,
            actingTeacher: `調至${slipFormatShortRocDate(targetRoc)}第${targetPeriod}節`,
            kind: 'swap',
            isShiftOut: true,
            note: ''
          });
        } else {
          slots.push({
            rocDate: origRoc,
            day: origDayObj.day,
            period: origPeriod,
            classId: origParsed.classId,
            subject: subj1,
            origTeacher: origTeacher,
            actingTeacher: targetTeacher,
            kind: 'swap',
            note: !targetDayObj ? `↔ ${slipFormatShortRocDate(targetRoc)} 第${targetPeriod}節` : ''
          });
        }
      }

      if (targetDayObj) {
        if (isEmptyShift) {
          let subjMove = origParsed.subject || '調課';
          slots.push({
            rocDate: targetRoc,
            day: targetDayObj.day,
            period: targetPeriod,
            classId: origParsed.classId,
            subject: `${subjMove}(移入)`,
            origTeacher: origTeacher,
            actingTeacher: origTeacher,
            kind: 'swap',
            note: `原 ${slipFormatShortRocDate(origRoc)} 第${origPeriod}節`
          });
        } else {
          let subj2 = targetParsed.subject || slipLookupBaselineSubject(targetParsed.classId || origParsed.classId, targetDayObj.day, targetPeriod, targetTeacher) || '調課';
          slots.push({
            rocDate: targetRoc,
            day: targetDayObj.day,
            period: targetPeriod,
            classId: targetParsed.classId || origParsed.classId,
            subject: subj2,
            origTeacher: targetTeacher,
            actingTeacher: origTeacher,
            kind: 'swap',
            note: !origDayObj ? `↔ ${slipFormatShortRocDate(origRoc)} 第${origPeriod}節` : ''
          });
        }
      }

      const d1Label = origDayObj
        ? `${dayNames[origDayObj.day]}(${origDayObj.month}/${origDayObj.date})第${origPeriod}節`
        : `${slipFormatShortRocDate(origRoc)}第${origPeriod}節`;
      const d2Label = targetDayObj
        ? `${dayNames[targetDayObj.day]}(${targetDayObj.month}/${targetDayObj.date})第${targetPeriod}節`
        : `${slipFormatShortRocDate(targetRoc)}第${targetPeriod}節`;

      const course1 = `${origParsed.classId} ${origParsed.subject}`.trim();
      const course2 = isEmptyShift ? '空堂移課' : `${targetParsed.classId || origParsed.classId} ${targetParsed.subject}`.trim();

      items.push({
        uid: `swap:${s.id || idx}`,
        kind: 'swap',
        isMock: false,
        origTeacher: origTeacher,
        subTeacher: targetTeacher || origTeacher,
        summaryDate: `${d1Label} ↔ ${d2Label}`,
        summaryCourse: `${course1} ↔ ${course2}`,
        sortKey: `${origRoc || targetRoc}_${String(origPeriod).padStart(2, '0')}_swap_${idx}`,
        slots: slots
      });
    });
  }

  items.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  return { weekDates, items };
}

// ==========================================
// 4. 勾選清單與工具列互動
// ==========================================
function toggleSlipItemSelection(uid, checked) {
  if (checked) window.slipSelectedIds.add(uid);
  else window.slipSelectedIds.delete(uid);
  renderSlipPreviewOnly();
}

function selectAllSlipItems(selectAll) {
  const weekNum = window.matrixCurrentWeek || 1;
  const { items } = collectWeeklySlipItems(weekNum);
  const filtered = applySlipTeacherFilter(items);
  filtered.forEach(item => {
    if (selectAll) window.slipSelectedIds.add(item.uid);
    else window.slipSelectedIds.delete(item.uid);
  });
  renderSlipBuilder();
}

function onSlipOptionChange() {
  renderSlipPreviewOnly();
}

function applySlipTeacherFilter(items) {
  const filterVal = document.getElementById('slipTeacherFilterSelect')?.value || 'all';
  if (filterVal === 'all') return items;
  return items.filter(it =>
    it.origTeacher === filterVal ||
    it.subTeacher === filterVal ||
    it.slots.some(sl => sl.origTeacher === filterVal || sl.actingTeacher === filterVal)
  );
}

function updateSlipTeacherFilterOptions(allItems) {
  const sel = document.getElementById('slipTeacherFilterSelect');
  if (!sel) return;
  const prev = sel.value || 'all';
  const teacherSet = new Set();
  allItems.forEach(it => {
    if (it.origTeacher) teacherSet.add(it.origTeacher);
    if (it.subTeacher) teacherSet.add(it.subTeacher);
  });

  sel.innerHTML = '';
  sel.add(new Option('全部教師', 'all'));
  Array.from(teacherSet).sort().forEach(name => {
    sel.add(new Option(name, name));
  });

  if (Array.from(sel.options).some(o => o.value === prev)) {
    sel.value = prev;
  }
}

function renderSlipBuilder() {
  const weekNum = window.matrixCurrentWeek || 1;
  const { weekDates, items } = collectWeeklySlipItems(weekNum);

  // 更新模組 4 子頁籤上的筆數徽章
  const tabBadge = document.getElementById('mod4SlipCountBadge');
  if (tabBadge) {
    tabBadge.textContent = items.length;
  }

  // 若切換週次，自動預選該週所有紀錄，方便組長立刻預覽
  const weekKey = `W${weekNum}`;
  if (window.slipLastWeekKey !== weekKey) {
    window.slipLastWeekKey = weekKey;
    window.slipSelectedIds = new Set(items.map(i => i.uid));
  } else {
    // 清理已不存在於本週的 uid
    const validSet = new Set(items.map(i => i.uid));
    Array.from(window.slipSelectedIds).forEach(uid => {
      if (!validSet.has(uid)) window.slipSelectedIds.delete(uid);
    });
  }

  updateSlipTeacherFilterOptions(items);

  const filtered = applySlipTeacherFilter(items);
  const tbody = document.getElementById('slipSelectionTbody');
  const emptyEl = document.getElementById('slipSelectionEmpty');

  if (tbody) {
    tbody.innerHTML = '';
    if (filtered.length === 0) {
      if (emptyEl) emptyEl.classList.remove('hidden');
    } else {
      if (emptyEl) emptyEl.classList.add('hidden');
      filtered.forEach(item => {
        const isChecked = window.slipSelectedIds.has(item.uid);
        let typeBadge = '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold text-[11px]">代課</span>';
        if (item.kind === 'homeroom') {
          typeBadge = '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[11px]">代導</span>';
        } else if (item.kind === 'swap') {
          typeBadge = '<span class="px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 font-bold text-[11px]">互調課</span>';
        }
        const tr = document.createElement('tr');
        tr.className = `${isChecked ? 'bg-indigo-50/40' : 'hover:bg-slate-50'} transition cursor-pointer`;
        tr.onclick = function(e) {
          if (e.target && e.target.tagName === 'INPUT') return;
          const cb = tr.querySelector('input[type="checkbox"]');
          if (cb) {
            cb.checked = !cb.checked;
            toggleSlipItemSelection(item.uid, cb.checked);
            tr.className = `${cb.checked ? 'bg-indigo-50/40' : 'hover:bg-slate-50'} transition cursor-pointer`;
          }
        };

        tr.innerHTML = `
          <td class="py-2 px-3 text-center">
            <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleSlipItemSelection('${slipEscapeHtml(item.uid)}', this.checked)" class="w-4 h-4 accent-indigo-600 cursor-pointer">
          </td>
          <td class="py-2 px-3 whitespace-nowrap">${typeBadge}</td>
          <td class="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">${slipEscapeHtml(item.summaryDate)}</td>
          <td class="py-2 px-3 font-bold text-slate-900">${slipEscapeHtml(item.summaryCourse)}</td>
          <td class="py-2 px-3 font-bold text-slate-700 whitespace-nowrap">${slipEscapeHtml(item.origTeacher)}</td>
          <td class="py-2 px-3 font-bold ${item.kind === 'swap' ? 'text-indigo-800' : 'text-emerald-800'} whitespace-nowrap">${slipEscapeHtml(item.subTeacher)}</td>
        `;
        tbody.appendChild(tr);
      });
    }
  }

  renderSlipPreviewOnly(weekDates, filtered);
}

// ==========================================
// 5. 產製代調課單分組資料結構
// ==========================================
function buildSlipSheetsData(weekDates, selectedItems, groupMode) {
  if (!selectedItems || selectedItems.length === 0) return [];

  const createSheetRecord = (topTeacher, bottomTeacher, slots) => {
    const hasSub = slots.some(s => s.kind === 'sub' || s.kind === 'homeroom');
    const hasSwap = slots.some(s => s.kind === 'swap');
    const rocDates = slots.map(s => s.rocDate).filter(Boolean).sort();
    const startMd = rocDates.length ? slipParseRocMonthDay(rocDates[0]) : (weekDates[0] ? { month: weekDates[0].month, day: weekDates[0].date } : null);
    const endMd = rocDates.length ? slipParseRocMonthDay(rocDates[rocDates.length - 1]) : (weekDates[4] ? { month: weekDates[4].month, day: weekDates[4].date } : null);

    return {
      topTeacher,
      bottomTeacher,
      circleSub: hasSub,
      circleSwap: hasSwap,
      startMonth: startMd ? startMd.month : '',
      startDay: startMd ? startMd.day : '',
      endMonth: endMd ? endMd.month : '',
      endDay: endMd ? endMd.day : '',
      slots
    };
  };

  if (groupMode === 'combined') {
    const allSlots = [];
    const origSet = new Set();
    const subSet = new Set();
    selectedItems.forEach(it => {
      if (it.origTeacher) origSet.add(it.origTeacher);
      if (it.subTeacher) subSet.add(it.subTeacher);
      it.slots.forEach(sl => allSlots.push(sl));
    });

    const origList = Array.from(origSet);
    const subList = Array.from(subSet);
    // A 老師 代/調 B 老師：上面＝代課人 (sub)，下面＝被代課人 (orig)
    const topName = subList.length === 1 ? subList[0] : (subList.length <= 2 ? subList.join('、') : '多位');
    const botName = origList.length === 1 ? origList[0] : (origList.length <= 2 ? origList.join('、') : '多位');
    return [createSheetRecord(topName, botName, allSlots)];
  }

  if (groupMode === 'bySub') {
    const groupMap = new Map();
    const addSlotToGroup = (teacherKey, origTeacherName, slot) => {
      if (!teacherKey) return;
      if (!groupMap.has(teacherKey)) {
        groupMap.set(teacherKey, { origSet: new Set(), slots: [] });
      }
      const g = groupMap.get(teacherKey);
      if (origTeacherName && origTeacherName !== teacherKey) g.origSet.add(origTeacherName);
      g.slots.push(slot);
    };

    selectedItems.forEach(it => {
      if (it.kind === 'swap') {
        const involved = new Set([it.origTeacher, it.subTeacher].filter(Boolean));
        involved.forEach(tName => {
          const counterpart = Array.from(involved).find(x => x !== tName) || tName;
          it.slots.forEach(sl => addSlotToGroup(tName, counterpart, sl));
        });
      } else {
        it.slots.forEach(sl => addSlotToGroup(it.subTeacher, it.origTeacher, sl));
      }
    });

    const sheets = [];
    groupMap.forEach((g, subName) => {
      const origArr = Array.from(g.origSet);
      const botName = origArr.length === 1 ? origArr[0] : (origArr.length === 0 ? subName : (origArr.length <= 2 ? origArr.join('、') : '多位'));
      sheets.push(createSheetRecord(subName, botName, g.slots));
    });
    return sheets;
  }

  // groupMode === 'byOrig'
  const groupMap = new Map();
  selectedItems.forEach(it => {
    const key = it.origTeacher || '未指定';
    if (!groupMap.has(key)) {
      groupMap.set(key, { subSet: new Set(), slots: [] });
    }
    const g = groupMap.get(key);
    if (it.subTeacher) g.subSet.add(it.subTeacher);
    it.slots.forEach(sl => g.slots.push(sl));
  });

  const sheets = [];
  groupMap.forEach((g, origName) => {
    const subArr = Array.from(g.subSet);
    const topName = subArr.length === 1 ? subArr[0] : (subArr.length <= 2 ? subArr.join('、') : '多位');
    sheets.push(createSheetRecord(topName, origName, g.slots));
  });
  return sheets;
}

// ==========================================
// 6. 渲染純淨無插圖公文版「雲林縣立飛沙國民中學 代調課單」HTML
// ==========================================
function buildSingleSlipSheetHtml(sheetData, weekDates, paperSize) {
  const academicYear = window.FEISHA_SYSTEM_CONFIG?.academicYear || 115;
  const periods = slipGetCurrentPeriods();
  const p0 = periods[0];

  // 依 (day, period) 建立格內陣列
  const cellMap = {};
  sheetData.slots.forEach(sl => {
    const key = `${sl.day}_${sl.period}`;
    if (!cellMap[key]) cellMap[key] = [];
    cellMap[key].push(sl);
  });

  const hasAnyHomeroom = sheetData.slots.some(s => s.period === 0);

  // 早自習列 (07:30 ~ 08:15)
  let row0Html = '';
  if (!hasAnyHomeroom) {
    row0Html = `
      <tr>
        <td class="slip-time-cell">
          <div>${slipEscapeHtml(p0.startTime)}</div>
          <div class="slip-time-dash">｜</div>
          <div>${slipEscapeHtml(p0.endTime)}</div>
        </td>
        <td colspan="6" class="slip-assembly-cell">早自習 ／ 導師時間</td>
      </tr>
    `;
  } else {
    let dayCells = '';
    for (let d = 1; d <= 5; d++) {
      const entries = cellMap[`${d}_0`] || [];
      if (entries.length === 0) {
        dayCells += `<td class="slip-day-cell slip-hr-empty"></td>`;
      } else {
        const inner = entries.map(e => `
          <div class="slip-entry">
            <div class="slip-subj">代導 (${slipEscapeHtml(e.classId)})</div>
            <div class="slip-meta">原：${slipEscapeHtml(e.origTeacher)}／代：${slipEscapeHtml(e.actingTeacher)}</div>
          </div>
        `).join('<div class="slip-entry-sep"></div>');
        dayCells += `<td class="slip-day-cell slip-hr-cell">${inner}</td>`;
      }
    }
    row0Html = `
      <tr>
        <td class="slip-time-cell">
          <div>${slipEscapeHtml(p0.startTime)}</div>
          <div class="slip-time-dash">｜</div>
          <div>${slipEscapeHtml(p0.endTime)}</div>
        </td>
        <td class="slip-period-sublabel">早自習</td>
        ${dayCells}
      </tr>
    `;
  }

  // 第 1 ~ 8 節（每節兩列：上列科目＋原師、下列任課班級＋代師/改師，嚴格對齊寫法 A）
  const buildPeriodRows = (pObj) => {
    let upperCells = '';
    let lowerCells = '';

    for (let d = 1; d <= 5; d++) {
      const entries = cellMap[`${d}_${pObj.period}`] || [];
      if (entries.length === 0) {
        upperCells += `<td class="slip-day-cell slip-upper-cell"></td>`;
        lowerCells += `<td class="slip-day-cell slip-lower-cell"></td>`;
      } else {
        const upperInner = entries.map(e => {
          const tag = e.kind === 'swap' ? '<span class="slip-swap-tag">調</span>' : '';
          return `
            <div class="slip-entry">
              <div class="slip-subj">${slipEscapeHtml(e.subject)}${tag}</div>
              <div class="slip-teacher-orig">原：${slipEscapeHtml(e.origTeacher)}</div>
            </div>
          `;
        }).join('<div class="slip-entry-sep"></div>');

        const lowerInner = entries.map(e => {
          const actionPrefix = e.kind === 'swap' ? (e.isShiftOut ? '' : '改：') : '代：';
          const clsText = e.classId ? `<span class="slip-class-id">${slipEscapeHtml(e.classId)}</span> ` : '';
          const noteHtml = e.note ? `<div class="slip-note">${slipEscapeHtml(e.note)}</div>` : '';
          return `
            <div class="slip-entry">
              <div class="slip-class-line">${clsText}<span class="slip-teacher-act">${actionPrefix}${slipEscapeHtml(e.actingTeacher)}</span></div>
              ${noteHtml}
            </div>
          `;
        }).join('<div class="slip-entry-sep"></div>');

        upperCells += `<td class="slip-day-cell slip-upper-cell">${upperInner}</td>`;
        lowerCells += `<td class="slip-day-cell slip-lower-cell">${lowerInner}</td>`;
      }
    }

    return `
      <tr>
        <td rowspan="2" class="slip-time-cell">
          <div>${slipEscapeHtml(pObj.startTime)}</div>
          <div class="slip-time-dash">｜</div>
          <div>${slipEscapeHtml(pObj.endTime)}</div>
        </td>
        <td class="slip-period-num">${pObj.period}</td>
        ${upperCells}
      </tr>
      <tr>
        <td class="slip-period-sublabel">任課班級</td>
        ${lowerCells}
      </tr>
    `;
  };

  let morningRowsHtml = '';
  for (let p = 1; p <= 4; p++) morningRowsHtml += buildPeriodRows(periods[p]);

  let afternoonRowsHtml = '';
  for (let p = 5; p <= 8; p++) afternoonRowsHtml += buildPeriodRows(periods[p]);

  const weekdayNums = ['一', '二', '三', '四', '五'];
  const weekdayHeaders = weekdayNums.map((lbl, idx) => {
    const dObj = weekDates[idx];
    const dateSub = dObj ? `<div class="slip-day-subdate">${dObj.month}/${dObj.date}</div>` : '';
    return `<th class="slip-weekday-th"><div class="slip-weekday-char">${lbl}</div>${dateSub}</th>`;
  }).join('');

  const topTeacherHtml = sheetData.topTeacher
    ? `<span class="slip-v-name">${slipEscapeHtml(sheetData.topTeacher)}</span>`
    : `<span class="slip-v-blank"></span>`;
  const bottomTeacherHtml = sheetData.bottomTeacher
    ? `<span class="slip-v-name">${slipEscapeHtml(sheetData.bottomTeacher)}</span>`
    : `<span class="slip-v-blank"></span>`;

  const sizeClass = paperSize === 'A4' ? 'slip-paper-a4' : 'slip-paper-b5';
  const showMii = document.getElementById('slipShowMiiCheck')
    ? document.getElementById('slipShowMiiCheck').checked
    : true;
  const miiDolls = showMii ? collectSheetMiiDolls(sheetData.slots) : [];
  // 超過 7 位人偶則省略
  const miiFooterHtml = (miiDolls.length > 0 && miiDolls.length <= 7)
    ? `
      <div class="slip-mii-footer">
        ${miiDolls.map(d => `
          <div class="slip-mii-item">
            <img src="${d.src}" alt="${slipEscapeHtml(d.name)}" class="slip-mii-img" onerror="this.closest('.slip-mii-item').style.display='none'">
            <div class="slip-mii-name">${slipEscapeHtml(d.name)}</div>
          </div>
        `).join('')}
      </div>
    `
    : '';

  return `
    <div class="feisha-slip-page ${sizeClass}">
      <div class="slip-school-title">雲林縣立飛沙國民中學</div>

      <div class="slip-body-flex">
        <!-- 左側表外直書欄（原師／代調圈選／代師 ＋ 起訖日期） -->
        <div class="slip-left-margin">
          <div class="slip-margin-top">
            <div class="slip-v-block">
              ${topTeacherHtml}
              <span class="slip-v-label">老師</span>
            </div>

            <div class="slip-type-row">
              <span class="slip-type-char ${sheetData.circleSub ? 'is-circled' : ''}">代</span>
              <span class="slip-type-char ${sheetData.circleSwap ? 'is-circled' : ''}">調</span>
            </div>

            <div class="slip-v-block">
              ${bottomTeacherHtml}
              <span class="slip-v-label">老師</span>
            </div>
          </div>

          <div class="slip-margin-dates">
            <div class="slip-date-col">
              <span>至</span>
              <span class="slip-date-num">${slipEscapeHtml(sheetData.endMonth)}</span>
              <span>月</span>
              <span class="slip-date-num">${slipEscapeHtml(sheetData.endDay)}</span>
              <span>日</span>
            </div>
            <div class="slip-date-col">
              <span>自</span>
              <span class="slip-date-num">${slipEscapeHtml(sheetData.startMonth)}</span>
              <span>月</span>
              <span class="slip-date-num">${slipEscapeHtml(sheetData.startDay)}</span>
              <span>日</span>
            </div>
          </div>
        </div>

        <!-- 主體雙線外框表格 -->
        <div class="slip-outer-box">
          <table class="slip-table">
            <colgroup>
              <col style="width: 6.5%;">
              <col style="width: 10.5%;">
              <col style="width: 11%;">
              <col style="width: 14.4%;">
              <col style="width: 14.4%;">
              <col style="width: 14.4%;">
              <col style="width: 14.4%;">
              <col style="width: 14.4%;">
            </colgroup>
            <thead>
              <tr>
                <th colspan="8" class="slip-form-banner">代　調　課　單</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th rowspan="19" class="slip-year-col">
                  <div class="slip-year-vtext">
                    <span class="slip-year-num">${academicYear}</span>
                    <span>學</span>
                    <span>年</span>
                    <span>度</span>
                    <span class="slip-year-gap">課</span>
                    <span>程</span>
                  </div>
                </th>
                <th colspan="2" class="slip-corner-th">時間／節次</th>
                ${weekdayHeaders}
              </tr>
              ${row0Html}
              ${morningRowsHtml}
              <tr>
                <td colspan="2" class="slip-lunch-time">12：00～13：15</td>
                <td colspan="5" class="slip-lunch-cell">午　休</td>
              </tr>
              ${afternoonRowsHtml}
            </tbody>
          </table>
        </div>
      </div>
      ${miiFooterHtml}
    </div>
  `;
}

// ==========================================
// 7. 預覽渲染與公用 CSS 產生器
// ==========================================
function getFeishaSlipStyles(paperSize) {
  const isA4 = paperSize === 'A4';
  const pageRule = isA4
    ? '@page { size: A4 portrait; margin: 9mm; }'
    : '@page { size: B5 portrait; margin: 6mm; }';

  return `
    ${pageRule}
    .feisha-slip-page {
      background: #ffffff;
      color: #111111;
      font-family: "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif;
      box-sizing: border-box;
      position: relative;
    }
    .feisha-slip-page.slip-paper-b5 {
      width: 182mm;
      min-height: 242mm;
      padding: 6mm 6mm 6mm 4mm;
    }
    .feisha-slip-page.slip-paper-a4 {
      width: 210mm;
      min-height: 276mm;
      padding: 8mm 8mm 8mm 6mm;
    }
    .slip-school-title {
      text-align: center;
      font-size: ${isA4 ? '24pt' : '21pt'};
      font-weight: 900;
      letter-spacing: 0.16em;
      margin-bottom: ${isA4 ? '4mm' : '3mm'};
      padding-left: 16mm;
      color: #000000;
    }
    .slip-body-flex {
      display: flex;
      align-items: stretch;
      gap: 2.5mm;
    }
    .slip-left-margin {
      width: ${isA4 ? '22mm' : '19mm'};
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 14mm 0 5mm 0;
      color: #111111;
    }
    .slip-margin-top {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5mm;
    }
    .slip-v-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.5mm;
    }
    .slip-v-name {
      writing-mode: vertical-rl;
      text-orientation: upright;
      font-size: ${isA4 ? '13pt' : '11.5pt'};
      font-weight: 800;
      letter-spacing: 0.12em;
      min-height: 16mm;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .slip-v-blank {
      display: inline-block;
      width: 1px;
      height: 16mm;
    }
    .slip-v-label {
      writing-mode: vertical-rl;
      text-orientation: upright;
      font-size: ${isA4 ? '13pt' : '12pt'};
      font-weight: 800;
      letter-spacing: 0.25em;
    }
    .slip-type-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 2mm;
      font-size: ${isA4 ? '14pt' : '12.5pt'};
      font-weight: 900;
    }
    .slip-type-char {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: ${isA4 ? '8mm' : '7mm'};
      height: ${isA4 ? '8mm' : '7mm'};
      border-radius: 9999px;
      border: 1.5px solid transparent;
      line-height: 1;
    }
    .slip-type-char.is-circled {
      border-color: #111111;
      background: #f8fafc;
    }
    .slip-margin-dates {
      display: flex;
      justify-content: center;
      gap: ${isA4 ? '2.5mm' : '1.8mm'};
      font-size: ${isA4 ? '12.5pt' : '11pt'};
      font-weight: 800;
    }
    .slip-date-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.8mm;
      line-height: 1.15;
    }
    .slip-date-num {
      min-height: 5mm;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: ${isA4 ? '11pt' : '10pt'};
      font-weight: 900;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .slip-outer-box {
      flex: 1;
      border: 3.5px double #111111;
      padding: 0;
    }
    .slip-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    .slip-table th,
    .slip-table td {
      border: 1px solid #111111;
      text-align: center;
      vertical-align: middle;
      padding: ${isA4 ? '1.6mm 1mm' : '1.1mm 0.8mm'};
      word-break: break-word;
    }
    .slip-form-banner {
      font-size: ${isA4 ? '16pt' : '14.5pt'};
      font-weight: 900;
      letter-spacing: 0.35em;
      padding: ${isA4 ? '2.8mm 2mm' : '2.2mm 2mm'} !important;
      border-bottom: 1.5px solid #111111 !important;
    }
    .slip-year-col {
      vertical-align: middle !important;
      padding: 2mm 0.5mm !important;
    }
    .slip-year-vtext {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: ${isA4 ? '2.2mm' : '1.6mm'};
      font-size: ${isA4 ? '12pt' : '10.5pt'};
      font-weight: 900;
      line-height: 1.1;
    }
    .slip-year-num {
      font-size: ${isA4 ? '11pt' : '10pt'};
      margin-bottom: 1mm;
    }
    .slip-year-gap {
      margin-top: 3mm;
    }
    .slip-corner-th {
      font-size: ${isA4 ? '10.5pt' : '9.5pt'};
      font-weight: 800;
      white-space: nowrap;
    }
    .slip-weekday-th {
      padding: ${isA4 ? '2mm 1mm' : '1.4mm 0.8mm'} !important;
    }
    .slip-weekday-char {
      font-size: ${isA4 ? '13.5pt' : '12pt'};
      font-weight: 900;
      line-height: 1.1;
    }
    .slip-day-subdate {
      font-size: ${isA4 ? '8.5pt' : '7.5pt'};
      font-weight: 700;
      color: #444444;
      margin-top: 0.6mm;
    }
    .slip-time-cell {
      font-size: ${isA4 ? '8.5pt' : '7.8pt'};
      font-weight: 700;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .slip-time-dash {
      font-size: 7pt;
      line-height: 0.85;
      color: #444444;
    }
    .slip-assembly-cell {
      font-size: ${isA4 ? '11pt' : '9.5pt'};
      font-weight: 700;
      letter-spacing: 0.25em;
      height: ${isA4 ? '10mm' : '8.2mm'};
    }
    .slip-period-num {
      font-size: ${isA4 ? '13.5pt' : '12pt'};
      font-weight: 900;
      height: ${isA4 ? '10.5mm' : '8.8mm'};
    }
    .slip-period-sublabel {
      font-size: ${isA4 ? '9.5pt' : '8.2pt'};
      font-weight: 800;
      height: ${isA4 ? '8.8mm' : '7.4mm'};
      white-space: nowrap;
    }
    .slip-lunch-time {
      font-size: ${isA4 ? '8.5pt' : '7.5pt'};
      font-weight: 800;
      white-space: nowrap;
      padding: ${isA4 ? '1.4mm 1mm' : '1mm 0.6mm'} !important;
    }
    .slip-lunch-cell {
      font-size: ${isA4 ? '10pt' : '8.8pt'};
      font-weight: 700;
      letter-spacing: 0.4em;
      color: #333333;
      background: #fafafa;
    }
    .slip-day-cell {
      padding: ${isA4 ? '1mm 0.8mm' : '0.7mm 0.5mm'} !important;
      line-height: 1.18;
    }
    .slip-upper-cell {
      height: ${isA4 ? '10.5mm' : '8.8mm'};
    }
    .slip-lower-cell {
      height: ${isA4 ? '8.8mm' : '7.4mm'};
    }
    .slip-entry {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .slip-entry-sep {
      border-top: 1px dashed #999999;
      margin: 0.8mm 0;
      width: 100%;
    }
    .slip-subj {
      font-size: ${isA4 ? '10.5pt' : '9.5pt'};
      font-weight: 900;
      color: #000000;
      display: inline-flex;
      align-items: center;
      gap: 1mm;
    }
    .slip-swap-tag {
      font-size: ${isA4 ? '7.5pt' : '6.8pt'};
      font-weight: 900;
      border: 1px solid #111111;
      border-radius: 2px;
      padding: 0 1mm;
      line-height: 1.2;
    }
    .slip-teacher-orig {
      font-size: ${isA4 ? '8.2pt' : '7.5pt'};
      font-weight: 600;
      color: #333333;
      margin-top: 0.4mm;
    }
    .slip-class-line {
      font-size: ${isA4 ? '8.6pt' : '7.8pt'};
      font-weight: 800;
      color: #000000;
    }
    .slip-class-id {
      font-weight: 900;
    }
    .slip-teacher-act {
      font-weight: 800;
      color: #111111;
    }
    .slip-note {
      font-size: ${isA4 ? '7pt' : '6.5pt'};
      color: #444444;
      margin-top: 0.3mm;
    }
    .slip-meta {
      font-size: ${isA4 ? '7.5pt' : '6.8pt'};
      font-weight: 700;
      color: #222222;
    }
    .slip-mii-footer {
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: ${isA4 ? '4mm' : '2.8mm'};
      margin-top: ${isA4 ? '4mm' : '2.8mm'};
      padding-left: ${isA4 ? '22mm' : '19mm'};
      flex-wrap: nowrap;
    }
    .slip-mii-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      width: ${isA4 ? '22mm' : '19mm'};
      flex-shrink: 1;
    }
    .slip-mii-img {
      height: ${isA4 ? '25mm' : '21mm'};
      width: auto;
      max-width: 100%;
      object-fit: contain;
      display: block;
      filter: drop-shadow(0 1.2px 1.8px rgba(15, 23, 42, 0.16));
    }
    .slip-mii-name {
      font-size: ${isA4 ? '8.5pt' : '7.5pt'};
      font-weight: 800;
      color: #222222;
      margin-top: 0.6mm;
      white-space: nowrap;
    }
  `;
}

function ensureSlipPreviewStyleTag(paperSize) {
  let styleEl = document.getElementById('feishaSlipPreviewStyle');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'feishaSlipPreviewStyle';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = getFeishaSlipStyles(paperSize) + `
    #slipPreviewContainer .feisha-slip-page {
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
      border: 1px solid #cbd5e1;
      border-radius: 4px;
    }
  `;
}

function renderSlipPreviewOnly(preWeekDates, preFilteredItems) {
  const weekNum = window.matrixCurrentWeek || 1;
  let weekDates = preWeekDates;
  let filteredItems = preFilteredItems;

  if (!weekDates || !filteredItems) {
    const collected = collectWeeklySlipItems(weekNum);
    weekDates = collected.weekDates;
    filteredItems = applySlipTeacherFilter(collected.items);
  }

  const selectedItems = filteredItems.filter(it => window.slipSelectedIds.has(it.uid));
  const selectedBadge = document.getElementById('slipSelectedCountBadge');
  if (selectedBadge) {
    selectedBadge.textContent = `已勾選 ${selectedItems.length} 筆`;
  }

  const groupMode = document.getElementById('slipGroupModeSelect')?.value || 'combined';
  const paperSize = document.getElementById('slipPaperSizeSelect')?.value || 'B5';

  ensureSlipPreviewStyleTag(paperSize);

  const sheets = buildSlipSheetsData(weekDates, selectedItems, groupMode);
  const summaryEl = document.getElementById('slipPreviewPageSummary');
  if (summaryEl) {
    summaryEl.textContent = `共 ${sheets.length} 頁（${paperSize} 直式）`;
  }

  const container = document.getElementById('slipPreviewContainer');
  if (!container) return;

  if (sheets.length === 0) {
    container.innerHTML = `
      <div class="p-10 text-center text-slate-400 text-xs bg-white rounded-xl border border-dashed border-slate-300 w-full">
        尚未勾選任何排代或互調課紀錄，請勾選上方項目以產生代調課單預覽。
      </div>
    `;
    return;
  }

  container.innerHTML = sheets.map(sh => buildSingleSlipSheetHtml(sh, weekDates, paperSize)).join('');
}

// ==========================================
// 8. 獨立隱藏 iframe 直式列印（不破壞全系統 A4 橫式列印、不被彈窗封鎖）
// ==========================================
function printFeishaSlips() {
  const weekNum = window.matrixCurrentWeek || 1;
  const { weekDates, items } = collectWeeklySlipItems(weekNum);
  const filteredItems = applySlipTeacherFilter(items);
  const selectedItems = filteredItems.filter(it => window.slipSelectedIds.has(it.uid));

  if (selectedItems.length === 0) {
    alert('⚠️ 請先勾選至少 1 筆排代或互調課紀錄，再進行列印！');
    return;
  }

  const groupMode = document.getElementById('slipGroupModeSelect')?.value || 'combined';
  const paperSize = document.getElementById('slipPaperSizeSelect')?.value || 'B5';
  const sheets = buildSlipSheetsData(weekDates, selectedItems, groupMode);
  const sheetsHtml = sheets.map(sh => buildSingleSlipSheetHtml(sh, weekDates, paperSize)).join('');

  const baseHref = window.location.href;
  const printDocHtml = `<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8">
  <base href="${slipEscapeHtml(baseHref)}">
  <title>雲林縣立飛沙國民中學 代調課單（${paperSize}直式）</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { margin: 0; padding: 0; background: #ffffff; }
    ${getFeishaSlipStyles(paperSize)}
    .feisha-slip-page {
      margin: 0 auto;
      width: 100% !important;
      min-height: auto !important;
      padding: 0 !important;
      page-break-after: always;
      break-after: page;
    }
    .feisha-slip-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
  </style>
</head>
<body>
  ${sheetsHtml}
</body>
</html>`;

  // 移除舊列印 iframe
  const oldFrame = document.getElementById('feishaSlipPrintIframe');
  if (oldFrame) oldFrame.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'feishaSlipPrintIframe';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(printDocHtml);
  doc.close();

  const triggerPrint = (() => {
    let printed = false;
    return () => {
      if (printed) return;
      printed = true;
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (err) {
        alert('⚠️ 無法呼叫瀏覽器列印視窗：' + err.message);
      }
    };
  })();

  const imgs = Array.from(doc.querySelectorAll('img'));
  if (imgs.length === 0) {
    setTimeout(triggerPrint, 160);
  } else {
    let remaining = imgs.length;
    const onDone = () => {
      remaining--;
      if (remaining <= 0) setTimeout(triggerPrint, 100);
    };
    imgs.forEach(img => {
      if (img.complete) {
        onDone();
      } else {
        img.addEventListener('load', onDone, { once: true });
        img.addEventListener('error', onDone, { once: true });
      }
    });
    setTimeout(triggerPrint, 2500);
  }
}

// ==========================================
// 9. B5 代調課單高解析度 PNG 圖片檔渲染器 (純 HTML5 Canvas，零 CORS 污染、支援 3D 玩偶)
// ==========================================
function slipLoadImageAsync(src) {
  return new Promise((resolve) => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function slipDrawVerticalChars(ctx, text, cx, startY, stepY, fontStr, color) {
  ctx.save();
  ctx.font = fontStr;
  ctx.fillStyle = color || '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = Array.from(String(text || ''));
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, cx, startY + idx * stepY);
  });
  ctx.restore();
}

function slipDrawCenteredFitText(ctx, text, cx, cy, maxWidth, fontStr, color) {
  ctx.save();
  ctx.font = fontStr;
  ctx.fillStyle = color || '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text || ''), cx, cy, maxWidth);
  ctx.restore();
}

async function renderSlipSheetToB5Png(sheetData, weekDates, showMii = true) {
  // B5 直式 182mm x 257mm @ 6 px/mm = 1092 x 1542 px
  const S = 6;
  const W = 182 * S;
  const H = 257 * S;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 純白底紙
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const fontFamily = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';
  const academicYear = window.FEISHA_SYSTEM_CONFIG?.academicYear || 115;
  const periods = slipGetCurrentPeriods();

  // 版面座標（單位：mm * S）
  const tblLeft = 26 * S;
  const tblRight = 175 * S;
  const tblTop = 21 * S;
  const tblWidth = tblRight - tblLeft; // 149mm

  // 1. 頂部校名
  slipDrawCenteredFitText(
    ctx,
    '雲林縣立飛沙國民中學',
    (tblLeft + tblRight) / 2,
    12.5 * S,
    tblWidth,
    `900 ${Math.round(7.4 * S)}px ${fontFamily}`,
    '#000000'
  );

  // 2. 欄位寬度配置（對應 8 欄：學年度 | 時間 | 節次 | 一 | 二 | 三 | 四 | 五）
  const colPcts = [0.068, 0.112, 0.11, 0.142, 0.142, 0.142, 0.142, 0.142];
  const colX = [tblLeft];
  colPcts.forEach(p => colX.push(colX[colX.length - 1] + tblWidth * p));
  colX[colX.length - 1] = tblRight;

  // 列高配置（mm * S）
  const bannerH = 9.5 * S;
  const headerH = 10.5 * S;
  const row0H = 9.5 * S;
  const upperH = 9.8 * S;
  const lowerH = 8.4 * S;
  const lunchH = 7.2 * S;

  const yBanner = tblTop;
  const yHeader = yBanner + bannerH;
  const yRow0 = yHeader + headerH;
  const yP1 = yRow0 + row0H;
  const yLunch = yP1 + 4 * (upperH + lowerH);
  const yP5 = yLunch + lunchH;
  const tblBottom = yP5 + 4 * (upperH + lowerH); // ~211.5mm，下方留 ~45mm 給 3D 玩偶

  // 3. 左側表外直書欄（原師／代調圈選／代師 ＋ 起訖日期）
  const marginCx = 14.5 * S;
  const topName = String(sheetData.topTeacher || '');
  const botName = String(sheetData.bottomTeacher || '');

  // 上方原師姓名 + 老師
  if (topName) {
    const topChars = Array.from(topName.slice(0, 4));
    const step = topChars.length > 3 ? 4.4 * S : 5.2 * S;
    slipDrawVerticalChars(ctx, topChars.join(''), marginCx, tblTop + 18 * S, step, `800 ${Math.round(4.1 * S)}px ${fontFamily}`);
  }
  slipDrawVerticalChars(ctx, '老師', marginCx, tblTop + 42 * S, 6.2 * S, `800 ${Math.round(4.3 * S)}px ${fontFamily}`);

  // 代 ／ 調 與圈選
  const typeY = tblTop + 62 * S;
  const subCx = marginCx - 4.2 * S;
  const swapCx = marginCx + 4.2 * S;
  slipDrawCenteredFitText(ctx, '代', subCx, typeY, 8 * S, `900 ${Math.round(4.6 * S)}px ${fontFamily}`);
  slipDrawCenteredFitText(ctx, '調', swapCx, typeY, 8 * S, `900 ${Math.round(4.6 * S)}px ${fontFamily}`);

  ctx.save();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.8;
  if (sheetData.circleSub) {
    ctx.beginPath();
    ctx.arc(subCx, typeY, 3.8 * S, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (sheetData.circleSwap) {
    ctx.beginPath();
    ctx.arc(swapCx, typeY, 3.8 * S, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 下方代師姓名 + 老師
  if (botName) {
    const botChars = Array.from(botName.slice(0, 4));
    const step = botChars.length > 3 ? 4.4 * S : 5.2 * S;
    slipDrawVerticalChars(ctx, botChars.join(''), marginCx, tblTop + 76 * S, step, `800 ${Math.round(4.1 * S)}px ${fontFamily}`);
  }
  slipDrawVerticalChars(ctx, '老師', marginCx, tblTop + 100 * S, 6.2 * S, `800 ${Math.round(4.3 * S)}px ${fontFamily}`);

  // 左下起訖日期（右列：自 M 月 D 日，左列：至 M 月 D 日）
  const dateStartY = tblBottom - 54 * S;
  const dateStep = 10.5 * S;
  const rightDateCx = marginCx + 4.2 * S;
  const leftDateCx = marginCx - 4.2 * S;
  const dateFont = `800 ${Math.round(4.0 * S)}px ${fontFamily}`;
  const numFont = `900 ${Math.round(3.8 * S)}px monospace`;

  const drawDateCol = (cx, prefix, mVal, dVal) => {
    slipDrawCenteredFitText(ctx, prefix, cx, dateStartY, 8 * S, dateFont);
    slipDrawCenteredFitText(ctx, mVal !== '' ? String(mVal) : '', cx, dateStartY + dateStep, 8 * S, numFont);
    slipDrawCenteredFitText(ctx, '月', cx, dateStartY + dateStep * 2, 8 * S, dateFont);
    slipDrawCenteredFitText(ctx, dVal !== '' ? String(dVal) : '', cx, dateStartY + dateStep * 3, 8 * S, numFont);
    slipDrawCenteredFitText(ctx, '日', cx, dateStartY + dateStep * 4, 8 * S, dateFont);
  };
  drawDateCol(rightDateCx, '自', sheetData.startMonth, sheetData.startDay);
  drawDateCol(leftDateCx, '至', sheetData.endMonth, sheetData.endDay);

  // 4. 繪製雙線外框與表格線條
  ctx.save();
  ctx.strokeStyle = '#111111';
  // 外框雙線
  ctx.lineWidth = 2.2;
  ctx.strokeRect(tblLeft - 3.5, tblTop - 3.5, tblWidth + 7, (tblBottom - tblTop) + 7);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(tblLeft, tblTop, tblWidth, tblBottom - tblTop);

  // 午休底色
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(colX[3], yLunch, tblRight - colX[3], lunchH);

  // 橫線
  const drawHLine = (x1, x2, y, lw = 1.1) => {
    ctx.beginPath();
    ctx.lineWidth = lw;
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
  };
  const drawVLine = (x, y1, y2, lw = 1.1) => {
    ctx.beginPath();
    ctx.lineWidth = lw;
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2);
    ctx.stroke();
  };

  drawHLine(tblLeft, tblRight, yHeader, 1.6);
  drawHLine(colX[1], tblRight, yRow0, 1.2);
  drawHLine(colX[1], tblRight, yP1, 1.2);

  for (let i = 0; i < 4; i++) {
    const py = yP1 + i * (upperH + lowerH);
    drawHLine(colX[2], tblRight, py + upperH, 1.0);
    drawHLine(colX[1], tblRight, py + upperH + lowerH, 1.2);
  }
  drawHLine(colX[1], tblRight, yP5, 1.2);
  for (let i = 0; i < 4; i++) {
    const py = yP5 + i * (upperH + lowerH);
    drawHLine(colX[2], tblRight, py + upperH, 1.0);
    if (i < 3) drawHLine(colX[1], tblRight, py + upperH + lowerH, 1.2);
  }

  // 判斷是否有代導決定早自習是否切分 5 欄
  const cellMap = {};
  (sheetData.slots || []).forEach(sl => {
    const k = `${sl.day}_${sl.period}`;
    if (!cellMap[k]) cellMap[k] = [];
    cellMap[k].push(sl);
  });
  const hasAnyHomeroom = (sheetData.slots || []).some(s => s.period === 0);

  // 直線
  drawVLine(colX[1], yHeader, tblBottom, 1.2);
  // 時間與節次分隔線（不含表頭「時間／節次」與午休「12:00~13:15」）
  if (hasAnyHomeroom) {
    drawVLine(colX[2], yRow0, yLunch, 1.1);
  } else {
    drawVLine(colX[2], yRow0, yP1, 1.1);
    drawVLine(colX[2], yP1, yLunch, 1.1);
  }
  drawVLine(colX[2], yP5, tblBottom, 1.1);

  // 星期分隔線
  for (let c = 3; c <= 7; c++) {
    drawVLine(colX[c], yHeader, yRow0, 1.1);
    if (hasAnyHomeroom) drawVLine(colX[c], yRow0, yP1, 1.1);
    drawVLine(colX[c], yP1, yLunch, 1.1);
    drawVLine(colX[c], yP5, tblBottom, 1.1);
  }
  // 午休左側直線 (colX[3])
  drawVLine(colX[3], yLunch, yP5, 1.1);
  ctx.restore();

  // 5. 填入表頭與固定文字
  slipDrawCenteredFitText(ctx, '代　調　課　單', (tblLeft + tblRight) / 2, yBanner + bannerH / 2, tblWidth - 10, `900 ${Math.round(5.4 * S)}px ${fontFamily}`, '#000000');

  // 115 學年度 課程
  const yearCx = (colX[0] + colX[1]) / 2;
  const yearMidY = (yHeader + tblBottom) / 2;
  slipDrawCenteredFitText(ctx, String(academicYear), yearCx, yearMidY - 24 * S, colX[1] - colX[0] - 4, `900 ${Math.round(3.6 * S)}px ${fontFamily}`);
  slipDrawVerticalChars(ctx, '學年度', yearCx, yearMidY - 14 * S, 8.2 * S, `900 ${Math.round(3.9 * S)}px ${fontFamily}`);
  slipDrawVerticalChars(ctx, '課程', yearCx, yearMidY + 18 * S, 8.2 * S, `900 ${Math.round(3.9 * S)}px ${fontFamily}`);

  // 時間／節次與週一～五
  slipDrawCenteredFitText(ctx, '時間／節次', (colX[1] + colX[3]) / 2, yHeader + headerH / 2, colX[3] - colX[1] - 4, `800 ${Math.round(3.5 * S)}px ${fontFamily}`);
  const wLabels = ['一', '二', '三', '四', '五'];
  wLabels.forEach((lbl, idx) => {
    const cx = (colX[3 + idx] + colX[4 + idx]) / 2;
    const dObj = weekDates && weekDates[idx];
    slipDrawCenteredFitText(ctx, lbl, cx, yHeader + headerH * 0.38, colX[4] - colX[3] - 4, `900 ${Math.round(4.4 * S)}px ${fontFamily}`);
    if (dObj) {
      slipDrawCenteredFitText(ctx, `${dObj.month}/${dObj.date}`, cx, yHeader + headerH * 0.78, colX[4] - colX[3] - 4, `700 ${Math.round(2.7 * S)}px monospace`, '#444444');
    }
  });

  // 早自習列
  const p0 = periods[0];
  const timeCx = (colX[1] + colX[2]) / 2;
  const pNumCx = (colX[2] + colX[3]) / 2;
  const timeFont = `700 ${Math.round(2.65 * S)}px monospace`;

  const drawTimeSlot = (startStr, endStr, yTop, height) => {
    slipDrawCenteredFitText(ctx, startStr, timeCx, yTop + height * 0.28, colX[2] - colX[1] - 4, timeFont, '#111111');
    slipDrawCenteredFitText(ctx, '｜', timeCx, yTop + height * 0.50, colX[2] - colX[1] - 4, `700 ${Math.round(2.2 * S)}px ${fontFamily}`, '#555555');
    slipDrawCenteredFitText(ctx, endStr, timeCx, yTop + height * 0.72, colX[2] - colX[1] - 4, timeFont, '#111111');
  };

  drawTimeSlot(p0.startTime, p0.endTime, yRow0, row0H);
  if (!hasAnyHomeroom) {
    slipDrawCenteredFitText(ctx, '早 自 習 ／ 導 師 時 間', (colX[2] + tblRight) / 2, yRow0 + row0H / 2, tblRight - colX[2] - 8, `700 ${Math.round(3.5 * S)}px ${fontFamily}`, '#222222');
  } else {
    slipDrawCenteredFitText(ctx, '早自習', pNumCx, yRow0 + row0H / 2, colX[3] - colX[2] - 4, `800 ${Math.round(3.0 * S)}px ${fontFamily}`);
    for (let d = 1; d <= 5; d++) {
      const entries = cellMap[`${d}_0`] || [];
      if (entries.length === 0) continue;
      const cx = (colX[2 + d] + colX[3 + d]) / 2;
      const cw = colX[3 + d] - colX[2 + d] - 6;
      const e = entries[0];
      slipDrawCenteredFitText(ctx, `代導(${e.classId})`, cx, yRow0 + row0H * 0.34, cw, `900 ${Math.round(3.1 * S)}px ${fontFamily}`, '#000000');
      slipDrawCenteredFitText(ctx, `原:${e.origTeacher} 代:${e.actingTeacher}`, cx, yRow0 + row0H * 0.72, cw, `700 ${Math.round(2.4 * S)}px ${fontFamily}`, '#222222');
    }
  }

  // 午休列
  slipDrawCenteredFitText(ctx, '12：00～13：15', (colX[1] + colX[3]) / 2, yLunch + lunchH / 2, colX[3] - colX[1] - 4, `800 ${Math.round(2.7 * S)}px monospace`, '#111111');
  slipDrawCenteredFitText(ctx, '午　休', (colX[3] + tblRight) / 2, yLunch + lunchH / 2, tblRight - colX[3] - 8, `700 ${Math.round(3.3 * S)}px ${fontFamily}`, '#333333');

  // 第 1 ~ 8 節（寫法 A：上格 科目 + 原：原師，下格 班級 + 代：代師 / 改：對調師）
  for (let p = 1; p <= 8; p++) {
    const pObj = periods[p];
    const py = p <= 4
      ? yP1 + (p - 1) * (upperH + lowerH)
      : yP5 + (p - 5) * (upperH + lowerH);

    drawTimeSlot(pObj.startTime, pObj.endTime, py, upperH + lowerH);
    slipDrawCenteredFitText(ctx, String(p), pNumCx, py + upperH / 2, colX[3] - colX[2] - 4, `900 ${Math.round(4.4 * S)}px ${fontFamily}`);
    slipDrawCenteredFitText(ctx, '任課班級', pNumCx, py + upperH + lowerH / 2, colX[3] - colX[2] - 4, `800 ${Math.round(3.0 * S)}px ${fontFamily}`);

    for (let d = 1; d <= 5; d++) {
      const entries = cellMap[`${d}_${p}`] || [];
      if (entries.length === 0) continue;
      const cx = (colX[2 + d] + colX[3 + d]) / 2;
      const cw = colX[3 + d] - colX[2 + d] - 6;

      const count = Math.min(entries.length, 2);
      for (let ei = 0; ei < count; ei++) {
        const e = entries[ei];
        const tag = e.kind === 'swap' ? '[調]' : '';
        const actionPrefix = e.kind === 'swap' ? (e.isShiftOut ? '' : '改:') : '代:';
        const upSliceH = upperH / count;
        const loSliceH = lowerH / count;
        const upBaseY = py + ei * upSliceH;
        const loBaseY = py + upperH + ei * loSliceH;

        const subjFont = count === 1 ? `900 ${Math.round(3.4 * S)}px ${fontFamily}` : `900 ${Math.round(2.5 * S)}px ${fontFamily}`;
        const origFont = count === 1 ? `600 ${Math.round(2.65 * S)}px ${fontFamily}` : `600 ${Math.round(2.1 * S)}px ${fontFamily}`;
        const clsFont = count === 1 ? `800 ${Math.round(2.75 * S)}px ${fontFamily}` : `800 ${Math.round(2.15 * S)}px ${fontFamily}`;

        slipDrawCenteredFitText(ctx, `${e.subject}${tag}`, cx, upBaseY + upSliceH * 0.34, cw, subjFont, '#000000');
        slipDrawCenteredFitText(ctx, `原：${e.origTeacher}`, cx, upBaseY + upSliceH * 0.74, cw, origFont, '#333333');

        const clsLine = `${e.classId ? e.classId + ' ' : ''}${actionPrefix}${e.actingTeacher}`.trim();
        if (e.note && count === 1) {
          slipDrawCenteredFitText(ctx, clsLine, cx, loBaseY + loSliceH * 0.35, cw, clsFont, '#000000');
          slipDrawCenteredFitText(ctx, e.note, cx, loBaseY + loSliceH * 0.76, cw, `600 ${Math.round(2.15 * S)}px ${fontFamily}`, '#444444');
        } else {
          slipDrawCenteredFitText(ctx, clsLine, cx, loBaseY + loSliceH * 0.50, cw, clsFont, '#000000');
        }
      }
    }
  }

  // 6. 下方空位：3D 完全擬真玩偶列（超過 7 位自動省略）
  const miiDolls = showMii ? collectSheetMiiDolls(sheetData.slots) : [];
  if (miiDolls.length > 0 && miiDolls.length <= 7) {
    const loadedImgs = await Promise.all(miiDolls.map(d => slipLoadImageAsync(d.src)));
    const validPairs = miiDolls
      .map((d, idx) => ({ name: d.name, img: loadedImgs[idx] }))
      .filter(p => p.img && p.img.naturalWidth > 0);

    if (validPairs.length > 0) {
      const slotW = 20 * S;
      const gapW = 2.5 * S;
      const totalW = validPairs.length * slotW + (validPairs.length - 1) * gapW;
      const startX = (tblLeft + tblRight - totalW) / 2;
      const imgMaxH = 26 * S;
      const imgBottomY = tblBottom + 30.5 * S;

      validPairs.forEach((p, idx) => {
        const cx = startX + idx * (slotW + gapW) + slotW / 2;
        const ratio = p.img.naturalWidth / p.img.naturalHeight;
        let drawH = imgMaxH;
        let drawW = drawH * ratio;
        if (drawW > slotW) {
          drawW = slotW;
          drawH = drawW / ratio;
        }
        ctx.drawImage(p.img, cx - drawW / 2, imgBottomY - drawH, drawW, drawH);
        slipDrawCenteredFitText(ctx, p.name, cx, imgBottomY + 4.2 * S, slotW + 6, `800 ${Math.round(2.9 * S)}px ${fontFamily}`, '#222222');
      });
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.split(',')[1] || '';
  return { dataUrl, base64, width: W, height: H };
}

// ==========================================
// 10. 手動寄發 B5 圖片檔通知單（含寄發時間紀錄與雲端同步）
// ==========================================
window.slipEmailModalWeek = 1;
window.slipEmailSelectedIds = new Set();
window.slipEmailRecipientMode = 'both'; // 'both' (兩人都寄) | 'sub' (只寄代課人) | 'orig' (只寄被代課人)
window.slipEmailLastPng = null; // { dataUrl, base64, fileName, sheetData, items }

function setSlipEmailRecipientMode(mode) {
  window.slipEmailRecipientMode = (mode === 'sub' || mode === 'orig') ? mode : 'both';
  ['both', 'sub', 'orig'].forEach(m => {
    const btn = document.getElementById(`slipRecipMode_${m}`);
    if (!btn) return;
    btn.className = (m === window.slipEmailRecipientMode)
      ? 'px-2.5 py-1 rounded-md bg-indigo-600 text-white font-bold transition cursor-pointer'
      : 'px-2.5 py-1 rounded-md text-slate-600 hover:bg-slate-100 font-semibold transition cursor-pointer';
  });
  refreshSlipEmailRecipientsAndPreview();
}

function getSlipEmailLogs() {
  if (!window.appData) window.appData = { tasks: [], swaps: [], slipEmailLogs: [] };
  if (!Array.isArray(window.appData.slipEmailLogs)) {
    try {
      const raw = localStorage.getItem('feisha_slip_email_logs_115_1');
      window.appData.slipEmailLogs = raw ? (JSON.parse(raw) || []) : [];
    } catch (e) {
      window.appData.slipEmailLogs = [];
    }
  }
  return window.appData.slipEmailLogs;
}

function saveSlipEmailLogsLocally(logs) {
  if (!window.appData) window.appData = { tasks: [], swaps: [], slipEmailLogs: [] };
  window.appData.slipEmailLogs = Array.isArray(logs) ? logs : [];
  try {
    localStorage.setItem('feisha_slip_email_logs_115_1', JSON.stringify(window.appData.slipEmailLogs));
  } catch (e) {}
}

function findSlipLogsForItemUid(uid) {
  const logs = getSlipEmailLogs();
  return logs.filter(log => {
    const ids = Array.isArray(log.recordIds)
      ? log.recordIds
      : String(log.recordIds || '').split(',').map(s => s.trim()).filter(Boolean);
    return ids.includes(uid);
  });
}

function openSlipEmailModal(initialWeekNum) {
  const role = window.currentUser?.role || 'guest';
  if (role === 'guest') {
    alert('🔒 請先登入教師或課務組長身分，再寄發 B5 代調課單！');
    if (typeof openLoginModal === 'function') openLoginModal();
    return;
  }

  const modal = document.getElementById('slipEmailModal');
  if (!modal) return;

  const w = Number(initialWeekNum) || Number(window.currentWeek) || Number(window.matrixCurrentWeek) || 1;
  window.slipEmailModalWeek = w;

  // 填充週次下拉選單
  const weekSel = document.getElementById('slipEmailWeekSelect');
  if (weekSel) {
    weekSel.innerHTML = '';
    for (let i = 1; i <= 21; i++) {
      const dates = typeof matrixGetWeekDates === 'function' ? matrixGetWeekDates(i) : [];
      const label = dates.length ? `第 ${i} 週 (${dates[0].month}/${dates[0].date} ~ ${dates[4].month}/${dates[4].date})` : `第 ${i} 週`;
      weekSel.add(new Option(label, i, false, i === w));
    }
  }

  // 預選本週所有可見項目
  const items = getScopedSlipEmailItems(w);
  window.slipEmailSelectedIds = new Set(items.map(it => it.uid));

  modal.classList.remove('hidden');
  renderSlipEmailModalBody();
}

function closeSlipEmailModal() {
  const modal = document.getElementById('slipEmailModal');
  if (modal) modal.classList.add('hidden');
}

function onSlipEmailWeekChange(val) {
  window.slipEmailModalWeek = parseInt(val, 10) || 1;
  const items = getScopedSlipEmailItems(window.slipEmailModalWeek);
  window.slipEmailSelectedIds = new Set(items.map(it => it.uid));
  renderSlipEmailModalBody();
}

function getScopedSlipEmailItems(weekNum) {
  const { items } = collectWeeklySlipItems(weekNum);
  const role = window.currentUser?.role || 'guest';
  const myName = window.currentUser?.teacherName || '';
  if (role === 'teacher' && myName) {
    return items.filter(it =>
      it.origTeacher === myName ||
      it.subTeacher === myName ||
      it.slots.some(sl => sl.origTeacher === myName || sl.actingTeacher === myName)
    );
  }
  return items;
}

function toggleSlipEmailItem(uid, checked) {
  if (checked) window.slipEmailSelectedIds.add(uid);
  else window.slipEmailSelectedIds.delete(uid);
  refreshSlipEmailRecipientsAndPreview();
}

function selectAllSlipEmailItems(selectAll) {
  const items = getScopedSlipEmailItems(window.slipEmailModalWeek);
  if (selectAll) window.slipEmailSelectedIds = new Set(items.map(it => it.uid));
  else window.slipEmailSelectedIds.clear();
  renderSlipEmailModalBody();
}

function renderSlipEmailModalBody() {
  const w = window.slipEmailModalWeek || 1;
  const items = getScopedSlipEmailItems(w);
  const tbody = document.getElementById('slipEmailItemsTbody');
  const emptyEl = document.getElementById('slipEmailItemsEmpty');

  if (tbody) {
    tbody.innerHTML = '';
    if (items.length === 0) {
      if (emptyEl) emptyEl.classList.remove('hidden');
    } else {
      if (emptyEl) emptyEl.classList.add('hidden');
      items.forEach(item => {
        const checked = window.slipEmailSelectedIds.has(item.uid);
        const origEmail = typeof getTeacherEmail === 'function' ? getTeacherEmail(item.origTeacher) : '';
        const subEmail = typeof getTeacherEmail === 'function' ? getTeacherEmail(item.subTeacher) : '';
        const sentLogs = findSlipLogsForItemUid(item.uid);
        const latestLog = sentLogs.length > 0 ? sentLogs[0] : null;

        let typeBadge = '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold text-[10px]">代課</span>';
        if (item.kind === 'homeroom') typeBadge = '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">代導</span>';
        else if (item.kind === 'swap') typeBadge = '<span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-bold text-[10px]">互調課</span>';

        const logBadge = latestLog
          ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]" title="累計寄發 ${sentLogs.length} 次・最近收件：${slipEscapeHtml(latestLog.recipients || '')}">✅ ${slipEscapeHtml(latestLog.sentAt)}</span>`
          : `<span class="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-semibold text-[10px]">尚未寄發</span>`;

        const tr = document.createElement('tr');
        tr.className = `${checked ? 'bg-indigo-50/40' : 'hover:bg-slate-50'} transition cursor-pointer`;
        tr.onclick = function(e) {
          if (e.target && e.target.tagName === 'INPUT') return;
          const cb = tr.querySelector('input[type="checkbox"]');
          if (cb) {
            cb.checked = !cb.checked;
            toggleSlipEmailItem(item.uid, cb.checked);
            tr.className = `${cb.checked ? 'bg-indigo-50/40' : 'hover:bg-slate-50'} transition cursor-pointer`;
          }
        };

        tr.innerHTML = `
          <td class="py-2 px-2.5 text-center">
            <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleSlipEmailItem('${slipEscapeHtml(item.uid)}', this.checked)" class="w-4 h-4 accent-indigo-600 cursor-pointer">
          </td>
          <td class="py-2 px-2 whitespace-nowrap">${typeBadge}</td>
          <td class="py-2 px-2 text-slate-700 font-medium whitespace-nowrap">${slipEscapeHtml(item.summaryDate)}</td>
          <td class="py-2 px-2 font-bold text-slate-900">${slipEscapeHtml(item.summaryCourse)}</td>
          <td class="py-2 px-2 whitespace-nowrap">
            <div class="font-bold text-slate-800">${slipEscapeHtml(item.origTeacher)}</div>
            <div class="text-[10px] ${origEmail ? 'text-slate-400 font-mono' : 'text-rose-500 font-bold'}">${origEmail ? slipEscapeHtml(origEmail) : '未設信箱'}</div>
          </td>
          <td class="py-2 px-2 whitespace-nowrap">
            <div class="font-bold ${item.kind === 'swap' ? 'text-indigo-800' : 'text-emerald-800'}">${slipEscapeHtml(item.subTeacher)}</div>
            <div class="text-[10px] ${subEmail ? 'text-slate-400 font-mono' : 'text-rose-500 font-bold'}">${subEmail ? slipEscapeHtml(subEmail) : '未設信箱'}</div>
          </td>
          <td class="py-2 px-2 whitespace-nowrap">${logBadge}</td>
        `;
        tbody.appendChild(tr);
      });
    }
  }

  renderSlipEmailLogsTable();
  refreshSlipEmailRecipientsAndPreview();
}

async function refreshSlipEmailRecipientsAndPreview() {
  const w = window.slipEmailModalWeek || 1;
  const weekDates = typeof matrixGetWeekDates === 'function' ? matrixGetWeekDates(w) : [];
  const items = getScopedSlipEmailItems(w);
  const selected = items.filter(it => window.slipEmailSelectedIds.has(it.uid));

  const recipBox = document.getElementById('slipEmailRecipientsBox');
  const previewImg = document.getElementById('slipEmailPreviewImg');
  const previewHint = document.getElementById('slipEmailPreviewHint');
  const sendBtn = document.getElementById('slipEmailSendBtn');

  const mode = window.slipEmailRecipientMode || 'both';
  const teacherRoleMap = new Map(); // name -> Set('代課' | '被代')
  const addTarget = (name, roleLabel) => {
    const clean = String(name || '').trim();
    if (!clean || clean === '未指定') return;
    if (!teacherRoleMap.has(clean)) teacherRoleMap.set(clean, new Set());
    teacherRoleMap.get(clean).add(roleLabel);
  };

  selected.forEach(it => {
    if (mode === 'both' || mode === 'sub') {
      addTarget(it.subTeacher, it.kind === 'swap' ? '對調' : '代課');
    }
    if (mode === 'both' || mode === 'orig') {
      addTarget(it.origTeacher, it.kind === 'swap' ? '原課' : '被代');
    }
  });

  if (sendBtn) {
    if (mode === 'sub') sendBtn.textContent = '📧 只寄發 B5 圖片檔給代課人';
    else if (mode === 'orig') sendBtn.textContent = '📧 只寄發 B5 圖片檔給被代課人';
    else sendBtn.textContent = '📧 寄發 B5 圖片檔給代課與被代課老師';
  }

  const foundEmails = [];
  const missingTeachers = [];
  teacherRoleMap.forEach((rolesSet, name) => {
    const roleTag = Array.from(rolesSet).join('/');
    const email = typeof getTeacherEmail === 'function' ? getTeacherEmail(name) : '';
    if (email) foundEmails.push({ name, email, roleTag });
    else missingTeachers.push(`${name}(${roleTag})`);
  });

  if (recipBox) {
    if (selected.length === 0) {
      recipBox.innerHTML = '<span class="text-slate-400">請先勾選欲寄發的代課或互調課紀錄</span>';
    } else {
      const okTags = foundEmails.map(r =>
        `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 font-bold text-[11px]">📧 ${slipEscapeHtml(r.name)}<span class="text-[10px] px-1 rounded bg-emerald-100 text-emerald-800">${slipEscapeHtml(r.roleTag)}</span> <span class="font-mono font-normal text-emerald-700">&lt;${slipEscapeHtml(r.email)}&gt;</span></span>`
      ).join('');
      const warnTags = missingTeachers.map(n =>
        `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px]">⚠️ ${slipEscapeHtml(n)}（尚未於模組 6 設定信箱）</span>`
      ).join('');
      recipBox.innerHTML = okTags + warnTags;
    }
  }

  if (selected.length === 0) {
    window.slipEmailLastPng = null;
    if (previewImg) { previewImg.src = ''; previewImg.classList.add('hidden'); }
    if (previewHint) { previewHint.textContent = '尚未勾選任何紀錄，勾選後將即時產生 B5 圖片檔預覽。'; previewHint.classList.remove('hidden'); }
    if (sendBtn) sendBtn.disabled = true;
    return;
  }

  const sheets = buildSlipSheetsData(weekDates, selected, 'combined');
  const sheetData = sheets[0];
  const showMii = document.getElementById('slipEmailShowMiiCheck')
    ? document.getElementById('slipEmailShowMiiCheck').checked
    : true;

  if (previewHint) {
    previewHint.textContent = '⏳ 正在產生高解析 B5 圖片檔...';
    previewHint.classList.remove('hidden');
  }

  try {
    const pngRes = await renderSlipSheetToB5Png(sheetData, weekDates, showMii);
    const dStr = `${sheetData.startMonth || ''}月${sheetData.startDay || ''}日`;
    const fileName = `飛沙國中_代調課單_第${w}週_${dStr}.png`;
    window.slipEmailLastPng = {
      ...pngRes,
      fileName,
      sheetData,
      items: selected,
      foundEmails,
      missingTeachers
    };

    if (previewImg) {
      previewImg.src = pngRes.dataUrl;
      previewImg.classList.remove('hidden');
    }
    if (previewHint) previewHint.classList.add('hidden');
    if (sendBtn) sendBtn.disabled = false;
  } catch (err) {
    console.error('產生 B5 圖片失敗：', err);
    if (previewHint) {
      previewHint.textContent = '⚠️ 產生圖片失敗：' + err.message;
      previewHint.classList.remove('hidden');
    }
  }
}

function downloadCurrentB5SlipPng() {
  if (!window.slipEmailLastPng || !window.slipEmailLastPng.dataUrl) {
    alert('⚠️ 請先勾選至少 1 筆紀錄產生 B5 圖片檔！');
    return;
  }
  const a = document.createElement('a');
  a.href = window.slipEmailLastPng.dataUrl;
  a.download = window.slipEmailLastPng.fileName || '飛沙國中_代調課單_B5.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

async function handleSendB5SlipEmail() {
  const pkg = window.slipEmailLastPng;
  if (!pkg || !pkg.base64 || !pkg.items || pkg.items.length === 0) {
    alert('⚠️ 請先勾選欲寄發的代課或互調課紀錄！');
    return;
  }

  const extraRaw = String(document.getElementById('slipEmailExtraInput')?.value || '').trim();
  const extraEmails = extraRaw
    ? extraRaw.split(/[,;，；\s]+/).map(s => s.trim()).filter(s => s.includes('@'))
    : [];

  const recipientEmails = Array.from(new Set([
    ...(pkg.foundEmails || []).map(r => r.email),
    ...extraEmails
  ]));

  if (recipientEmails.length === 0) {
    alert('⚠️ 目前收件清單中沒有有效的 Email 信箱！\n\n請至「模組 6：名冊與系統設定」填寫代課與被代課老師的 Gmail 信箱，或在上方「額外收件信箱」欄位手動輸入。');
    return;
  }

  const origTeachers = Array.from(new Set(pkg.items.map(i => i.origTeacher).filter(Boolean)));
  const subTeachers = Array.from(new Set(pkg.items.map(i => i.subTeacher).filter(Boolean)));
  const weekNum = window.slipEmailModalWeek || 1;
  const dateSpan = `${pkg.sheetData.startMonth}/${pkg.sheetData.startDay}` +
    ((pkg.sheetData.startMonth !== pkg.sheetData.endMonth || pkg.sheetData.startDay !== pkg.sheetData.endDay)
      ? `～${pkg.sheetData.endMonth}/${pkg.sheetData.endDay}`
      : '');

  const mode = window.slipEmailRecipientMode || 'both';
  const modeLabel = mode === 'sub' ? '只寄代課人' : (mode === 'orig' ? '只寄被代課人' : '兩人都寄');
  const statusLabel = mode === 'sub' ? '已寄發(代課人)' : (mode === 'orig' ? '已寄發(被代課)' : '已寄發(雙方)');

  const missingNote = (pkg.missingTeachers && pkg.missingTeachers.length > 0)
    ? `\n（提醒：${pkg.missingTeachers.join('、')} 尚未設定信箱，將不會收到此信）`
    : '';

  if (!window.confirm(`確定寄發 B5 代調課單圖片檔？\n\n• 寄發方式：${modeLabel}\n• 課務老師：代・調 ${subTeachers.join('、')} ／ 被代 ${origTeachers.join('、')}\n• 收件信箱 (${recipientEmails.length} 個)：\n  ${recipientEmails.join('\n  ')}${missingNote}`)) {
    return;
  }

  const btn = document.getElementById('slipEmailSendBtn');
  const oldBtnText = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '⏳ 寄發中...';
  }

  const subject = `【飛沙國中代調課通知】第 ${weekNum} 週（${dateSpan}）B5 代調課單`;
  const lines = pkg.items.map(it => `• ${it.summaryDate}｜${it.summaryCourse}｜原：${it.origTeacher} → ${it.kind === 'swap' ? '對調' : '代'}：${it.subTeacher}`);
  const plainBody = [
    '各位老師好：',
    '',
    `檢附雲林縣立飛沙國民中學 第 ${weekNum} 週（${dateSpan}）代調課單（B5 圖片檔，請見內文或附件），明細如下：`,
    ...lines,
    '',
    '此通知由飛沙國中課務排代系統發送，感謝您的協助！'
  ].join('\n');

  const senderName = window.currentUser?.role === 'admin'
    ? '課務組長'
    : (window.currentUser?.teacherName || '教師');

  const sentAtLocal = new Date().toLocaleString('zh-TW', { hour12: false });
  const recordIds = pkg.items.map(i => i.uid);

  const apiUrl = (window.appData && window.appData.config && window.appData.config.apiUrl)
    || (window.FEISHA_SYSTEM_CONFIG && window.FEISHA_SYSTEM_CONFIG.apiUrl)
    || '';

  try {
    if (!apiUrl) throw new Error('尚未設定後端 GAS API 網址');

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'sendSlipEmail',
        recipients: recipientEmails,
        subject: subject,
        body: plainBody,
        imageBase64: pkg.base64,
        fileName: pkg.fileName,
        meta: {
          weekNum: weekNum,
          dateSpan: dateSpan,
          recordIds: recordIds,
          origTeachers: origTeachers.join('、'),
          subTeachers: subTeachers.join('、'),
          sentBy: senderName,
          sentAt: sentAtLocal,
          statusLabel: statusLabel
        }
      })
    });

    const data = await res.json();
    if (!data || !data.success) {
      throw new Error((data && data.error) ? data.error : '後端寄信失敗');
    }

    // 寫入前端寄發紀錄並同步本地快取
    const newLog = data.log || {
      id: 'MAIL_' + Date.now(),
      sentAt: sentAtLocal,
      weekNum: weekNum,
      recordIds: recordIds,
      origTeachers: origTeachers.join('、'),
      subTeachers: subTeachers.join('、'),
      recipients: recipientEmails.join(', '),
      fileName: pkg.fileName,
      sentBy: senderName,
      status: statusLabel
    };

    const logs = getSlipEmailLogs();
    logs.unshift(newLog);
    saveSlipEmailLogsLocally(logs);

    renderSlipEmailModalBody();
    alert(`✅ 已成功寄發 B5 代調課單圖片檔！\n\n• 寄發時間：${newLog.sentAt}\n• 收件信箱：${recipientEmails.join(', ')}\n• 附件檔名：${pkg.fileName}\n\n（已自動寫入寄發紀錄）`);
  } catch (err) {
    console.error('寄發 B5 圖片檔失敗：', err);
    alert(`⚠️ 寄發 B5 圖片檔失敗！\n原因：${err.message}\n\n若出現「未知的操作指令：sendSlipEmail」或寄信權限不足，請將最新 gas/Code.gs 貼回 Google Apps Script，先執行一次權限授權，再「部署 → 管理部署作業 → 編輯 → 新版本 → 部署」。\n\n（您亦可先按「💾 下載 B5 圖片檔」手動轉傳老師）`);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = oldBtnText;
    }
  }
}

function renderSlipEmailLogsTable() {
  const tbody = document.getElementById('slipEmailLogsTbody');
  const emptyEl = document.getElementById('slipEmailLogsEmpty');
  const countBadge = document.getElementById('slipEmailLogsCount');
  if (!tbody) return;

  const logs = getSlipEmailLogs();
  if (countBadge) countBadge.textContent = `${logs.length} 筆`;

  if (logs.length === 0) {
    tbody.innerHTML = '';
    if (emptyEl) emptyEl.classList.remove('hidden');
    return;
  }

  if (emptyEl) emptyEl.classList.add('hidden');
  tbody.innerHTML = logs.slice(0, 50).map(log => `
    <tr class="hover:bg-slate-50">
      <td class="py-1.5 px-2.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">${slipEscapeHtml(log.sentAt || '')}</td>
      <td class="py-1.5 px-2 text-center font-bold text-indigo-700 whitespace-nowrap">第 ${slipEscapeHtml(log.weekNum || '-')} 週</td>
      <td class="py-1.5 px-2 text-slate-800 font-bold whitespace-nowrap">原：${slipEscapeHtml(log.origTeachers || '-')} ／ 代：${slipEscapeHtml(log.subTeachers || '-')}</td>
      <td class="py-1.5 px-2 font-mono text-[10px] text-slate-600 max-w-[200px] truncate" title="${slipEscapeHtml(log.recipients || '')}">${slipEscapeHtml(log.recipients || '')}</td>
      <td class="py-1.5 px-2 text-slate-500 text-[11px] whitespace-nowrap">${slipEscapeHtml(log.sentBy || '組長')}</td>
      <td class="py-1.5 px-2 text-center whitespace-nowrap">
        <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">${slipEscapeHtml(log.status || '已寄發')}</span>
      </td>
    </tr>
  `).join('');
}

// 若 doll-assets.js 以 defer 方式載入完成且目前正停留在代調課單子頁，自動重繪 3D 玩偶
window.addEventListener('load', () => {
  if (window.module4SubTab === 'slip' && typeof renderSlipPreviewOnly === 'function') {
    renderSlipPreviewOnly();
  }
});

// 註冊全域函式
window.switchModule4SubTab = switchModule4SubTab;
window.renderSlipBuilder = renderSlipBuilder;
window.renderSlipPreviewOnly = renderSlipPreviewOnly;
window.toggleSlipItemSelection = toggleSlipItemSelection;
window.selectAllSlipItems = selectAllSlipItems;
window.onSlipOptionChange = onSlipOptionChange;
window.printFeishaSlips = printFeishaSlips;
window.renderSlipSheetToB5Png = renderSlipSheetToB5Png;
window.openSlipEmailModal = openSlipEmailModal;
window.closeSlipEmailModal = closeSlipEmailModal;
window.setSlipEmailRecipientMode = setSlipEmailRecipientMode;
window.onSlipEmailWeekChange = onSlipEmailWeekChange;
window.toggleSlipEmailItem = toggleSlipEmailItem;
window.selectAllSlipEmailItems = selectAllSlipEmailItems;
window.refreshSlipEmailRecipientsAndPreview = refreshSlipEmailRecipientsAndPreview;
window.downloadCurrentB5SlipPng = downloadCurrentB5SlipPng;
window.handleSendB5SlipEmail = handleSendB5SlipEmail;
window.renderSlipEmailLogsTable = renderSlipEmailLogsTable;
window.getSlipEmailLogs = getSlipEmailLogs;
window.saveSlipEmailLogsLocally = saveSlipEmailLogsLocally;
