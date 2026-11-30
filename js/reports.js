/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 月結公文核銷中心引擎 (js/reports.js)
 * 
 * 徹底根治殘影與錯位問題：
 * 1. 獨立渲染器隔離：棄用可能被舊版 app.js 覆寫或綁定事件之舊 ID/函式名，改由專屬渲染核心接管
 * 2. 每次渲染先徹底清空 <colgroup>、<thead>、<tbody>、<tfoot>，再同步寫入相同欄數之結構
 * 3. 支援 5-1 公假代課、5-2 兼課超鐘點、5-3 身心調適假、5-4 第八節異動與私人自理
 * 4. 支援「📅 依日期分類 (基本 D01-01...)」與「👤 依人名分類 (附帶 [D01-01] 編號)」雙視角即時切換
 */

window.mod5State = {
  subTab: '5-1',
  groupMode: 'date', // 'date' | 'teacher'
  start: '1150831',
  end: '1150930'
};

// ==========================================
// 1. 子頁籤、分類視角與日期區間控制
// ==========================================
function switchModule5SubTab(subTab) {
  window.mod5State.subTab = subTab;
  window.currentModule5SubTab = subTab;

  ['5-1', '5-2', '5-3', '5-4'].forEach(id => {
    const btn = document.getElementById(`subtab-${id}`);
    if (!btn) return;
    if (id === subTab) {
      btn.className = 'subtab-btn px-3 py-1.5 rounded-md bg-white shadow-xs text-indigo-700 font-bold transition cursor-pointer';
    } else {
      btn.className = 'subtab-btn px-3 py-1.5 rounded-md text-slate-500 hover:text-slate-800 transition font-semibold cursor-pointer';
    }
  });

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
// 2. 假別判斷與日期編號 (D01-01...) 建構器
// ==========================================
function isMentalHealthTask(t) {
  const fee = String(t.feeType || '').trim();
  const reason = String(t.reason || '').trim();
  return fee.includes('身心') || reason.includes('身心');
}

function isSelfPaidTask(t) {
  const fee = String(t.feeType || '').trim();
  return fee.includes('自理') || fee.includes('自費');
}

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

function isPublicNormalTask(t) {
  if (isMentalHealthTask(t) || isSelfPaidTask(t) || isEighthPeriodTask(t)) return false;
  const fee = String(t.feeType || '').trim();
  return fee.includes('公') || fee.includes('喪') || fee.includes('婚') || fee.includes('產') || Number(t.homeroomFee) > 0 || isHomeroomOnlyTask(t);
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
    const rawHours = (t.hours !== undefined && t.hours !== null && t.hours !== '') ? Number(t.hours) : (isHr ? 0 : 1);
    const hours = isHr ? 0 : rawHours;
    const rate = Number(t.hourlyRate) || 0;
    const homeroomFee = Number(t.homeroomFee) || 0;
    const hourlyFee = hours * rate;
    const total = (t.totalAmount !== undefined && t.totalAmount !== null && t.totalAmount !== '')
      ? Number(t.totalAmount)
      : (hourlyFee + homeroomFee);

    const displayClassPeriod = isHr ? '代導' : (t.classPeriod || `${t.classId || ''}/${t.period || ''}`);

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
      isHomeroomOnly: isHr
    };
  });
}

// ==========================================
// 3. 主報表渲染入口 (徹底重繪整張 table 內部結構，杜絕舊 colgroup 殘留)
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
  // 每次渲染前清除舊的 colgroup，確保欄數 100% 同步
  if (tableEl) {
    tableEl.style.tableLayout = 'fixed';
    const oldCg = tableEl.querySelector('colgroup');
    if (oldCg) oldCg.remove();
  }

  const startRoc = document.getElementById('reportStartDateInput')?.value.trim() || window.mod5State.start;
  const endRoc = document.getElementById('reportEndDateInput')?.value.trim() || window.mod5State.end;
  window.mod5State.start = startRoc;
  window.mod5State.end = endRoc;

  const tab = window.mod5State.subTab || '5-1';
  const mode = window.mod5State.groupMode || 'date';
  const modeLabel = (tab === '5-2')
    ? '【固定兼課超鐘點核算】'
    : (mode === 'teacher' ? '【依人名分類・含日期編號】' : '【依日期分類・基本清冊】');

  if (periodEl) {
    periodEl.textContent = `結算統計期間：民國 ${formatRocReadable(startRoc)} 至 ${formatRocReadable(endRoc)} 止　${modeLabel}`;
  }

  const allTasks = window.appData?.tasks || [];
  const numberedRangeTasks = buildNumberedRangeTasks(allTasks, startRoc, endRoc);

  let tableSpec = { widths: [], theadHtml: '', tbodyHtml: '', tfootHtml: '' };

  if (tab === '5-1') {
    if (subTitleEl) subTitleEl.textContent = '115學年度第1學期 教師公差假課務派代鐘點費印領清冊';
    const valid = numberedRangeTasks.filter(isPublicNormalTask);
    tableSpec = (mode === 'teacher')
      ? buildTeacherGroupedSpec(valid, '5-1')
      : buildDateGroupedSpec(valid, '5-1');
  } else if (tab === '5-2') {
    if (subTitleEl) subTitleEl.textContent = '115學年度第1學期 教師兼課（超鐘點）鐘點費印領清冊';
    tableSpec = buildOverload5_2Spec(startRoc, endRoc);
  } else if (tab === '5-3') {
    if (subTitleEl) subTitleEl.textContent = '115學年度第1學期 教師身心調適假專案印領清冊';
    const valid = numberedRangeTasks.filter(isMentalHealthTask);
    tableSpec = (mode === 'teacher')
      ? buildTeacherGroupedSpec(valid, '5-3')
      : buildDateGroupedSpec(valid, '5-3');
  } else if (tab === '5-4') {
    if (subTitleEl) subTitleEl.textContent = '115學年度第1學期 第八節課後輔導代課異動及私人自理結算明細表';
    const valid = numberedRangeTasks.filter(t => isEighthPeriodTask(t) || isSelfPaidTask(t));
    tableSpec = buildEighthAndSelf5_4Spec(valid, mode);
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
// 4A. 依「日期分類為基本」(10 欄嚴格對齊，無簽章欄)
// ==========================================
function buildDateGroupedSpec(items, tabCode) {
  const widths = ['74px', '90px', '80px', '80px', '70px', 'auto', '56px', '78px', '78px', '86px'];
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
      <th class="py-2 px-1.5 border border-slate-300 text-right">合計金額</th>
    </tr>
  `;

  if (!items || items.length === 0) {
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="10" class="py-8 text-center text-slate-400 border border-slate-300">本結算區間內尚無符合此項目（${tabCode}）之紀錄</td></tr>`,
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
      dayHours += r.hours;
      dayTotal += r.total;
      grandHours += r.hours;
      grandHourlyFee += r.hourlyFee;
      grandHomeroomFee += r.homeroomFee;
      grandTotal += r.total;

      const docPart = r.docNo ? ` <span class="text-slate-500 font-mono">[${r.docNo}]</span>` : '';
      const badgeCls = tabCode === '5-3'
        ? 'bg-purple-100 text-purple-900 border border-purple-200'
        : 'bg-slate-100 text-slate-800 border border-slate-200';

      tbodyHtml += `
        <tr class="hover:bg-slate-50">
          <td class="py-2 px-1.5 border border-slate-300 text-center font-mono font-black text-indigo-700 bg-indigo-50/30 whitespace-nowrap">${r.groupCode}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${formatRocReadable(dt)}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-center font-black text-slate-900 whitespace-nowrap">${r.subTeacher || ''}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-center text-slate-700 whitespace-nowrap">${r.origTeacher || ''}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-center font-mono font-bold ${r.isHomeroomOnly ? 'text-amber-800 bg-amber-50/50' : 'text-slate-800'} whitespace-nowrap">${r.displayClassPeriod}</td>
          <td class="py-2 px-2 border border-slate-300 text-left text-[11px] leading-snug break-words">
            <span class="inline-block px-1.5 py-0.2 rounded ${badgeCls} font-bold mr-1">${r.feeType || ''}</span>
            <span>${r.reason || ''}${docPart}</span>
          </td>
          <td class="py-2 px-1 border border-slate-300 text-center font-mono font-bold whitespace-nowrap">${r.hours}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${r.hourlyFee.toLocaleString()}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${r.homeroomFee.toLocaleString()}</td>
          <td class="py-2 px-1.5 border border-slate-300 text-right font-mono font-black text-slate-900 whitespace-nowrap">$${r.total.toLocaleString()}</td>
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

  const tfootHtml = `
    <tr class="font-black text-slate-900 bg-slate-100">
      <td colspan="6" class="py-2.5 px-3 border border-slate-300 text-right">本清冊合計金額（新臺幣）：</td>
      <td class="py-2.5 px-1 border border-slate-300 text-center font-mono whitespace-nowrap">${grandHours} 節</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${grandHourlyFee.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${grandHomeroomFee.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-indigo-900 whitespace-nowrap">$${grandTotal.toLocaleString()}</td>
    </tr>
  `;

  return { widths, theadHtml, tbodyHtml, tfootHtml };
}

// ==========================================
// 4B. 依「人名分類」(8 欄嚴格對齊，附帶 [D01-01] 日期編號，無簽章欄)
// ==========================================
function buildTeacherGroupedSpec(items, tabCode) {
  const widths = ['50px', '84px', '86px', 'auto', '66px', '86px', '86px', '94px'];
  const theadHtml = `
    <tr class="whitespace-nowrap">
      <th class="py-2 px-1.5 border border-slate-300 text-center">序號</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">代課教師</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">職稱</th>
      <th class="py-2 px-2 border border-slate-300 text-left">日期編號、代課日期、班級/節及文號明細</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">總節數</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">鐘點費小計</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">代理導師費</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">實領總額</th>
    </tr>
  `;

  if (!items || items.length === 0) {
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="8" class="py-8 text-center text-slate-400 border border-slate-300">本結算區間內尚無符合此項目（${tabCode}）之紀錄</td></tr>`,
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
    grouped[teacher].totalHours += t.hours;
    grouped[teacher].hourlyFeeSum += t.hourlyFee;
    grouped[teacher].homeroomFeeSum += t.homeroomFee;
    grouped[teacher].totalSum += t.total;

    const dShort = String(t.date).length === 7 ? `${t.date.slice(3, 5)}/${t.date.slice(5, 7)}` : t.date;
    const docTxt = t.docNo ? `[${t.docNo}]` : '';
    grouped[teacher].details.push(`<span class="font-mono font-bold text-indigo-700">[${t.groupCode}]</span> ${dShort} ${t.displayClassPeriod}(代${t.origTeacher || ''})${docTxt}`);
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

  const tfootHtml = `
    <tr class="font-black text-slate-900 bg-slate-100">
      <td colspan="4" class="py-2.5 px-3 border border-slate-300 text-right">本清冊合計金額（新臺幣）：</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${grandHours} 節</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${grandHourlyFee.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${grandHomeroomFee.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-indigo-900 whitespace-nowrap">$${grandTotal.toLocaleString()}</td>
    </tr>
  `;

  return { widths, theadHtml, tbodyHtml, tfootHtml };
}

// ==========================================
// 5. 5-2 兼課超鐘點印領清冊 (9 欄嚴格對齊，無簽章欄)
// ==========================================
function buildOverload5_2Spec(startRoc, endRoc) {
  const widths = ['50px', '86px', '90px', '74px', '78px', 'auto', '86px', '72px', '94px'];
  const theadHtml = `
    <tr class="whitespace-nowrap">
      <th class="py-2 px-1.5 border border-slate-300 text-center">序號</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">教師姓名</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">職稱</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">基本節數</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">每週超鐘點</th>
      <th class="py-2 px-2 border border-slate-300 text-left">固定兼課超鐘點時段</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">本月實授節數</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">單價</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">實領總額</th>
    </tr>
  `;

  const startDt = rocToDateObj(startRoc);
  const endDt = rocToDateObj(endRoc);
  const roster = window.TEACHER_ROSTER || {};
  const dayNames = ['', '週一', '週二', '週三', '週四', '週五'];

  if (!startDt || !endDt || startDt > endDt) {
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="9" class="py-8 text-center text-slate-400 border border-slate-300">請輸入有效的結算起訖日期</td></tr>`,
      tfootHtml: ''
    };
  }

  const weekdayCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const cur = new Date(startDt);
  while (cur <= endDt) {
    const dow = cur.getDay();
    if (dow >= 1 && dow <= 5) {
      weekdayCounts[dow]++;
    }
    cur.setDate(cur.getDate() + 1);
  }

  let tbodyHtml = '';
  let idx = 0;
  let grandTotalHours = 0;
  let grandTotalAmount = 0;

  Object.keys(roster).forEach(name => {
    const info = roster[name];
    const periods = Array.isArray(info.overloadPeriods) ? info.overloadPeriods : [];
    if (periods.length === 0 && (!info.overloadHours || Number(info.overloadHours) === 0)) return;

    idx++;
    let actualHours = 0;
    const readableSlots = [];

    periods.forEach(pStr => {
      const [dStr, pNum] = String(pStr).split('-');
      const d = parseInt(dStr, 10);
      if (d >= 1 && d <= 5) {
        actualHours += weekdayCounts[d];
        readableSlots.push(`${dayNames[d]}第${pNum}節`);
      }
    });

    const rate = 455;
    const totalAmt = actualHours * rate;
    grandTotalHours += actualHours;
    grandTotalAmount += totalAmt;

    tbodyHtml += `
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${idx}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-center font-black text-slate-900 whitespace-nowrap">${name}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-center text-slate-600 whitespace-nowrap">${info.title || ''}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${info.baseHours || 16}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono font-bold text-amber-800 whitespace-nowrap">+${periods.length}</td>
        <td class="py-2.5 px-2 border border-slate-300 text-left text-[11px]">${readableSlots.join('、') || '依課表排定'}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono font-bold whitespace-nowrap">${actualHours}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${rate}</td>
        <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono font-black text-slate-900 whitespace-nowrap">$${totalAmt.toLocaleString()}</td>
      </tr>
    `;
  });

  if (idx === 0) {
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="9" class="py-8 text-center text-slate-400 border border-slate-300">目前名冊中無設定固定兼課超鐘點教師</td></tr>`,
      tfootHtml: ''
    };
  }

  const tfootHtml = `
    <tr class="font-black text-slate-900 bg-slate-100">
      <td colspan="6" class="py-2.5 px-3 border border-slate-300 text-right">兼課超鐘點合計（已依區間上課日數核算）：</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${grandTotalHours} 節</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right">—</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-indigo-900 whitespace-nowrap">$${grandTotalAmount.toLocaleString()}</td>
    </tr>
  `;

  return { widths, theadHtml, tbodyHtml, tfootHtml };
}

// ==========================================
// 6. 5-4 第八節課輔異動加減帳與私人自理清冊 (8 欄嚴格對齊)
// ==========================================
function buildEighthAndSelf5_4Spec(items, mode) {
  if (mode === 'teacher') {
    const widths = ['50px', '84px', '86px', 'auto', '76px', '76px', '76px', '96px'];
    const theadHtml = `
      <tr class="whitespace-nowrap">
        <th class="py-2 px-1.5 border border-slate-300 text-center">序號</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">教師姓名</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">職稱</th>
        <th class="py-2 px-2 border border-slate-300 text-left">第八節代課增減及私人自理明細 (含日期編號)</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">代課增加</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">請假減少</th>
        <th class="py-2 px-1.5 border border-slate-300 text-center">淨增減節數</th>
        <th class="py-2 px-1.5 border border-slate-300 text-right">期末增減金額</th>
      </tr>
    `;

    if (!items || items.length === 0) {
      return {
        widths,
        theadHtml,
        tbodyHtml: `<tr><td colspan="8" class="py-8 text-center text-slate-400 border border-slate-300">本結算區間內尚無第 8 節課輔異動或私人自理紀錄</td></tr>`,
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
          netAmount: 0,
          logs: []
        };
      }
      return teacherDelta[name];
    };

    items.forEach(t => {
      const is8 = isEighthPeriodTask(t);
      const unitRate = is8 ? 500 : (Number(t.rate) || 455);
      const dShort = String(t.date).length === 7 ? `${t.date.slice(3, 5)}/${t.date.slice(5, 7)}` : t.date;

      const subObj = ensureTeacher(t.subTeacher);
      if (subObj) {
        subObj.plusHours += 1;
        subObj.netAmount += unitRate;
        subObj.logs.push(`<span class="font-mono font-bold text-indigo-700">[${t.groupCode}]</span> ${dShort} ${t.displayClassPeriod} <span class="text-emerald-700 font-bold">(+1節 代${t.origTeacher || ''})</span>`);
      }

      const origObj = ensureTeacher(t.origTeacher);
      if (origObj) {
        origObj.minusHours += 1;
        origObj.netAmount -= unitRate;
        origObj.logs.push(`<span class="font-mono font-bold text-indigo-700">[${t.groupCode}]</span> ${dShort} ${t.displayClassPeriod} <span class="text-rose-700 font-bold">(-1節 由${t.subTeacher || ''}代)</span>`);
      }
    });

    let tbodyHtml = '';
    let idx = 0;
    Object.values(teacherDelta).forEach(td => {
      idx++;
      const netH = td.plusHours - td.minusHours;
      const netHStr = netH > 0 ? `+${netH}` : `${netH}`;
      const netAmtStr = td.netAmount > 0 ? `+$${td.netAmount.toLocaleString()}` : (td.netAmount < 0 ? `-$${Math.abs(td.netAmount).toLocaleString()}` : '$0');
      const amtColor = td.netAmount > 0 ? 'text-emerald-800' : (td.netAmount < 0 ? 'text-rose-700' : 'text-slate-700');

      tbodyHtml += `
        <tr class="hover:bg-slate-50">
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${idx}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-black text-slate-900 whitespace-nowrap">${td.name}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center text-slate-600 whitespace-nowrap">${td.title}</td>
          <td class="py-2.5 px-2 border border-slate-300 text-left leading-relaxed text-[11px] break-words">${td.logs.join('；')}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono font-bold text-emerald-700 whitespace-nowrap">+${td.plusHours}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono font-bold text-rose-700 whitespace-nowrap">-${td.minusHours}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-center font-mono font-black whitespace-nowrap">${netHStr}</td>
          <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono font-black ${amtColor} whitespace-nowrap">${netAmtStr}</td>
        </tr>
      `;
    });

    const tfootHtml = `
      <tr class="font-bold text-slate-700 bg-slate-100 text-[11px]">
        <td colspan="8" class="py-2 px-3 border border-slate-300 text-right">
          ※ 第八節課後輔導鐘點費（$500/節）當月印領清冊實發為 $0，本表作為期末代收代付鐘點費增減結算依據（全校淨增減總和為 $0）。
        </td>
      </tr>
    `;

    return { widths, theadHtml, tbodyHtml, tfootHtml };
  }

  // 依日期分類
  const widths = ['74px', '90px', '72px', 'auto', '156px', '70px', '84px', '88px'];
  const theadHtml = `
    <tr class="whitespace-nowrap">
      <th class="py-2 px-1.5 border border-slate-300 text-center">日期編號</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">異動日期</th>
      <th class="py-2 px-1.5 border border-slate-300 text-center">班級/節</th>
      <th class="py-2 px-2 border border-slate-300 text-left">假別、事由及核准文號</th>
      <th class="py-2 px-2 border border-slate-300 text-center">節數加減異動</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">單價標準</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">期末增減額</th>
      <th class="py-2 px-1.5 border border-slate-300 text-right">當月清冊實發</th>
    </tr>
  `;

  if (!items || items.length === 0) {
    return {
      widths,
      theadHtml,
      tbodyHtml: `<tr><td colspan="8" class="py-8 text-center text-slate-400 border border-slate-300">本結算區間內尚無第 8 節課輔異動或私人自理紀錄</td></tr>`,
      tfootHtml: ''
    };
  }

  let tbodyHtml = '';
  let totalShiftAmount = 0;

  items.forEach(r => {
    const is8 = isEighthPeriodTask(r);
    const unitRate = is8 ? 500 : (Number(r.rate) || 455);
    totalShiftAmount += unitRate;
    const typeBadge = is8
      ? '<span class="inline-block px-1.5 py-0.2 rounded bg-purple-100 text-purple-900 font-bold mr-1">第8節異動</span>'
      : '<span class="inline-block px-1.5 py-0.2 rounded bg-slate-200 text-slate-800 font-bold mr-1">私人自理</span>';
    const docPart = r.docNo ? ` <span class="text-slate-500 font-mono">[${r.docNo}]</span>` : '';

    tbodyHtml += `
      <tr class="hover:bg-slate-50">
        <td class="py-2 px-1.5 border border-slate-300 text-center font-mono font-black text-indigo-700 bg-indigo-50/30 whitespace-nowrap">${r.groupCode}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-center font-mono whitespace-nowrap">${formatRocReadable(r.date)}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-center font-mono font-bold text-purple-900 whitespace-nowrap">${r.displayClassPeriod}</td>
        <td class="py-2 px-2 border border-slate-300 text-left text-[11px] leading-snug break-words">${typeBadge}${r.reason || ''}${docPart}</td>
        <td class="py-2 px-2 border border-slate-300 text-center text-[11px] leading-tight">
          <div class="text-emerald-800 font-bold">${r.subTeacher || ''} (+1節)</div>
          <div class="text-rose-700 font-semibold">${r.origTeacher || ''} (-1節)</div>
        </td>
        <td class="py-2 px-1.5 border border-slate-300 text-right font-mono whitespace-nowrap">$${unitRate}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-right font-mono font-bold text-indigo-900 whitespace-nowrap">$${unitRate}</td>
        <td class="py-2 px-1.5 border border-slate-300 text-right font-mono text-slate-500 whitespace-nowrap">$0</td>
      </tr>
    `;
  });

  const tfootHtml = `
    <tr class="font-black text-slate-900 bg-slate-100">
      <td colspan="6" class="py-2.5 px-3 border border-slate-300 text-right">第八節課輔及自費異動合計（共 ${items.length} 節・期末增減結算）：</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-indigo-900 whitespace-nowrap">$${totalShiftAmount.toLocaleString()}</td>
      <td class="py-2.5 px-1.5 border border-slate-300 text-right font-mono text-slate-600 whitespace-nowrap">$0</td>
    </tr>
  `;

  return { widths, theadHtml, tbodyHtml, tfootHtml };
}

// ==========================================
// 7. 月底核銷鎖定封存至雲端 ARCHIVE_SHEET_ID
// ==========================================
async function lockAndArchiveCurrentReport() {
  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role !== 'admin') {
    alert('❌ 權限限制：僅限課務組長可執行月結核銷封存！');
    return;
  }

  const tab = window.mod5State.subTab || '5-1';
  const startRoc = window.mod5State.start;
  const endRoc = window.mod5State.end;
  const rangeLabel = `${startRoc}~${endRoc}`;

  if (!window.confirm(`🔒 【確認鎖定並封存月結清冊】\n\n• 報表項目：${tab}\n• 結算區間：${formatRocReadable(startRoc)} 至 ${formatRocReadable(endRoc)}\n\n系統將把目前結算結果寫入雲端封存試算表（Feisha_115_1_Archive）作為主計核銷備查快照。確定執行嗎？`)) {
    return;
  }

  const tbodyText = document.getElementById('reportTbody')?.innerText || '';
  const tfootText = document.getElementById('reportTfoot')?.innerText || '';

  if (typeof archiveMonthlyReportToCloud === 'function') {
    const res = await archiveMonthlyReportToCloud(
      tab,
      rangeLabel,
      { bodyPreview: tbodyText.slice(0, 1500), totalSummary: tfootText },
      currentUser.teacherName || '教務組長'
    );
    if (res && res.success) {
      alert(`✅ 已成功將【${tab} (${rangeLabel})】月結印領清冊封存至雲端封存庫！`);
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
  window.setReportGroupMode = setReportGroupMode;
  window.setReportDateRange = setReportDateRange;
  window.onCustomReportDateChange = onCustomReportDateChange;
  window.renderReportTable = renderReportTable;
  window.lockAndArchiveCurrentReport = lockAndArchiveCurrentReport;
});

window.switchModule5SubTab = switchModule5SubTab;
window.setReportGroupMode = setReportGroupMode;
window.setReportDateRange = setReportDateRange;
window.onCustomReportDateChange = onCustomReportDateChange;
window.renderReportTable = renderReportTable;
window.lockAndArchiveCurrentReport = lockAndArchiveCurrentReport;
