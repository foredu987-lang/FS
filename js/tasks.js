/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 標準 12 欄公課排代總冊引擎 (js/tasks.js)
 * 
 * 核心功能：
 * 1. 標準 12 欄清冊動態渲染與底部加總統計
 * 2. 多維度即時搜尋、假別篩選、月份篩選與表頭雙向排序
 * 3. CSV 智慧匯入：
 *    - 缺代課人／格式不完整列自動收集並跳出明細提醒視窗
 *    - 重複資料自動比對過濾 (日期 + 代課教師 + 被代教師 + 班級/節)，避免重複匯入
 *    - 忠實解析「代導」0節次與第8節異動紀錄，並自動批次寫入雲端試算表
 */

window.tasksSortState = {
  column: 'date',
  order: 'asc'
};

window.tasksFilterState = {
  keyword: '',
  feeType: 'all',
  month: 'all'
};

// ==========================================
// 1. 標準 12 欄清冊表格渲染主函式
// ==========================================
function renderTasksTable() {
  const tbody = document.getElementById('tasksTbody');
  const emptyHint = document.getElementById('tasksEmptyHint');
  if (!tbody) return;

  let tasks = window.appData?.tasks || [];

  const kw = (window.tasksFilterState.keyword || '').trim().toLowerCase();
  const feeFilter = window.tasksFilterState.feeType || 'all';
  const monthFilter = window.tasksFilterState.month || 'all';

  let filtered = tasks.filter(t => {
    if (kw) {
      const matchSub = (t.subTeacher || '').toLowerCase().includes(kw);
      const matchOrig = (t.origTeacher || '').toLowerCase().includes(kw);
      const matchReason = (t.reason || '').toLowerCase().includes(kw);
      const matchDoc = (t.docNo || '').toLowerCase().includes(kw);
      const matchClass = (t.classPeriod || `${t.classId}/${t.period}`).toLowerCase().includes(kw);
      if (!matchSub && !matchOrig && !matchReason && !matchDoc && !matchClass) return false;
    }

    if (feeFilter !== 'all' && t.feeType !== feeFilter) {
      return false;
    }

    if (monthFilter !== 'all') {
      const dStr = String(t.date).trim();
      if (!dStr.startsWith(monthFilter)) return false;
    }

    return true;
  });

  const col = window.tasksSortState.column;
  const order = window.tasksSortState.order;
  filtered.sort((a, b) => {
    let valA = a[col] || '';
    let valB = b[col] || '';

    if (col === 'hours' || col === 'hourlyRate' || col === 'homeroomFee' || col === 'totalAmount') {
      valA = Number(valA) || 0;
      valB = Number(valB) || 0;
    } else {
      valA = String(valA);
      valB = String(valB);
    }

    if (valA < valB) return order === 'asc' ? -1 : 1;
    if (valA > valB) return order === 'asc' ? 1 : -1;
    return 0;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    if (emptyHint) emptyHint.classList.remove('hidden');
    renderTasksSummaryRow(0, 0, 0, 0);
    return;
  }

  if (emptyHint) emptyHint.classList.add('hidden');

  let html = '';
  let sumHours = 0;
  let sumHourlyFee = 0;
  let sumHomeroomFee = 0;
  let sumTotalAmount = 0;

  filtered.forEach((t) => {
    const hours = (t.hours !== undefined && t.hours !== null && t.hours !== '') ? Number(t.hours) : 1;
    const hourlyRate = Number(t.hourlyRate) || 0;
    const hourlyFee = hours * hourlyRate;
    const homeroomFee = Number(t.homeroomFee) || 0;
    const total = (t.totalAmount !== undefined && t.totalAmount !== null && t.totalAmount !== '') ? Number(t.totalAmount) : (hourlyFee + homeroomFee);

    sumHours += hours;
    sumHourlyFee += hourlyFee;
    sumHomeroomFee += homeroomFee;
    sumTotalAmount += total;

    const classPerStr = t.classPeriod || `${t.classId}/${t.period}`;
    const isPublic = String(t.feeType).includes('公') || String(t.feeType).includes('身心');

    html += `
      <tr class="hover:bg-slate-50 border-b border-slate-100 transition text-xs">
        <td class="py-2.5 px-3">
          <span class="px-2 py-0.5 rounded text-[11px] font-bold ${isPublic ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' : 'bg-slate-100 text-slate-700'}">
            ${t.feeType || '公假代課'}
          </span>
        </td>
        <td class="py-2.5 px-3 font-black text-emerald-900">
          ${t.subTeacher}
        </td>
        <td class="py-2.5 px-3 text-slate-500 font-medium">
          ${t.subTitle || '教師'}
        </td>
        <td class="py-2.5 px-3 font-mono text-[11px] text-slate-600 max-w-[130px] truncate" title="${t.docNo || ''}">
          ${t.docNo || '無'}
        </td>
        <td class="py-2.5 px-3 font-mono font-bold text-slate-800">
          ${t.date}
        </td>
        <td class="py-2.5 px-3 text-center font-mono font-bold text-slate-700">
          ${hours}
        </td>
        <td class="py-2.5 px-3 text-right font-mono font-semibold text-slate-700">
          $${hourlyFee.toLocaleString()}
        </td>
        <td class="py-2.5 px-3 text-right font-mono font-semibold text-slate-700">
          $${homeroomFee.toLocaleString()}
        </td>
        <td class="py-2.5 px-3 text-right font-mono font-black text-indigo-900 bg-indigo-50/40">
          $${total.toLocaleString()}
        </td>
        <td class="py-2.5 px-3 font-bold text-amber-900">
          ${t.origTeacher || '無'}
        </td>
        <td class="py-2.5 px-3 text-slate-600 max-w-[160px] truncate" title="${t.reason || ''}">
          ${t.reason || '無'}
        </td>
        <td class="py-2.5 px-3 font-mono font-bold text-indigo-700">
          ${classPerStr}
        </td>
        <td class="py-2.5 px-3 text-center">
          <button onclick="handleDeleteTask('${t.id}')" class="px-2 py-0.5 rounded text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-300 transition cursor-pointer" title="刪除此筆">
            ✕
          </button>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
  renderTasksSummaryRow(sumHours, sumHourlyFee, sumHomeroomFee, sumTotalAmount);
}

function renderTasksSummaryRow(sumH, sumHF, sumHR, sumTotal) {
  const tfoot = document.getElementById('tasksTfoot');
  if (!tfoot) return;

  tfoot.innerHTML = `
    <tr class="bg-slate-100 border-t-2 border-slate-300 font-bold text-xs text-slate-800">
      <td colspan="5" class="py-2.5 px-3 text-right font-black">合計統計：</td>
      <td class="py-2.5 px-3 text-center font-mono font-black text-indigo-900">${sumH} 節</td>
      <td class="py-2.5 px-3 text-right font-mono font-black text-slate-800">$${sumHF.toLocaleString()}</td>
      <td class="py-2.5 px-3 text-right font-mono font-black text-slate-800">$${sumHR.toLocaleString()}</td>
      <td class="py-2.5 px-3 text-right font-mono font-black text-emerald-800 bg-emerald-100/60">$${sumTotal.toLocaleString()}</td>
      <td colspan="4"></td>
    </tr>
  `;
}

// ==========================================
// 2. 排序與篩選事件處理
// ==========================================
function sortTasksBy(colName) {
  if (window.tasksSortState.column === colName) {
    window.tasksSortState.order = window.tasksSortState.order === 'asc' ? 'desc' : 'asc';
  } else {
    window.tasksSortState.column = colName;
    window.tasksSortState.order = 'asc';
  }
  renderTasksTable();
}

function onTasksKeywordChange(kw) {
  window.tasksFilterState.keyword = kw;
  renderTasksTable();
}

function onTasksFeeFilterChange(fee) {
  window.tasksFilterState.feeType = fee;
  renderTasksTable();
}

function onTasksMonthFilterChange(m) {
  window.tasksFilterState.month = m;
  renderTasksTable();
}

// ==========================================
// 3. 刪除與手動新增排代
// ==========================================
async function handleDeleteTask(taskId) {
  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role !== 'admin') {
    alert('❌ 權限限制：此操作僅限課務組長執行！');
    return;
  }

  const allTasks = window.appData?.tasks || [];
  const target = allTasks.find(t => t.id === taskId);
  if (!target) return;

  if (!window.confirm(`確定要刪除【${target.subTeacher}】代【${target.origTeacher}】在 ${target.date} 的這筆排代紀錄嗎？`)) {
    return;
  }

  const idx = allTasks.findIndex(t => t.id === taskId);
  if (idx > -1) {
    allTasks.splice(idx, 1);
  }

  try {
    localStorage.setItem('feisha_tasks_115_1', JSON.stringify(allTasks));
  } catch (err) {}

  renderTasksTable();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
  if (typeof renderMatrixView === 'function') renderMatrixView();
  if (typeof renderMatrixWeeklyAuditTable === 'function') renderMatrixWeeklyAuditTable();
  if (typeof renderReportTable === 'function') renderReportTable();

  if (typeof deleteTaskFromCloud === 'function') {
    await deleteTaskFromCloud(taskId);
  }
}

// ==========================================
// 4. CSV 下載空白範本與資料匯出
// ==========================================
function downloadCsvTemplate() {
  const header = "假別,代課教師,職稱,核准文號,代課日期,節數,鐘點費,代理導師費,合計,被代課教師,事由,班級/節\n";
  const sample1 = "公假代課,施銘權,教務組長,府教特字第11500123號,1151102,1,455,0,455,阮建安,特教專業研習公差,701/5\n";
  const sample2 = "公差派代,吳靜瑜,專任教師,府教社字第11500456號,1151103,1,455,0,455,蔡明振,帶隊參加國中語文競賽,801/4\n";
  const csvContent = "\uFEFF" + header + sample1 + sample2;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = "飛沙國中_標準12欄排代清冊_空白範本.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportTasksToCsv() {
  const tasks = window.appData?.tasks || [];
  if (tasks.length === 0) {
    alert('尚無排代資料可供匯出！');
    return;
  }

  let csv = "\uFEFF假別,代課教師,職稱,核准文號,代課日期,節數,鐘點費,代理導師費,合計,被代課教師,事由,班級/節\n";

  tasks.forEach(t => {
    const hours = (t.hours !== undefined && t.hours !== null && t.hours !== '') ? Number(t.hours) : 1;
    const hourlyRate = Number(t.hourlyRate) || 0;
    const hourlyFee = hours * hourlyRate;
    const homeroomFee = Number(t.homeroomFee) || 0;
    const total = (t.totalAmount !== undefined && t.totalAmount !== null && t.totalAmount !== '') ? Number(t.totalAmount) : (hourlyFee + homeroomFee);
    const classPer = t.classPeriod || `${t.classId}/${t.period}`;

    csv += `"${t.feeType || ''}","${t.subTeacher || ''}","${t.subTitle || ''}","${t.docNo || ''}","${t.date || ''}",${hours},${hourlyFee},${homeroomFee},${total},"${t.origTeacher || ''}","${t.reason || ''}","${classPer}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `飛沙國中_115-1_排代總冊_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==========================================
// 5. CSV 解析與匯入引擎 (含缺代課人提醒 ＋ 重複資料去重過濾)
// ==========================================
function buildTaskFingerprint(t) {
  const d = String(t.date || '').trim();
  const sub = String(t.subTeacher || '').trim();
  const orig = String(t.origTeacher || '').trim();
  const cp = String(t.classPeriod || `${t.classId || ''}/${t.period || ''}`).trim();
  return `${d}|${sub}|${orig}|${cp}`;
}

function parseCsvAndImport(csvText) {
  const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length <= 1) {
    alert('CSV 內容為空或僅有表頭！');
    return { importedTasks: [], missingSubWarnings: [], duplicateCount: 0 };
  }

  const existingTasks = window.appData?.tasks || [];
  const existingFingerprints = new Set(existingTasks.map(buildTaskFingerprint));

  const importedTasks = [];
  const missingSubWarnings = [];
  let duplicateCount = 0;
  const roster = window.TEACHER_ROSTER || {};

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    const cols = [];
    let insideQuote = false;
    let currentCell = '';

    for (let c = 0; c < rawLine.length; c++) {
      const char = rawLine[c];
      if (char === '"') {
        insideQuote = !insideQuote;
      } else if (char === ',' && !insideQuote) {
        cols.push(currentCell.trim());
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
    cols.push(currentCell.trim());

    if (cols.length < 5) continue;

    const feeType = (cols[0] || '').trim();
    const subTeacher = (cols[1] || '').trim();
    const subTitle = (cols[2] || '').trim() || roster[subTeacher]?.title || '教師';
    const docNo = (cols[3] || '').trim();
    let dateStr = String(cols[4] || '').replace(/[^0-9]/g, '');
    if (dateStr.length === 6) dateStr = '0' + dateStr;
    const rawHours = parseInt(cols[5], 10);
    const hours = isNaN(rawHours) ? 1 : rawHours;
    let hourlyRate = parseInt(cols[6], 10);
    if (isNaN(hourlyRate)) hourlyRate = feeType.includes('公') ? 455 : 0;
    const homeroomFee = parseInt(cols[7], 10) || 0;
    const rawTotal = parseInt(cols[8], 10);
    const totalAmount = !isNaN(rawTotal) ? rawTotal : ((hours * hourlyRate) + homeroomFee);
    const origTeacher = (cols[9] || '').trim();
    const reason = (cols[10] || '').trim();
    const rawClassPeriod = (cols[11] || '').trim();

    let classId = '';
    let period = 0;
    let normalizedClassPeriod = rawClassPeriod;

    if (rawClassPeriod === '代導' || rawClassPeriod.includes('導')) {
      classId = '代導';
      period = 0;
      normalizedClassPeriod = '代導';
    } else if (rawClassPeriod.includes('/')) {
      const parts = rawClassPeriod.split('/');
      classId = parts[0].trim();
      period = parseInt(parts[1].trim(), 10) || 1;
      normalizedClassPeriod = `${classId}/${period}`;
    } else if (rawClassPeriod) {
      classId = rawClassPeriod;
      period = 0;
      normalizedClassPeriod = rawClassPeriod;
    } else {
      classId = '701';
      period = 1;
      normalizedClassPeriod = '701/1';
    }

    // 1. 檢查是否「有請假／日期資料但缺少代課教師」-> 收集警告並略過
    if (!subTeacher) {
      if (dateStr || origTeacher || rawClassPeriod) {
        missingSubWarnings.push(
          `• 第 ${i + 1} 列：日期 ${dateStr || '(未填)'}｜被代課：${origTeacher || '(未填)'}｜班級/節：${normalizedClassPeriod || '(未填)'}`
        );
      }
      continue;
    }

    if (!dateStr) continue;

    const candidateObj = {
      id: 'TASK_' + Date.now().toString(36).toUpperCase() + '_' + i,
      semester: '115-1',
      feeType: feeType || '公假代課',
      subTeacher,
      subTitle,
      docNo,
      date: dateStr,
      period,
      classId,
      subject: '',
      hours,
      hourlyRate,
      homeroomFee,
      totalAmount,
      origTeacher,
      reason,
      calendarStatus: '未同步',
      classPeriod: normalizedClassPeriod
    };

    // 2. 重複資料指紋檢核（同時比對既有資料與本批檔案內部重複列）
    const fp = buildTaskFingerprint(candidateObj);
    if (existingFingerprints.has(fp)) {
      duplicateCount++;
      continue;
    }

    existingFingerprints.add(fp);
    importedTasks.push(candidateObj);
  }

  if (importedTasks.length > 0) {
    if (!window.appData) window.appData = { tasks: [] };
    if (!Array.isArray(window.appData.tasks)) window.appData.tasks = [];

    window.appData.tasks = importedTasks.concat(window.appData.tasks);
    try {
      localStorage.setItem('feisha_tasks_115_1', JSON.stringify(window.appData.tasks));
    } catch (e) {}

    renderTasksTable();
    if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
    if (typeof renderMatrixView === 'function') renderMatrixView();
    if (typeof renderMatrixWeeklyAuditTable === 'function') renderMatrixWeeklyAuditTable();
    if (typeof renderReportTable === 'function') renderReportTable();
  }

  return { importedTasks, missingSubWarnings, duplicateCount };
}

// ==========================================
// 6. CSV 上傳與手動新增排代對話框控制
// ==========================================
function openCsvUploadModal() {
  const modal = document.getElementById('csvUploadModal');
  if (modal) modal.classList.remove('hidden');
}

function closeCsvUploadModal() {
  const modal = document.getElementById('csvUploadModal');
  if (modal) modal.classList.add('hidden');
  const fileInput = document.getElementById('csvFileInput');
  if (fileInput) fileInput.value = '';
}

function handleCsvFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async function(evt) {
    const text = evt.target.result;
    const { importedTasks, missingSubWarnings, duplicateCount } = parseCsvAndImport(text);
    closeCsvUploadModal();

    let cloudMsg = '';
    if (importedTasks.length > 0 && typeof syncTasksBatchToCloud === 'function') {
      const res = await syncTasksBatchToCloud(importedTasks);
      if (res && res.success) {
        cloudMsg = `（已同步寫入雲端試算表新增 ${res.inserted ?? importedTasks.length} 筆）`;
      } else {
        cloudMsg = `（雲端同步未完成：${res?.error || '離線模式'}）`;
      }
    }

    // 組裝完整結果與警示訊息
    const summaryLines = [];
    if (importedTasks.length > 0) {
      summaryLines.push(`✅ 成功新增匯入 ${importedTasks.length} 筆標準 12 欄排代紀錄！${cloudMsg}`);
    } else {
      summaryLines.push('ℹ️ 本次沒有新增任何排代紀錄。');
    }

    if (duplicateCount > 0) {
      summaryLines.push(`\n🔄 重複資料自動過濾：已自動略過 ${duplicateCount} 筆系統內已存在的相同紀錄（避免重複計費）。`);
    }

    if (missingSubWarnings.length > 0) {
      summaryLines.push(`\n⚠️ 發現 ${missingSubWarnings.length} 筆「缺少代課教師」之不完整資料（未匯入，請補派或確認）：\n${missingSubWarnings.join('\n')}`);
    }

    alert(summaryLines.join('\n'));
  };
  reader.onerror = function() {
    alert('❌ 讀取 CSV 檔案失敗！');
  };
  reader.readAsText(file, 'utf-8');
}

function openAddTaskModal() {
  const modal = document.getElementById('addTaskModal');
  const subTeacherSel = document.getElementById('manualSubTeacher');
  const origTeacherSel = document.getElementById('manualOrigTeacher');
  if (!modal) return;

  const roster = window.TEACHER_ROSTER || {};
  if (subTeacherSel) {
    subTeacherSel.innerHTML = '<option value="">-- 請選擇代課教師 --</option>';
    Object.keys(roster).forEach(name => {
      subTeacherSel.add(new Option(`${name} (${roster[name]?.title || '教師'})`, name));
    });
  }
  if (origTeacherSel) {
    origTeacherSel.innerHTML = '<option value="">-- 請選擇被代課教師 --</option>';
    Object.keys(roster).forEach(name => {
      origTeacherSel.add(new Option(`${name} (${roster[name]?.title || '教師'})`, name));
    });
  }

  const dateInput = document.getElementById('manualDate');
  if (dateInput && !dateInput.value) {
    const now = new Date();
    const y = now.getFullYear() - 1911;
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    dateInput.value = `${y}${m}${d}`;
  }

  modal.classList.remove('hidden');
}

function closeAddTaskModal() {
  const modal = document.getElementById('addTaskModal');
  if (modal) modal.classList.add('hidden');
  const form = document.getElementById('manualAddTaskForm');
  if (form) form.reset();
}

async function handleManualAddTaskSubmit(e) {
  e.preventDefault();

  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role !== 'admin') {
    alert('❌ 權限限制：此功能僅限課務組長執行！');
    return;
  }

  const feeType = document.getElementById('manualFeeType')?.value || '公假代課';
  const subTeacher = document.getElementById('manualSubTeacher')?.value.trim();
  const origTeacher = document.getElementById('manualOrigTeacher')?.value.trim();
  const docNo = document.getElementById('manualDocNo')?.value.trim() || '';
  const dateStr = document.getElementById('manualDate')?.value.trim();
  const hours = parseInt(document.getElementById('manualHours')?.value, 10) || 1;
  const hourlyRate = parseInt(document.getElementById('manualHourlyRate')?.value, 10) || (feeType.includes('公') ? 455 : 0);
  const homeroomFee = parseInt(document.getElementById('manualHomeroomFee')?.value, 10) || 0;
  const classPeriod = document.getElementById('manualClassPeriod')?.value.trim() || '701/1';
  const reason = document.getElementById('manualReason')?.value.trim() || '';

  if (!subTeacher || !dateStr) {
    alert('⚠️ 代課教師與代課日期為必填欄位！');
    return;
  }

  if (origTeacher && origTeacher === subTeacher) {
    alert('❌ 【排代邏輯錯誤】：被代課教師與代課教師不能為同一人！');
    return;
  }

  let classId = '701';
  let period = 1;
  let normalizedCp = classPeriod;
  if (classPeriod === '代導' || classPeriod.includes('導')) {
    classId = '代導';
    period = 0;
    normalizedCp = '代導';
  } else if (classPeriod.includes('/')) {
    const parts = classPeriod.split('/');
    classId = parts[0].trim();
    period = parseInt(parts[1].trim(), 10) || 1;
    normalizedCp = `${classId}/${period}`;
  }

  const roster = window.TEACHER_ROSTER || {};
  const totalAmount = (hours * hourlyRate) + homeroomFee;

  const newTask = {
    id: 'TASK_' + Date.now().toString(36).toUpperCase(),
    semester: '115-1',
    feeType,
    subTeacher,
    subTitle: roster[subTeacher]?.title || '教師',
    docNo,
    date: dateStr,
    period,
    classId,
    subject: '',
    hours,
    hourlyRate,
    homeroomFee,
    totalAmount,
    origTeacher,
    reason,
    calendarStatus: '未同步',
    classPeriod: normalizedCp
  };

  // 重複檢核
  const existingTasks = window.appData?.tasks || [];
  const fp = buildTaskFingerprint(newTask);
  if (existingTasks.some(t => buildTaskFingerprint(t) === fp)) {
    alert(`⚠️ 【重複資料攔截】：系統內已存在【${subTeacher} 老師】於 ${dateStr} (${normalizedCp}) 代【${origTeacher || '無'}】的相同紀錄，無須重複新增！`);
    return;
  }

  if (!window.appData) window.appData = { tasks: [] };
  if (!Array.isArray(window.appData.tasks)) window.appData.tasks = [];
  window.appData.tasks.unshift(newTask);

  try {
    localStorage.setItem('feisha_tasks_115_1', JSON.stringify(window.appData.tasks));
  } catch (err) {}

  renderTasksTable();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
  if (typeof renderMatrixView === 'function') renderMatrixView();
  if (typeof renderMatrixWeeklyAuditTable === 'function') renderMatrixWeeklyAuditTable();
  if (typeof renderReportTable === 'function') renderReportTable();

  if (typeof syncTasksBatchToCloud === 'function') {
    await syncTasksBatchToCloud([newTask]);
  }

  alert(`✅ 成功手動新增排代紀錄並同步至雲端！\n【${subTeacher} 老師】代【${origTeacher || '無'}】於 ${dateStr} (${normalizedCp})。`);
  closeAddTaskModal();
}

window.renderTasksTable = renderTasksTable;
window.sortTasksBy = sortTasksBy;
window.onTasksKeywordChange = onTasksKeywordChange;
window.onTasksFeeFilterChange = onTasksFeeFilterChange;
window.onTasksMonthFilterChange = onTasksMonthFilterChange;
window.handleDeleteTask = handleDeleteTask;
window.downloadCsvTemplate = downloadCsvTemplate;
window.exportTasksToCsv = exportTasksToCsv;
window.parseCsvAndImport = parseCsvAndImport;
window.openCsvUploadModal = openCsvUploadModal;
window.closeCsvUploadModal = closeCsvUploadModal;
window.handleCsvFileSelect = handleCsvFileSelect;
window.openAddTaskModal = openAddTaskModal;
window.closeAddTaskModal = closeAddTaskModal;
window.handleManualAddTaskSubmit = handleManualAddTaskSubmit;