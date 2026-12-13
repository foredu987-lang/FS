/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 月結公文核銷中心引擎 (js/reports.js)
 *
 * 方案 A 獨立分冊 ＋ 統整核對總冊架構：
 * - 5-0：全假別統整核對總冊（含各分冊總計核對摘要表、篩選與 CSV 匯出）
 * - 5-1：公假（獨立印領清冊）
 * - 5-2：一般專案(公假)（獨立印領清冊）
 * - 5-3：特殊專案（獨立印領清冊）
 * - 5-4：身心調適假（獨立印領清冊）
 * - 5-5：病假（獨立印領清冊）
 * - 5-6：其它（獨立印領清冊）
 * - 5-7：兼課超鐘點（動態單價核算）
 * - 5-8：第 8 節課輔與自費代扣（動態第 8 節單價預設 $500，並收錄所有 $0 自理紀錄）
 */

window.mod5State = {
  subTab: '5-0',
  groupMode: 'date', // 'date' | 'teacher'
  summaryFilter: 'all',
  filter58: 'all', // 'all' | 'eighth' | 'self'
  start: '1150831',
  end: '1150930'
};

const REPORT_TAB_META = {
  '5-0': { name: '統整核對總冊', title: '115學年度第1學期 全假別排代統整核對總冊', leaveType: null },
  '5-1': { name: '公假', title: '115學年度第1學期 教師一般公假課務派代鐘點費印領清冊', leaveType: '公假' },
  '5-2': { name: '一般專案(公假)', title: '115學年度第1學期 教師一般專案（公假）課務派代鐘點費印領清冊', leaveType: '一般專案(公假)' },
  '5-3': { name: '特殊專案', title: '115學年度第1學期 教師特殊專案課務派代鐘點費印領清冊', leaveType: '特殊專案' },
  '5-4': { name: '身心調適假', title: '115學年度第1學期 教師身心調適假專案鐘點費印領清冊', leaveType: '身心調適假' },
  '5-5': { name: '病假', title: '115學年度第1學期 教師病假課務派代鐘點費印領清冊', leaveType: '病假' },
  '5-6': { name: '其它', title: '115學年度第1學期 教師其它假別課務派代鐘點費印領清冊', leaveType: '其它' },
  '5-7': { name: '兼課超鐘點', title: '115學年度第1學期 教師兼課（超鐘點）鐘點費印領清冊', leaveType: null },
  '5-8': { name: '第8節與自費代扣', title: '115學年度第1學期 第八節課後輔導代課異動及自理結算明細表', leaveType: null }
};

const ALL_MOD5_TABS = ['5-0', '5-1', '5-2', '5-3', '5-4', '5-5', '5-6', '5-7', '5-8'];

// ==========================================
// 1. 子頁籤、分類視角與日期區間控制
// ==========================================
function switchModule5SubTab(subTab) {
  if (!REPORT_TAB_META[subTab]) subTab = '5-0';
  window.mod5State.subTab = subTab;
  window.currentModule5SubTab = subTab;

  const filterWrap = document.getElementById('reportSummaryFilterWrap');
  if (filterWrap) {
    if (subTab === '5-0') filterWrap.classList.remove('hidden');
    else filterWrap.classList.add('hidden');
  }

  const filter58Wrap = document.getElementById('report58FilterWrap');
  if (filter58Wrap) {
    if (subTab === '5-8') filter58Wrap.classList.remove('hidden');
    else filter58Wrap.classList.add('hidden');
  }

  update58FilterButtonsUI();
  renderReportTable();
}

function setReport58Filter(mode) {
  window.mod5State.filter58 = (mode === 'eighth' || mode === 'self') ? mode : 'all';
  update58FilterButtonsUI();
  renderReportTable();
}

function update58FilterButtonsUI() {
  const mode = window.mod5State.filter58 || 'all';
  ['all', 'eighth', 'self'].forEach(key => {
    const btn = document.getElementById(`filter58-${key}`);
    if (!btn) return;
    if (key === mode) {
      btn.className = 'px-2.5 py-1 rounded-md bg-purple-600 text-white font-bold text-xs shadow-2xs transition cursor-pointer';
    } else {
      btn.className = 'px-2.5 py-1 rounded-md text-slate-700 hover:bg-purple-100 font-semibold text-xs transition cursor-pointer';
    }
  });
}

function updateReportTabBadges(numberedRangeTasks) {
  const activeTab = window.mod5State.subTab || '5-0';
  const roster = window.TEACHER_ROSTER || {};
  const overloadTeacherCount = Object.values(roster).filter(
    info => (Array.isArray(info?.overloadPeriods) && info.overloadPeriods.length > 0) || Number(info?.overloadHours) > 0
  ).length;

  const counts = {
    '5-0': numberedRangeTasks.length,
    '5-1': numberedRangeTasks.filter(t => isPaidLeaveBucketTask(t, '公假')).length,
    '5-2': numberedRangeTasks.filter(t => isPaidLeaveBucketTask(t, '一般專案(公假)')).length,
    '5-3': numberedRangeTasks.filter(t => isPaidLeaveBucketTask(t, '特殊專案')).length,
    '5-4': numberedRangeTasks.filter(t => isPaidLeaveBucketTask(t, '身心調適假')).length,
    '5-5': numberedRangeTasks.filter(t => isPaidLeaveBucketTask(t, '病假')).length,
    '5-6': numberedRangeTasks.filter(t => isPaidLeaveBucketTask(t, '其它')).length,
    '5-7': overloadTeacherCount,
    '5-8': numberedRangeTasks.filter(t => t.isEighth || t.isSelfPaid).length
  };

  ALL_MOD5_TABS.forEach(id => {
    const btn = document.getElementById(`subtab-${id}`);
    const badge = document.getElementById(`badge-${id}`);
    const cnt = counts[id] || 0;
    const isActive = id === activeTab;

    if (badge) {
      badge.textContent = id === '5-7' ? `${cnt}人` : `${cnt}`;
    }

    if (!btn) return;

    if (id === '5-0') {
      btn.className = isActive
        ? 'subtab-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white shadow-xs font-bold transition cursor-pointer'
        : 'subtab-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 font-bold transition cursor-pointer';
      if (badge) {
        badge.className = isActive
          ? 'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black bg-white/20 text-white'
          : 'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black bg-indigo-200/70 text-indigo-900';
      }
      return;
    }

    const emptyDim = (!isActive && cnt === 0) ? ' opacity-55' : '';
    btn.className = isActive
      ? 'subtab-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white shadow-xs ring-1 ring-indigo-300 text-indigo-700 font-bold transition cursor-pointer'
      : `subtab-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 hover:bg-white/70 transition font-semibold cursor-pointer${emptyDim}`;

    if (badge) {
      if (isActive) {
        badge.className = 'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black bg-indigo-100 text-indigo-800';
      } else if (cnt > 0) {
        badge.className = 'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800';
      } else {
        badge.className = 'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-slate-200/80 text-slate-500';
      }
    }
  });
}

function onReportSummaryFilterChange(val) {
  window.mod5State.summaryFilter = val || 'all';
  renderReportTable();
}

function setReportGroupMode(mode) {
  window.mod5State.groupMode = (mode === 'teacher') ? 'teacher' : 'date';
  window.reportGroupMode = window.mod5State.groupMode;
  updateGroupModeButtonsUI();
  renderReportTable();
}

function updateGroupModeButtonsUI() {
  const dateBtn = document.getElementById('reportGroupByDateBtn');
  const teacherBtn = document.getElementById('reportGroupByTeacherBtn');
  const mode = window.mod5State.groupMode || 'date';

  if (dateBtn) {
    dateBtn.className = mode === 'date'
      ? 'px-3 py-1 rounded-md bg-indigo-600 text-white font-bold text-xs shadow-2xs transition cursor-pointer'
      : 'px-3 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition cursor-pointer';
  }
  if (teacherBtn) {
    teacherBtn.className = mode === 'teacher'
      ? 'px-3 py-1 rounded-md bg-indigo-600 text-white font-bold text-xs shadow-2xs transition cursor-pointer'
      : 'px-3 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition cursor-pointer';
  }
}

function setReportDateRange(startRoc, endRoc) {
  window.mod5State.start = String(startRoc).trim();
  window.mod5State.end = String(endRoc).trim();
  window.reportDateRange = { start: window.mod5State.start, end: window.mod5State.end };

  const startInput = document.getElementById('reportStartDateInput');
  const endInput = document.getElementById('reportEndDateInput');
  if (startInput) startInput.value = window.mod5State.start;
  if (endInput) endInput.value = window.mod5State.end;

  renderReportTable();
}

function onCustomReportDateChange() {
  const startVal = document.getElementById('reportStartDateInput')?.value.replace(/[^0-9]/g, '');
  const endVal = document.getElementById('reportEndDateInput')?.value.replace(/[^0-9]/g, '');
  if (!startVal || startVal.length !== 7 || !endVal || endVal.length !== 7) {
    alert('⚠️ 請輸入正確的 7 碼民國年日期（例如：1151101 至 1151130）！');
    return;
  }
  setReportDateRange(startVal, endVal);
}

function rocToDateObj(rocStr) {
  const s = String(rocStr || '').trim();
  if (s.length !== 7) return null;
  const y = parseInt(s.slice(0, 3), 10) + 1911;
  const m = parseInt(s.slice(3, 5), 10) - 1;
  const d = parseInt(s.slice(5, 7), 10);
  const dt = new Date(y, m, d);
  return isNaN(dt.getTime()) ? null : dt;
}

function formatRocReadable(rocStr) {
  const s = String(rocStr || '').trim();
  if (s.length !== 7) return s;
  return `${s.slice(0, 3)}/${s.slice(3, 5)}/${s.slice(5, 7)}`;
}

// ==========================================
// 2. 假別分類判定與日期編號 (D01-01...) 建構器
// ==========================================
function isEighthPeriodTask(t) {
  const p = Number(t.period) || 0;
  const cp = String(t.classPeriod || '').trim();
  return p === 8 || cp.endsWith('/8');
}

function isHomeroomOnlyTask(t) {
  const cp = String(t.classPeriod || '').trim();
  const cid = String(t.classId || '').trim();
  return cp === '代導' || cid === '代導';
}

function isSelfPaidTask(t) {
  if (isEighthPeriodTask(t)) return false;
  const hrFee = Number(t.homeroomFee) || 0;
  const total = Number(t.total) || 0;
  if (total === 0 && hrFee === 0) return true;
  const fee = String(t.feeType || '').trim();
  return (fee.includes('自理') || fee.includes('自費')) && total === 0;
}

function isPaidLeaveBucketTask(t, leaveTypeName) {
  if (isEighthPeriodTask(t) || isSelfPaidTask(t)) return false;
  return t.normalizedFeeType === leaveTypeName;
}

function buildNumberedRangeTasks(allTasks, startRoc, endRoc) {
  const inRange = allTasks
    .filter(t => {
      const d = String(t.date || '').trim();
      return d >= startRoc && d <= endRoc;
    })
    .sort((a, b) => {
      const da = String(a.date || '').trim();
      const db = String(b.date || '').trim();
      if (da !== db) return da.localeCompare(db);
      return (Number(a.period) || 0) - (Number(b.period) || 0);
    });

  const uniqueDates = Array.from(new Set(inRange.map(t => String(t.date || '').trim())));
  const datePrefixMap = {};
  uniqueDates.forEach((dt, idx) => {
    datePrefixMap[dt] = `D${String(idx + 1).padStart(2, '0')}`;
  });

  const daySeqCounter = {};
  return inRange.map(t => {
    const dt = String(t.date || '').trim();
    daySeqCounter[dt] = (daySeqCounter[dt] || 0) + 1;
    const prefix = datePrefixMap[dt] || 'D00';
    const seqStr = String(daySeqCounter[dt]).padStart(2, '0');
    const groupCode = `${prefix}-${seqStr}`;

    const isHr = isHomeroomOnlyTask(t);
    const is8 = isEighthPeriodTask(t);
    const rawHours = (t.hours !== undefined && t.hours !== null && t.hours !== '') ? Number(t.hours) : (isHr ? 0 : 1);
    const hours = isHr ? 0 : rawHours;
    const rate = Number(t.hourlyRate) || 0;
    const homeroomFee = Number(t.homeroomFee) || 0;
    const hourlyFee = hours * rate;
    const total = (t.totalAmount !== undefined && t.totalAmount !== null && t.totalAmount !== '')
      ? Number(t.totalAmount)
      : (hourlyFee + homeroomFee);

    const normalizedFeeType = typeof normalizeLeaveType === 'function'
      ? normalizeLeaveType(t.feeType, t.reason)
      : (t.feeType || '公假');
    const leaveCfg = typeof getLeaveTypeConfig === 'function'
      ? getLeaveTypeConfig(normalizedFeeType, t.reason)
      : { label: normalizedFeeType, badgeClass: 'bg-slate-100 text-slate-800 border border-slate-200' };

    const displayClassPeriod = isHr ? '代導' : (t.classPeriod || `${t.classId || ''}/${t.period || ''}`);
    const isSelf = !is8 && total === 0 && homeroomFee === 0;
    const bucketTab = (is8 || isSelf) ? '5-8' : (leaveCfg.reportTab || '5-1');
    const bucketLabel = is8
      ? '5-8 第8節(期末結算)'
      : (isSelf ? '5-8 自理($0)' : `${bucketTab} ${normalizedFeeType}`);

    return {
      ...t,
      groupCode,
      dateGroup: prefix,
      hours,
      rate,
      hourlyFee,
      homeroomFee,
      total,
      displayClassPeriod,
      isHomeroomOnly: isHr,
      isEighth: is8,
      isSelfPaid: isSelf,
      normalizedFeeType,
      leaveCfg,
      bucketTab,
      bucketLabel
    };
  });
}

// ==========================================
// 3. 5-0 頂部各分冊核對摘要表渲染
// ==========================================
function renderMasterSummaryBox(numberedRangeTasks) {
  const box = document.getElementById('reportMasterSummaryBox');
  if (!box) return;

  if (window.mod5State.subTab !== '5-0') {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  const paidTabs = ['5-1', '5-2', '5-3', '5-4', '5-5', '5-6'];
  let totalPaidCount = 0;
  let totalPaidHours = 0;
  let totalPaidHourly = 0;
  let totalPaidHomeroom = 0;
  let totalPaidAmt = 0;

  let rowsHtml = '';
  paidTabs.forEach(tabId => {
    const meta = REPORT_TAB_META[tabId];
    const items = numberedRangeTasks.filter(t => isPaidLeaveBucketTask(t, meta.leaveType));
    const cnt = items.length;
    const hrs = items.reduce((s, r) => s + r.hours, 0);
    const hFee = items.reduce((s, r) => s + r.hourlyFee, 0);
    const hrFee = items.reduce((s, r) => s + r.homeroomFee, 0);
    const amt = items.reduce((s, r) => s + r.total, 0);
    const cfg = typeof getLeaveTypeConfig === 'function' ? getLeaveTypeConfig(meta.leaveType) : { badgeClass: 'bg-slate-100 text-slate-800' };

    totalPaidCount += cnt;
    totalPaidHours += hrs;
    totalPaidHourly += hFee;
    totalPaidHomeroom += hrFee;
    totalPaidAmt += amt;

    rowsHtml += `
      <tr onclick="switchModule5SubTab('${tabId}')" class="hover:bg-indigo-50/50 cursor-pointer transition" title="點擊檢視【${tabId} ${meta.name}】獨立清冊">
        <td class="py-1.5 px-2 border border-slate-300 text-center font-mono font-bold text-indigo-700">${tabId}</td>
        <td class="py-1.5 px-2 border border-slate-300 text-left">
          <span class="inline-block px-1.5 py-0.2 rounded text-[11px] font-bold ${cfg.badgeClass}">${meta.name}</span>
        </td>
        <td class="py-1.5 px-2 border border-slate-300 text-center font-mono">${cnt}</td>
        <td class="py-1.5 px-2 border border-slate-300 text-center font-mono font-bold">${hrs}</td>
        <td class="py-1.5 px-2 border border-slate-300 text-right font-mono">$${hFee.toLocaleString()}</td>
        <td class="py-1.5 px-2 border border-slate-300 text-right font-mono">$${hrFee.toLocaleString()}</td>
        <td class="py-1.5 px-2 border border-slate-300 text-right font-mono font-black text-slate-900">$${amt.toLocaleString()}</td>
      </tr>
    `;
  });

  const nonMonthlyItems = numberedRangeTasks.filter(t => t.isEighth || t.isSelfPaid);
  const eighthItems = nonMonthlyItems.filter(t => t.isEighth);
  const selfItems = nonMonthlyItems.filter(t => t.isSelfPaid);
  const rates = typeof getFeishaRates === 'function' ? getFeishaRates() : { eighthHourlyRate: 500 };
  const eighthShiftAmt = eighthItems.reduce((s, r) => s + (r.rate > 0 ? r.rate : rates.eighthHourlyRate), 0);

  rowsHtml += `
    <tr onclick="switchModule5SubTab('5-8')" class="bg-purple-50/40 hover:bg-purple-50 cursor-pointer transition" title="點擊檢視【5-8 第8節與自費代扣】明細">
      <td class="py-1.5 px-2 border border-slate-300 text-center font-mono font-bold text-purple-800">5-8</td>
      <td class="py-1.5 px-2 border border-slate-300 text-left font-bold text-purple-900">
        第8節課輔 (${eighthItems.length}筆・期末結算 $${eighthShiftAmt.toLocaleString()}) ＋ 自理$0 (${selfItems.length}筆)
      </td>
      <td class="py-1.5 px-2 border border-slate-300 text-center font-mono">${nonMonthlyItems.length}</td>
      <td class="py-1.5 px-2 border border-slate-300 text-center font-mono">${nonMonthlyItems.reduce((s, r) => s + r.hours, 0)}</td>
      <td class="py-1.5 px-2 border border-slate-300 text-right font-mono text-slate-400">$0</td>
      <td class="py-1.5 px-2 border border-slate-300 text-right font-mono text-slate-400">$0</td>
      <td class="py-1.5 px-2 border border-slate-300 text-right font-mono font-bold text-slate-500">$0 (不計入當月公款)</td>
    </tr>
  `;

  box.innerHTML = `
    <div class="border border-indigo-200 rounded-xl bg-indigo-50/30 p-3">
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs font-black text-indigo-950">📋 各分冊核銷對帳總覽表（驗證：5-1～5-6 公款清冊 ＋ 5-8 第8節/自理 ＝ 本區間全部 ${numberedRangeTasks.length} 筆）</span>
        <span class="text-[11px] text-indigo-700 font-semibold no-print">點選任一列可直達該獨立印領清冊</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-xs bg-white border border-slate-300">
          <thead class="bg-slate-100 text-slate-700 font-bold">
            <tr>
              <th class="py-1.5 px-2 border border-slate-300 text-center w-16">分冊</th>
              <th class="py-1.5 px-2 border border-slate-300 text-left">假別 / 經費分冊名稱</th>
              <th class="py-1.5 px-2 border border-slate-300 text-center w-16">筆數</th>
              <th class="py-1.5 px-2 border border-slate-300 text-center w-16">節數</th>
              <th class="py-1.5 px-2 border border-slate-300 text-right w-24">鐘點費</th>
              <th class="py-1.5 px-2 border border-slate-300 text-right w-24">代導費</th>
              <th class="py-1.5 px-2 border border-slate-300 text-right w-36">當月公款實發小計</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot class="bg-indigo-100/70 font-black text-indigo-950">
            <tr>
              <td colspan="2" class="py-2 px-2 border border-slate-300 text-right">公款分冊（5-1～5-6）合計／全部紀錄總筆數：</td>
              <td class="py-2 px-2 border border-slate-300 text-center font-mono">${totalPaidCount} / ${numberedRangeTasks.length}</td>
              <td class="py-2 px-2 border border-slate-300 text-center font-mono">${totalPaidHours} 節</td>
              <td class="py-2 px-2 border border-slate-300 text-right font-mono">$${totalPaidHourly.toLocaleString()}</td>
              <td class="py-2 px-2 border border-slate-300 text-right font-mono">$${totalPaidHomeroom.toLocaleString()}</td>
              <td class="py-2 px-2 border border-slate-300 text-right font-mono text-indigo-900">$${totalPaidAmt.toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  `;
  box.classList.remove('hidden');
}

// ==========================================
// 4. 主報表渲染入口
// ==========================================
function renderReportTable() {
  updateGroupModeButtonsUI();

  const thead = document.getElementById('reportThead');
  const tbody = document.getElementById('reportTbody');
  const tfoot = document.getElementById('reportTfoot');
  const subTitleEl = document.getElementById('reportSubTitle');
  const periodEl = document.getElementById('reportMonthPeriod');
  if (!thead || !tbody || !tfoot) return;

  const tableEl = thead.closest('table');
  if (tableEl) {
    tableEl.style.tableLayout = 'fixed';
    const oldCg = tableEl.querySelector('colgroup');
    if (oldCg) oldCg.remove();
  }

  const startRoc = document.getElementById('reportStartDateInput')?.value.trim() || window.mod5State.start;
  const endRoc = document.getElementById('reportEndDateInput')?.value.trim() || window.mod5State.end;
  window.mod5State.start = startRoc;
  window.mod5State.end = endRoc;

  const tab = window.mod5State.subTab || '5-0';
  const mode = window.mod5State.groupMode || 'date';
  const meta = REPORT_TAB_META[tab] || REPORT_TAB_META['5-0'];

  const modeLabel = (tab === '5-7')
    ? '【固定兼課超鐘點核算】'
    : (mode === 'teacher' ? '【依人名分類・含日期編號】' : '【依日期分類・基本清冊】');

  if (subTitleEl) subTitleEl.textContent = meta.title;
  if (periodEl) {
    periodEl.textContent = `結算統計期間：民國 ${formatRocReadable(startRoc)} 至 ${formatRocReadable(endRoc)} 止　${modeLabel}`;
  }

  const allTasks = window.appData?.tasks || [];
  const numberedRangeTasks = buildNumberedRangeTasks(allTasks, startRoc, endRoc);

  updateReportTabBadges(numberedRangeTasks);
  renderMasterSummaryBox(numberedRangeTasks);

  let tableSpec = { widths: [], theadHtml: '', tbodyHtml: '', tfootHtml: '' };

  if (tab === '5-0') {
    const sf = window.mod5State.summaryFilter || 'all';
    const valid = sf === 'all'
      ? numberedRangeTasks
      : numberedRangeTasks.filter(t => t.normalizedFeeType === sf);
    tableSpec = (mode === 'teacher')
      ? buildTeacherGroupedSpec(valid, '5-0', true)
      : buildDateGroupedSpec(valid, '5-0', true);
  } else if (meta.leaveType) {
    const valid = numberedRangeTasks.filter(t => isPaidLeaveBucketTask(t, meta.leaveType));
    const skippedCount = numberedRangeTasks.filter(t => t.normalizedFeeType === meta.leaveType && (t.isEighth || t.isSelfPaid)).length;
    tableSpec = (mode === 'teacher')
      ? buildTeacherGroupedSpec(valid, tab, false, skippedCount)
      : buildDateGroupedSpec(valid, tab, false, skippedCount);
  } else if (tab === '5-7') {
    tableSpec = buildOverload5_7Spec(startRoc, endRoc);
  } else if (tab === '5-8') {
    const f58 = window.mod5State.filter58 || 'all';
    let valid = numberedRangeTasks.filter(t => t.isEighth || t.isSelfPaid);
    if (f58 === 'eighth') valid = valid.filter(t => t.isEighth);
    else if (f58 === 'self') valid = valid.filter(t => t.isSelfPaid);
    if (subTitleEl) {
      if (f58 === 'eighth') subTitleEl.textContent = '115學年度第1學期 第八節課後輔導代課異動結算清冊（代收代付專戶）';
      else if (f58 === 'self') subTitleEl.textContent = '115學年度第1學期 日間自理（$0）課務代課明細表（非公款）';
    }
    tableSpec = buildEighthAndSelf5_8Spec(valid, mode, f58);
  }

  if (tableEl && tableSpec.widths.length > 0) {
    const cg = document.createElement('colgroup');
    cg.innerHTML = tableSpec.widths.map(w => `<col style="width: ${w};">`).join('');
    tableEl.insertBefore(cg, tableEl.firstChild);
  }

  thead.innerHTML = tableSpec.theadHtml;
  tbody.innerHTML = tableSpec.tbodyHtml;
  tfoot.innerHTML = tableSpec.tfootHtml;
}

// ==========================================
// 5A. 依「日期分類為基本」(10 欄嚴格對齊，無簽章欄)
// ==========================================
function buildDateGroupedSpec(items, tabCode, isMasterView = false, excludedTo58Count = 0) {
  const widths = ['74px', '90px', '80px', '80px', '70px', 'auto', '56px', '78px', '78px', '88px'];
  const theadHtml = `
    <tr class="whitespace-nowrap">
      <th class="py-2 px-1.5 border border-slate-300 text-center">日期編號</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">代課日期</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">代課教師</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">被代教師</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">班級/節</th>
      <th class="py-2 px-2 border border-slate-300 text-left">假別、事由及核准文號</th>
      <th class="py-2 px-1 border border-slate-300 text-center">節數</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">鐘點費</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">代導費</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">${isMasterView ? '實發/性質' : '合計金額'}</th>
    </tr>
  `;

  if (!items || items.length === 0) {
    const note = excludedTo58Count > 0
      ? `<div class="mt-1 text-[11px] text-purple-700">（另有 ${excludedTo58Count} 筆屬於第 8 節課輔或 $0 自理，請見「5-8 第8節與自費代扣」分冊）</div>`
      : '';
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="10" class="py-8 text-center text-slate-400 border border-slate-300">本結算區間內尚無符合此項目（${tabCode}）之紀錄${note}</td></tr>`,
      tfootHtml: ''
    };
  }

  const byDate = {};
  items.forEach(item => {
    const dt = item.date || '未知日期';
    if (!byDate[dt]) byDate[dt] = [];
    byDate[dt].push(item);
  });

  let tbodyHtml = '';
  let grandHours = 0;
  let grandHourlyFee = 0;
  let grandHomeroomFee = 0;
  let grandTotal = 0;

  Object.keys(byDate).sort().forEach(dt => {
    const dayRows = byDate[dt];
    let dayHours = 0;
    let dayTotal = 0;

    tbodyHtml += `
      <tr class="bg-indigo-50/80 font-bold text-indigo-950">
        <td colspan="10" class="py-1.5 px-3 border border-slate-300 text-left text-xs">
          📅 日期群組：${formatRocReadable(dt)}（共 ${dayRows.length} 筆，編號 ${dayRows[0].groupCode} ～ ${dayRows[dayRows.length - 1].groupCode}）
        </td>
      </tr>
    `;

    dayRows.forEach(r => {
      const effectiveHourly = (isMasterView && (r.isEighth || r.isSelfPaid)) ? 0 : r.hourlyFee;
      const effectiveHomeroom = (isMasterView && (r.isEighth || r.isSelfPaid)) ? 0 : r.homeroomFee;
      const effectiveTotal = (isMasterView && (r.isEighth || r.isSelfPaid)) ? 0 : r.total;

      dayHours += r.hours;
      dayTotal += effectiveTotal;
      grandHours += r.hours;
      grandHourlyFee += effectiveHourly;
      grandHomeroomFee += effectiveHomeroom;
      grandTotal += effectiveTotal;

      const docPart = r.docNo ? ` <span class="text-slate-500 font-mono">[${r.docNo}]</span>` : '';
      const badgeCls = r.leaveCfg?.badgeClass || 'bg-slate-100 text-slate-800 border border-slate-200';
      const extraTag = r.isEighth
        ? '<span class="inline-block px-1 py-0.2 rounded bg-purple-100 text-purple-900 border border-purple-200 font-bold mr-1">第8節</span>'
        : (r.isSelfPaid ? '<span class="inline-block px-1 py-0.2 rounded bg-slate-200 text-slate-700 font-bold mr-1">自理</span>' : '');
      const amountCell = (isMasterView && r.isEighth)
        ? `<span class="text-purple-700 font-bold text-[10px]">期末結算</span>`
        : ((isMasterView && r.isSelfPaid)
          ? `<span class="text-slate-400 font-semibold text-[10px]">$0 (自理)</span>`
          : `$${effectiveTotal.toLocaleString()}`);

      tbodyHtml += `
        <tr class="hover:bg-slate-50">
          <td class="py-2 px-1.5 border border-slate-300 text-center font-mono font-black text-indigo-700 bg-indigo-50/30 whitespace-nowrap">${r.groupCode}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${formatRocReadable(dt)}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-center font-black text-slate-900 whitespace-nowrap">${r.subTeacher || ''}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-center text-slate-700 whitespace-nowrap">${r.origTeacher || ''}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-center font-mono font-bold ${r.isHomeroomOnly ? 'text-amber-800 bg-amber-50/50' : 'text-slate-800'} whitespace-nowrap">${r.displayClassPeriod}</td>
          <td class="py-2 px-2 border border-slate-300 text-left text-[11px] leading-snug break-words">
            <span class="inline-block px-1.5 py-0.2 rounded ${badgeCls} font-bold mr-1">${r.normalizedFeeType}</span>${extraTag}<span>${r.reason || ''}${docPart}</span>
          </td>
          <td class="py-2 px-1 border border-slate-300 text-center font-mono font-bold whitespace-nowrap">${r.hours}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${effectiveHourly.toLocaleString()}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${effectiveHomeroom.toLocaleString()}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-right font-mono font-black text-slate-900 whitespace-nowrap">${amountCell}</td>
        </tr>
      `;
    });

    tbodyHtml += `
      <tr class="bg-slate-50 text-[11px] font-bold text-slate-700">
        <td colspan="6" class="py-1 px-3 border border-slate-300 text-right">${formatRocReadable(dt)} 小計：</td>
        <td class="py-1 px-1 border border-slate-300 text-center font-mono whitespace-nowrap">${dayHours}</td>
        <td colspan="2" class="py-1 px-1.5 border border-slate-300"></td>
        <td class="py-1 px-1.5 border border-slate-300 text-right font-mono text-indigo-900 whitespace-nowrap">$${dayTotal.toLocaleString()}</td>
      </tr>
    `;
  });

  const footnoteRow = excludedTo58Count > 0 ? `
    <tr class="bg-purple-50/50 text-[11px] text-purple-900">
      <td colspan="10" class="py-1.5 px-3 border border-slate-300 text-right">
        ※ 註：本假別另有 ${excludedTo58Count} 筆屬於第 8 節課輔或 $0 自理紀錄，已獨立分流至「5-8 第8節與自費代扣」清冊（避免重複請領）。
      </td>
    </tr>
  ` : '';

  const tfootHtml = `
    <tr class="font-black text-slate-900 bg-slate-100">
      <td colspan="6" class="py-2.5 px-3 border border-slate-300 text-right">${isMasterView ? '本統整總冊當月公款實發合計（新臺幣）：' : '本清冊合計金額（新臺幣）：'}</td>
      <td class="py-2.5 px-1 border border-slate-300 text-center font-mono whitespace-nowrap">${grandHours} 節</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${grandHourlyFee.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${grandHomeroomFee.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-indigo-900 whitespace-nowrap">$${grandTotal.toLocaleString()}</td>
    </tr>
    ${footnoteRow}
  `;

  return { widths, theadHtml, tbodyHtml, tfootHtml };
}

// ==========================================
// 5B. 依「人名分類」(8 欄嚴格對齊，附帶 [D01-01] 日期編號)
// ==========================================
function buildTeacherGroupedSpec(items, tabCode, isMasterView = false, excludedTo58Count = 0) {
  const widths = ['50px', '84px', '86px', 'auto', '66px', '86px', '86px', '94px'];
  const theadHtml = `
    <tr class="whitespace-nowrap">
      <th class="py-2 px-1.5 border border-slate-300 text-center">序號</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">代課教師</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">職稱</th>
      <th class="py-2 px-2 border border-slate-300 text-left">日期編號、假別、代課日期、班級/節及文號明細</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">總節數</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">鐘點費小計</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">代理導師費</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">實領總額</th>
    </tr>
  `;

  if (!items || items.length === 0) {
    const note = excludedTo58Count > 0
      ? `<div class="mt-1 text-[11px] text-purple-700">（另有 ${excludedTo58Count} 筆屬於第 8 節課輔或 $0 自理，請見「5-8 第8節與自費代扣」分冊）</div>`
      : '';
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="8" class="py-8 text-center text-slate-400 border border-slate-300">本結算區間內尚無符合此項目（${tabCode}）之紀錄${note}</td></tr>`,
      tfootHtml: ''
    };
  }

  const grouped = {};
  items.forEach(t => {
    const teacher = t.subTeacher || '未具名';
    if (!grouped[teacher]) {
      grouped[teacher] = {
        teacher,
        title: t.subTitle || window.TEACHER_ROSTER?.[teacher]?.title || '教師',
        details: [],
        totalHours: 0,
        hourlyFeeSum: 0,
        homeroomFeeSum: 0,
        totalSum: 0
      };
    }

    const effectiveHourly = (isMasterView && (t.isEighth || t.isSelfPaid)) ? 0 : t.hourlyFee;
    const effectiveHomeroom = (isMasterView && (t.isEighth || t.isSelfPaid)) ? 0 : t.homeroomFee;
    const effectiveTotal = (isMasterView && (t.isEighth || t.isSelfPaid)) ? 0 : t.total;

    grouped[teacher].totalHours += t.hours;
    grouped[teacher].hourlyFeeSum += effectiveHourly;
    grouped[teacher].homeroomFeeSum += effectiveHomeroom;
    grouped[teacher].totalSum += effectiveTotal;

    const dShort = String(t.date).length === 7 ? `${t.date.slice(3, 5)}/${t.date.slice(5, 7)}` : t.date;
    const docTxt = t.docNo ? `[${t.docNo}]` : '';
    const ltTag = isMasterView ? `<span class="px-1 rounded ${t.leaveCfg?.badgeClass || 'bg-slate-100'} font-bold">${t.leaveCfg?.shortLabel || t.normalizedFeeType}</span> ` : '';
    const modeTag = t.isEighth ? '<span class="text-purple-700 font-bold">(第8節)</span>' : (t.isSelfPaid ? '<span class="text-slate-400">(自理)</span>' : '');
    grouped[teacher].details.push(`<span class="font-mono font-bold text-indigo-700">[${t.groupCode}]</span> ${ltTag}${dShort} ${t.displayClassPeriod}(代${t.origTeacher || ''})${modeTag}${docTxt}`);
  });

  let tbodyHtml = '';
  let grandHours = 0;
  let grandHourlyFee = 0;
  let grandHomeroomFee = 0;
  let grandTotal = 0;
  let idx = 0;

  Object.values(grouped).forEach(g => {
    idx++;
    grandHours += g.totalHours;
    grandHourlyFee += g.hourlyFeeSum;
    grandHomeroomFee += g.homeroomFeeSum;
    grandTotal += g.totalSum;

    tbodyHtml += `
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${idx}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-center font-black text-slate-900 whitespace-nowrap">${g.teacher}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-center text-slate-600 whitespace-nowrap">${g.title}</td>
        <td class="py-2.5 px-2 border border-slate-300 text-left leading-relaxed text-[11px] break-words">${g.details.join('；')}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono font-bold whitespace-nowrap">${g.totalHours}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${g.hourlyFeeSum.toLocaleString()}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${g.homeroomFeeSum.toLocaleString()}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono font-black text-slate-900 whitespace-nowrap">$${g.totalSum.toLocaleString()}</td>
      </tr>
    `;
  });

  const footnoteRow = excludedTo58Count > 0 ? `
    <tr class="bg-purple-50/50 text-[11px] text-purple-900">
      <td colspan="8" class="py-1.5 px-3 border border-slate-300 text-right">
        ※ 註：本假別另有 ${excludedTo58Count} 筆屬於第 8 節課輔或 $0 自理紀錄，已獨立分流至「5-8 第8節與自費代扣」清冊。
      </td>
    </tr>
  ` : '';

  const tfootHtml = `
    <tr class="font-black text-slate-900 bg-slate-100">
      <td colspan="4" class="py-2.5 px-3 border border-slate-300 text-right">${isMasterView ? '本統整總冊當月公款實發合計（新臺幣）：' : '本清冊合計金額（新臺幣）：'}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${grandHours} 節</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${grandHourlyFee.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${grandHomeroomFee.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-indigo-900 whitespace-nowrap">$${grandTotal.toLocaleString()}</td>
    </tr>
    ${footnoteRow}
  `;

  return { widths, theadHtml, tbodyHtml, tfootHtml };
}

// ==========================================
// 6. 5-7 兼課超鐘點印領清冊 (動態單價 ＋ 自動扣減停課/國定假日與請假節數)
// ==========================================
function computeOverload5_7Data(startRoc, endRoc) {
  const startDt = rocToDateObj(startRoc);
  const endDt = rocToDateObj(endRoc);
  const roster = window.TEACHER_ROSTER || {};
  const allTasks = window.appData?.tasks || [];
  const holidays = typeof getFeishaHolidays === 'function' ? getFeishaHolidays() : [];
  const holidayMap = {};
  holidays.forEach(h => { holidayMap[h.date] = h.name || '停課日'; });

  const rates = typeof getFeishaRates === 'function' ? getFeishaRates() : { overloadHourlyRate: 455 };
  const rate = Number(rates.overloadHourlyRate) || 455;
  const dayNames = ['', '週一', '週二', '週三', '週四', '週五'];

  if (!startDt || !endDt || startDt > endDt) {
    return { valid: false, rate, rows: [], holidaysInRange: [] };
  }

  // 逐日走訪區間內所有週一～週五，並比對停課日與請假紀錄
  const allWorkdays = []; // { roc, dow, isHoliday, holidayName }
  const holidaysInRange = [];
  const cur = new Date(startDt);
  while (cur <= endDt) {
    const dow = cur.getDay();
    if (dow >= 1 && dow <= 5) {
      const roc = `${cur.getFullYear() - 1911}${String(cur.getMonth() + 1).padStart(2, '0')}${String(cur.getDate()).padStart(2, '0')}`;
      const isHoliday = Boolean(holidayMap[roc]);
      if (isHoliday) {
        holidaysInRange.push({ date: roc, dow, name: holidayMap[roc] });
      }
      allWorkdays.push({ roc, dow, isHoliday, holidayName: holidayMap[roc] || '' });
    }
    cur.setDate(cur.getDate() + 1);
  }

  // 建立「請假教師＋日期＋節次」快速查詢表
  const leaveTaskMap = {};
  allTasks.forEach(t => {
    const d = String(t.date || '').trim();
    if (d < startRoc || d > endRoc) return;
    if (!t.origTeacher) return;
    const p = Number(t.period) || 0;
    if (p < 1 || p > 8) return;
    const key = `${t.origTeacher}|${d}|${p}`;
    const lt = typeof normalizeLeaveType === 'function' ? normalizeLeaveType(t.feeType, t.reason) : (t.feeType || '請假');
    leaveTaskMap[key] = lt;
  });

  const rows = [];
  Object.keys(roster).forEach(name => {
    const info = roster[name];
    const periods = Array.isArray(info.overloadPeriods) ? info.overloadPeriods : [];
    if (periods.length === 0 && (!info.overloadHours || Number(info.overloadHours) === 0)) return;

    const parsedSlots = periods.map(pStr => {
      const [dStr, pNum] = String(pStr).split('-');
      return { dow: parseInt(dStr, 10), period: parseInt(pNum, 10) };
    }).filter(s => s.dow >= 1 && s.dow <= 5 && s.period >= 1 && s.period <= 8);

    const readableSlots = parsedSlots.map(s => `${dayNames[s.dow]}第${s.period}節`);
    let grossHours = 0;
    let holidayDeduct = 0;
    let leaveDeduct = 0;
    const deductLogs = [];

    allWorkdays.forEach(wd => {
      parsedSlots.forEach(slot => {
        if (slot.dow !== wd.dow) return;
        grossHours++;
        const shortDate = `${wd.roc.slice(3, 5)}/${wd.roc.slice(5, 7)}`;
        if (wd.isHoliday) {
          holidayDeduct++;
          deductLogs.push(`<span class="text-amber-800">${shortDate}停課(${wd.holidayName})</span>`);
        } else {
          const leaveKey = `${name}|${wd.roc}|${slot.period}`;
          if (leaveTaskMap[leaveKey]) {
            leaveDeduct++;
            deductLogs.push(`<span class="text-rose-700">${shortDate}第${slot.period}節(${leaveTaskMap[leaveKey]})</span>`);
          }
        }
      });
    });

    const totalDeduct = holidayDeduct + leaveDeduct;
    const actualHours = Math.max(0, grossHours - totalDeduct);
    const totalAmt = actualHours * rate;

    rows.push({
      name,
      title: info.title || '',
      baseHours: info.baseHours || 16,
      weeklyOverload: periods.length,
      readableSlots,
      grossHours,
      holidayDeduct,
      leaveDeduct,
      totalDeduct,
      actualHours,
      rate,
      totalAmt,
      deductLogs
    });
  });

  return { valid: true, rate, rows, holidaysInRange };
}

function buildOverload5_7Spec(startRoc, endRoc) {
  const widths = ['46px', '76px', '82px', '56px', '62px', 'auto', '60px', '64px', '64px', '88px'];
  const theadHtml = `
    <tr class="whitespace-nowrap">
      <th class="py-2 px-1 border border-slate-300 text-center">序號</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">教師姓名</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">職稱</th>
      <th class="py-2 px-1 border border-slate-300 text-center">基本</th>
      <th class="py-2 px-1 border border-slate-300 text-center">週超額</th>
      <th class="py-2 px-2 border border-slate-300 text-left">固定兼課時段與停課／請假扣減明細</th>
      <th class="py-2 px-1 border border-slate-300 text-center">原計</th>
      <th class="py-2 px-1 border border-slate-300 text-center">扣減</th>
      <th class="py-2 px-1 border border-slate-300 text-center">實授</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">實領總額</th>
    </tr>
  `;

  const result = computeOverload5_7Data(startRoc, endRoc);
  if (!result.valid) {
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="10" class="py-8 text-center text-slate-400 border border-slate-300">請輸入有效的結算起訖日期</td></tr>`,
      tfootHtml: ''
    };
  }

  if (result.rows.length === 0) {
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="10" class="py-8 text-center text-slate-400 border border-slate-300">目前名冊中無設定固定兼課超鐘點教師</td></tr>`,
      tfootHtml: ''
    };
  }

  let tbodyHtml = '';
  let grandGross = 0;
  let grandDeduct = 0;
  let grandActual = 0;
  let grandAmount = 0;

  result.rows.forEach((r, idx) => {
    grandGross += r.grossHours;
    grandDeduct += r.totalDeduct;
    grandActual += r.actualHours;
    grandAmount += r.totalAmt;

    const deductLine = r.deductLogs.length > 0
      ? `<div class="mt-0.5 text-[10px]">扣減明細（停課${r.holidayDeduct}＋請假${r.leaveDeduct}）：${r.deductLogs.join('、')}</div>`
      : '<div class="mt-0.5 text-[10px] text-emerald-700">本區間無停課或超鐘點時段請假扣減</div>';

    tbodyHtml += `
      <tr class="hover:bg-slate-50">
        <td class="py-2 px-1 border border-slate-300 text-center font-mono whitespace-nowrap">${idx + 1}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-center font-black text-slate-900 whitespace-nowrap">${r.name}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-center text-slate-600 whitespace-nowrap">${r.title}</td>
        <td class="py-2 px-1 border border-slate-300 text-center font-mono whitespace-nowrap">${r.baseHours}</td>
        <td class="py-2 px-1 border border-slate-300 text-center font-mono font-bold text-amber-800 whitespace-nowrap">+${r.weeklyOverload}</td>
        <td class="py-2 px-2 border border-slate-300 text-left text-[11px] leading-snug break-words">
          <div class="font-semibold text-slate-800">${r.readableSlots.join('、') || '依課表排定'}</div>
          ${deductLine}
        </td>
        <td class="py-2 px-1 border border-slate-300 text-center font-mono text-slate-500 whitespace-nowrap">${r.grossHours}</td>
        <td class="py-2 px-1 border border-slate-300 text-center font-mono font-bold ${r.totalDeduct > 0 ? 'text-rose-700' : 'text-slate-400'} whitespace-nowrap">${r.totalDeduct > 0 ? '-' + r.totalDeduct : '0'}</td>
        <td class="py-2 px-1 border border-slate-300 text-center font-mono font-black text-indigo-900 whitespace-nowrap">${r.actualHours}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-right font-mono font-black text-slate-900 whitespace-nowrap" title="${r.actualHours} 節 × $${r.rate}">$${r.totalAmt.toLocaleString()}</td>
      </tr>
    `;
  });

  const holidaySummary = result.holidaysInRange.length > 0
    ? `本區間自動扣減停課日：${result.holidaysInRange.map(h => `${formatRocReadable(h.date)}(${h.name})`).join('、')}（可於模組 6 調整）`
    : '本區間無設定停課／國定假日（如需增設停課日，請至模組 6 調整）';

  const tfootHtml = `
    <tr class="font-black text-slate-900 bg-slate-100">
      <td colspan="6" class="py-2.5 px-3 border border-slate-300 text-right">兼課超鐘點合計（基準單價 $${result.rate}/節）：</td>
      <td class="py-2.5 px-1 border border-slate-300 text-center font-mono whitespace-nowrap">${grandGross}</td>
      <td class="py-2.5 px-1 border border-slate-300 text-center font-mono text-rose-700 whitespace-nowrap">${grandDeduct > 0 ? '-' + grandDeduct : '0'}</td>
      <td class="py-2.5 px-1 border border-slate-300 text-center font-mono text-indigo-900 whitespace-nowrap">${grandActual} 節</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-indigo-900 whitespace-nowrap">$${grandAmount.toLocaleString()}</td>
    </tr>
    <tr class="bg-amber-50/60 text-[11px] text-amber-950 font-semibold">
      <td colspan="10" class="py-1.5 px-3 border border-slate-300 text-left">📅 ${holidaySummary}；且已自動比對排代總冊扣減超鐘點時段請假節數。</td>
    </tr>
  `;

  return { widths, theadHtml, tbodyHtml, tfootHtml };
}

// ==========================================
// 7. 5-8 第八節課輔異動加減帳與日間自理分流清冊
// ==========================================
function buildEighthAndSelf5_8Spec(items, mode, filter58 = 'all') {
  const rates = typeof getFeishaRates === 'function'
    ? getFeishaRates()
    : { regularHourlyRate: 455, eighthHourlyRate: 500 };

  const resolveUnitRate = (t) => {
    if (t.isEighth) return (Number(t.rate) > 0) ? Number(t.rate) : rates.eighthHourlyRate;
    return 0; // 日間自理 ($0) 不計入第八節代收代付金額
  };

  if (mode === 'teacher') {
    const widths = ['50px', '84px', '86px', 'auto', '76px', '76px', '76px', '104px'];
    const lastColTitle = filter58 === 'self' ? '專戶增減額' : '第8節期末增減';
    const theadHtml = `
      <tr class="whitespace-nowrap">
        <th class="py-2 px-1.5 border border-slate-300 text-center">序號</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">教師姓名</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">職稱</th>
        <th class="py-2 px-2 border border-slate-300 text-left">第八節代課增減及日間自理明細 (含日期編號)</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">代課增加</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">請假減少</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">淨增減節數</th>
        <th class="py-2 px-1.5 border border-slate-300 text-right">${lastColTitle}</th>
      </tr>
    `;

    if (!items || items.length === 0) {
      return {
        widths,
        theadHtml,
        tbodyHtml: `<tr><td colspan="8" class="py-8 text-center text-slate-400 border border-slate-300">本結算區間內尚無符合此篩選條件之第 8 節課輔或自理紀錄</td></tr>`,
        tfootHtml: ''
      };
    }

    const teacherDelta = {};
    const ensureTeacher = (name) => {
      if (!name) return null;
      if (!teacherDelta[name]) {
        teacherDelta[name] = {
          name,
          title: window.TEACHER_ROSTER?.[name]?.title || '教師',
          plusHours: 0,
          minusHours: 0,
          eighthNetAmount: 0,
          selfNetHours: 0,
          logs: []
        };
      }
      return teacherDelta[name];
    };

    items.forEach(t => {
      const unitRate = resolveUnitRate(t);
      const dShort = String(t.date).length === 7 ? `${t.date.slice(3, 5)}/${t.date.slice(5, 7)}` : t.date;
      const hrs = t.hours || 1;
      const typeTag = t.isEighth ? '<span class="text-purple-700 font-bold">第8節</span>' : '<span class="text-slate-500">自理</span>';

      const subObj = ensureTeacher(t.subTeacher);
      if (subObj) {
        subObj.plusHours += hrs;
        if (t.isEighth) subObj.eighthNetAmount += unitRate * hrs;
        else subObj.selfNetHours += hrs;
        subObj.logs.push(`<span class="font-mono font-bold text-indigo-700">[${t.groupCode}]</span> ${dShort} ${t.displayClassPeriod}(${typeTag}・${t.normalizedFeeType}) <span class="text-emerald-700 font-bold">(+${hrs}節 代${t.origTeacher || ''})</span>`);
      }

      const origObj = ensureTeacher(t.origTeacher);
      if (origObj) {
        origObj.minusHours += hrs;
        if (t.isEighth) origObj.eighthNetAmount -= unitRate * hrs;
        else origObj.selfNetHours -= hrs;
        origObj.logs.push(`<span class="font-mono font-bold text-indigo-700">[${t.groupCode}]</span> ${dShort} ${t.displayClassPeriod}(${typeTag}・${t.normalizedFeeType}) <span class="text-rose-700 font-bold">(-${hrs}節 由${t.subTeacher || ''}代)</span>`);
      }
    });

    let tbodyHtml = '';
    let idx = 0;
    Object.values(teacherDelta).forEach(td => {
      idx++;
      const netH = td.plusHours - td.minusHours;
      const netHStr = netH > 0 ? `+${netH}` : `${netH}`;
      const netAmtStr = td.eighthNetAmount > 0
        ? `+$${td.eighthNetAmount.toLocaleString()}`
        : (td.eighthNetAmount < 0 ? `-$${Math.abs(td.eighthNetAmount).toLocaleString()}` : '$0');
      const amtColor = td.eighthNetAmount > 0 ? 'text-emerald-800' : (td.eighthNetAmount < 0 ? 'text-rose-700' : 'text-slate-500');
      const selfNote = (filter58 !== 'eighth' && td.selfNetHours !== 0)
        ? `<div class="text-[10px] text-slate-400 font-normal">自理淨 ${td.selfNetHours > 0 ? '+' : ''}${td.selfNetHours} 節</div>`
        : '';

      tbodyHtml += `
        <tr class="hover:bg-slate-50">
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${idx}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-black text-slate-900 whitespace-nowrap">${td.name}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center text-slate-600 whitespace-nowrap">${td.title}</td>
          <td class="py-2.5 px-2 border border-slate-300 text-left leading-relaxed text-[11px] break-words">${td.logs.join('；')}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono font-bold text-emerald-700 whitespace-nowrap">+${td.plusHours}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono font-bold text-rose-700 whitespace-nowrap">-${td.minusHours}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono font-black whitespace-nowrap">${netHStr}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono font-black ${amtColor} whitespace-nowrap">${netAmtStr}${selfNote}</td>
        </tr>
      `;
    });

    const tfootHtml = `
      <tr class="font-bold text-slate-700 bg-slate-100 text-[11px]">
        <td colspan="8" class="py-2 px-3 border border-slate-300 text-right">
          ※ 期末金額欄僅統計「第 8 節課後輔導代收代付專戶」（基準 $${rates.eighthHourlyRate}/節），日間 $0 自理僅記節數不混入專戶金額。
        </td>
      </tr>
    `;

    return { widths, theadHtml, tbodyHtml, tfootHtml };
  }

  // 依日期分類
  const widths = ['74px', '90px', '72px', 'auto', '156px', '74px', '88px', '84px'];
  const theadHtml = `
    <tr class="whitespace-nowrap">
      <th class="py-2 px-1.5 border border-slate-300 text-center">日期編號</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">異動日期</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">班級/節</th>
      <th class="py-2 px-2 border border-slate-300 text-left">假別、事由及核准文號</th>
      <th class="py-2 px-2 border border-slate-300 text-center">節數加減異動</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">專戶單價</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">第8節增減額</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">當月公款實發</th>
    </tr>
  `;

  if (!items || items.length === 0) {
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="8" class="py-8 text-center text-slate-400 border border-slate-300">本結算區間內尚無符合此篩選條件之第 8 節課輔或自理紀錄</td></tr>`,
      tfootHtml: ''
    };
  }

  let tbodyHtml = '';
  let eighthCount = 0;
  let selfCount = 0;
  let totalEighthShiftAmount = 0;

  items.forEach(r => {
    const unitRate = resolveUnitRate(r);
    const hrs = r.hours || 1;
    const shiftAmt = unitRate * hrs;
    if (r.isEighth) {
      eighthCount++;
      totalEighthShiftAmount += shiftAmt;
    } else {
      selfCount++;
    }
    const ltBadge = `<span class="inline-block px-1.5 py-0.2 rounded ${r.leaveCfg?.badgeClass || 'bg-slate-200 text-slate-800'} font-bold mr-1">${r.normalizedFeeType}</span>`;
    const typeBadge = r.isEighth
      ? '<span class="inline-block px-1.5 py-0.2 rounded bg-purple-100 text-purple-900 font-bold mr-1">第8節專戶</span>'
      : '<span class="inline-block px-1.5 py-0.2 rounded bg-slate-200 text-slate-700 font-bold mr-1">日間自理</span>';
    const docPart = r.docNo ? ` <span class="text-slate-500 font-mono">[${r.docNo}]</span>` : '';

    tbodyHtml += `
      <tr class="hover:bg-slate-50">
        <td class="py-2 px-1.5 border border-slate-300 text-center font-mono font-black text-indigo-700 bg-indigo-50/30 whitespace-nowrap">${r.groupCode}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${formatRocReadable(r.date)}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-center font-mono font-bold ${r.isEighth ? 'text-purple-900' : 'text-slate-700'} whitespace-nowrap">${r.displayClassPeriod}</td>
        <td class="py-2 px-2 border border-slate-300 text-left text-[11px] leading-snug break-words">${ltBadge}${typeBadge}${r.reason || ''}${docPart}</td>
        <td class="py-2 px-2 border border-slate-300 text-center text-[11px] leading-tight">
          <div class="text-emerald-800 font-bold">${r.subTeacher || ''} (+${hrs}節)</div>
          <div class="text-rose-700 font-semibold">${r.origTeacher || ''} (-${hrs}節)</div>
        </td>
        <td class="py-2 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">${r.isEighth ? '$' + unitRate : '—'}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-right font-mono font-bold ${r.isEighth ? 'text-purple-900' : 'text-slate-400'} whitespace-nowrap">${r.isEighth ? '$' + shiftAmt.toLocaleString() : '$0 (非專戶)'}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-right font-mono text-slate-500 whitespace-nowrap">$0</td>
      </tr>
    `;
  });

  const tfootHtml = `
    <tr class="font-black text-slate-900 bg-slate-100">
      <td colspan="6" class="py-2.5 px-3 border border-slate-300 text-right">第 8 節課輔專戶（${eighthCount} 筆・基準 $${rates.eighthHourlyRate}）＋ 日間自理（${selfCount} 筆・不計專戶）合計：</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-purple-900 whitespace-nowrap">$${totalEighthShiftAmount.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-slate-600 whitespace-nowrap">$0</td>
    </tr>
  `;

  return { widths, theadHtml, tbodyHtml, tfootHtml };
}

// ==========================================
// 8. 匯出目前清冊（含統整核對總冊）為 CSV
// ==========================================
function exportCurrentReportToCsv() {
  const tab = window.mod5State.subTab || '5-0';
  const meta = REPORT_TAB_META[tab] || REPORT_TAB_META['5-0'];
  const startRoc = window.mod5State.start;
  const endRoc = window.mod5State.end;
  const allTasks = window.appData?.tasks || [];
  const numbered = buildNumberedRangeTasks(allTasks, startRoc, endRoc);

  const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  if (tab === '5-7') {
    const result = computeOverload5_7Data(startRoc, endRoc);
    if (!result.valid) {
      alert('⚠️ 結算日期區間無效，無法匯出！');
      return;
    }
    let csv = '\uFEFF教師姓名,職稱,基本節數,每週超鐘點,固定兼課時段,原計節數,停課扣減,請假扣減,本月實授節數,單價,實領總額\n';
    result.rows.forEach(r => {
      csv += [
        escapeCsv(r.name),
        escapeCsv(r.title),
        r.baseHours,
        r.weeklyOverload,
        escapeCsv(r.readableSlots.join('、')),
        r.grossHours,
        r.holidayDeduct,
        r.leaveDeduct,
        r.actualHours,
        r.rate,
        r.totalAmt
      ].join(',') + '\n';
    });
    triggerCsvDownload(csv, `飛沙國中_${tab}_${meta.name}_${startRoc}-${endRoc}.csv`);
    return;
  }

  let rows = [];
  if (tab === '5-0') {
    const sf = window.mod5State.summaryFilter || 'all';
    rows = sf === 'all' ? numbered : numbered.filter(t => t.normalizedFeeType === sf);
  } else if (meta.leaveType) {
    rows = numbered.filter(t => isPaidLeaveBucketTask(t, meta.leaveType));
  } else if (tab === '5-8') {
    const f58 = window.mod5State.filter58 || 'all';
    rows = numbered.filter(t => t.isEighth || t.isSelfPaid);
    if (f58 === 'eighth') rows = rows.filter(t => t.isEighth);
    else if (f58 === 'self') rows = rows.filter(t => t.isSelfPaid);
  }

  if (rows.length === 0) {
    alert(`目前【${tab} ${meta.name}】在 ${startRoc}～${endRoc} 區間內無資料可供匯出！`);
    return;
  }

  let csv = '\uFEFF日期編號,歸屬分冊,假別分類,原始假別,代課日期,代課教師,職稱,被代課教師,班級/節,核准文號,事由,節數,單價,鐘點費,代導費,當月公款實發\n';
  rows.forEach(r => {
    const monthlyPaid = (r.isEighth || r.isSelfPaid) ? 0 : r.total;
    csv += [
      escapeCsv(r.groupCode),
      escapeCsv(r.bucketLabel),
      escapeCsv(r.normalizedFeeType),
      escapeCsv(r.feeType || ''),
      escapeCsv(r.date),
      escapeCsv(r.subTeacher || ''),
      escapeCsv(r.subTitle || window.TEACHER_ROSTER?.[r.subTeacher]?.title || '教師'),
      escapeCsv(r.origTeacher || ''),
      escapeCsv(r.displayClassPeriod),
      escapeCsv(r.docNo || ''),
      escapeCsv(r.reason || ''),
      r.hours,
      r.rate,
      r.hourlyFee,
      r.homeroomFee,
      monthlyPaid
    ].join(',') + '\n';
  });

  triggerCsvDownload(csv, `飛沙國中_${tab}_${meta.name}_${startRoc}-${endRoc}.csv`);
}

function triggerCsvDownload(csvContent, filename) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==========================================
// 9. 月底核銷鎖定封存至雲端 ARCHIVE_SHEET_ID
// ==========================================
async function lockAndArchiveCurrentReport() {
  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role !== 'admin') {
    alert('❌ 權限限制：僅限課務組長可執行月結核銷封存！');
    return;
  }

  const tab = window.mod5State.subTab || '5-0';
  const meta = REPORT_TAB_META[tab] || REPORT_TAB_META['5-0'];
  const reportLabel = `${tab}_${meta.name}`;
  const startRoc = window.mod5State.start;
  const endRoc = window.mod5State.end;
  const rangeLabel = `${startRoc}~${endRoc}`;

  if (!window.confirm(`🔒 【確認鎖定並封存月結清冊】\n\n• 報表項目：${tab} ${meta.name}\n• 結算區間：${formatRocReadable(startRoc)} 至 ${formatRocReadable(endRoc)}\n\n系統將把目前結算結果寫入雲端封存試算表（Feisha_115_1_Archive）作為主計核銷備查快照。確定執行嗎？`)) {
    return;
  }

  const tbodyText = document.getElementById('reportTbody')?.innerText || '';
  const tfootText = document.getElementById('reportTfoot')?.innerText || '';

  if (typeof archiveMonthlyReportToCloud === 'function') {
    const res = await archiveMonthlyReportToCloud(
      reportLabel,
      rangeLabel,
      { bodyPreview: tbodyText.slice(0, 1500), totalSummary: tfootText },
      currentUser.teacherName || '教務組長'
    );
    if (res && res.success) {
      alert(`✅ 已成功將【${tab} ${meta.name} (${rangeLabel})】月結印領清冊封存至雲端封存庫！`);
    } else {
      alert('⚠️ 雲端封存未完成（可能處於離線模式）：' + (res?.error || '請確認網路連線'));
    }
  }
}

document.addEventListener('click', function(e) {
  if (e.target.closest('#tab-module5')) {
    setTimeout(renderReportTable, 30);
  }
});

// 啟動時同步確保最新函式掛載於全域
window.addEventListener('load', function() {
  window.switchModule5SubTab = switchModule5SubTab;
  window.onReportSummaryFilterChange = onReportSummaryFilterChange;
  window.setReportGroupMode = setReportGroupMode;
  window.setReportDateRange = setReportDateRange;
  window.onCustomReportDateChange = onCustomReportDateChange;
  window.renderReportTable = renderReportTable;
  window.exportCurrentReportToCsv = exportCurrentReportToCsv;
  window.lockAndArchiveCurrentReport = lockAndArchiveCurrentReport;
});

window.switchModule5SubTab = switchModule5SubTab;
window.onReportSummaryFilterChange = onReportSummaryFilterChange;
window.setReport58Filter = setReport58Filter;
window.setReportGroupMode = setReportGroupMode;
window.setReportDateRange = setReportDateRange;
window.onCustomReportDateChange = onCustomReportDateChange;
window.renderReportTable = renderReportTable;
window.exportCurrentReportToCsv = exportCurrentReportToCsv;
window.lockAndArchiveCurrentReport = lockAndArchiveCurrentReport;
