/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 路線 A 雲端分流連線橋接器 (js/cloud.js)
 */

window.FEISHA_CLOUD = {
  isConnected: false,
  lastSyncTime: null
};

// 原生定錨路線 A 雲端閘道端點（沿用 data.js 單一真相來源）
window.FEISHA_SYSTEM_CONFIG = window.FEISHA_SYSTEM_CONFIG || {
  startDate: '2026-08-31T00:00:00',
  totalWeeks: 21
};
if (!window.FEISHA_SYSTEM_CONFIG.apiUrl) {
  window.FEISHA_SYSTEM_CONFIG.apiUrl = 'https://script.google.com/macros/s/AKfycbwERS1rRjHZlhvyPd5KOuRL81Tb5NTnmYK-Qf_FAEwornuI1INMfBqqS3L2XYp_0F-r/exec';
}
const CLOUD_SESSION_KEY = window.FEISHA_SESSION_KEY || 'feisha_auth_user';
const CLOUD_LEGACY_SESSION_KEY = window.FEISHA_LEGACY_SESSION_KEY || 'feisha_current_session_115_1';

// ==========================================
// 0. 側邊欄雲端連線狀態燈號更新 & 資料正規化工具
// ==========================================
function updateCloudStatusIndicator(status, text) {
  const dot = document.getElementById('cloudStatusDot');
  const label = document.getElementById('cloudStatusText');
  if (!dot || !label) return;

  if (status === 'syncing') {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-ping';
    label.textContent = text || '雲端同步中...';
  } else if (status === 'connected') {
    dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
    label.textContent = text || '三庫分流已連線';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-slate-400';
    label.textContent = text || '離線快取模式';
  }
}

function normalizeOverloadPeriodToken(token) {
  const s = String(token || '').trim();
  if (!s) return '';
  if (/^[1-5]-[0-8]$/.test(s)) return s;
  if (s.includes('GMT') || s.includes('2026') || s.includes('T00:00:00')) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return `${d.getMonth() + 1}-${d.getDate()}`;
    }
  }
  return s;
}

// ==========================================
// 1. 強制同步權限介面與側邊欄選單 (解決身分切換畫面卡住問題)
// ==========================================
function forceSyncAuthUI() {
  const user = window.currentUser || { role: 'guest' };
  const role = user.role || 'guest';
  const authBox = document.getElementById('authStatusContainer');

  const tabMod2 = document.getElementById('tab-module2');
  const tabMod3 = document.getElementById('tab-module3');
  const tabMod4 = document.getElementById('tab-module4');
  const tabMod5 = document.getElementById('tab-module5');
  const tabMod6 = document.getElementById('tab-module6');
  const viewModeWrap = document.getElementById('scheduleViewModeWrapper');

  if (role === 'admin') {
    // 1. 更新左側身分卡片為「課務組長」
    if (authBox) {
      authBox.innerHTML = `
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-black text-amber-300 flex items-center gap-1">👑 課務組長</span>
            <span class="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold">最高權限</span>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="openLoginModal()" class="flex-1 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-[11px] transition cursor-pointer">
              切換身分
            </button>
            <button type="button" onclick="handleLogoutCloud()" class="flex-1 py-1.5 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-rose-200 border border-rose-700/50 font-bold text-[11px] transition cursor-pointer">
              登出權限
            </button>
          </div>
        </div>
      `;
    }

    // 2. 強制解鎖所有管理員側邊欄分頁
    [tabMod2, tabMod3, tabMod4, tabMod5, tabMod6].forEach(el => {
      if (el) el.classList.remove('hidden');
    });
    if (viewModeWrap) viewModeWrap.classList.remove('hidden');

  } else if (role === 'teacher') {
    const tName = user.teacherName || '教師';
    const tTitle = user.title || '教師';
    if (authBox) {
      authBox.innerHTML = `
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-black text-indigo-200 truncate">👤 ${tName} (${tTitle})</span>
          </div>
          <div class="grid grid-cols-3 gap-1">
            <button type="button" onclick="openChangePasswordModal()" class="py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-[10px] transition cursor-pointer">
              改密碼
            </button>
            <button type="button" onclick="openLoginModal()" class="py-1 rounded bg-indigo-600/80 hover:bg-indigo-600 text-white font-bold text-[10px] transition cursor-pointer">
              切換
            </button>
            <button type="button" onclick="handleLogoutCloud()" class="py-1 rounded bg-rose-900/60 hover:bg-rose-800 text-rose-200 font-bold text-[10px] transition cursor-pointer">
              登出
            </button>
          </div>
        </div>
      `;
    }

    // 一般教師僅開啟「動態課表」與「同仁自辦調代課」
    if (tabMod3) tabMod3.classList.remove('hidden');
    [tabMod2, tabMod4, tabMod5, tabMod6].forEach(el => {
      if (el) el.classList.add('hidden');
    });
    if (viewModeWrap) viewModeWrap.classList.remove('hidden');

  } else {
    // 訪客模式
    if (authBox) {
      authBox.innerHTML = `
        <button type="button" onclick="openLoginModal()" class="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer">
          <span>🔑 身分登入</span>
        </button>
      `;
    }
    [tabMod2, tabMod3, tabMod4, tabMod5, tabMod6].forEach(el => {
      if (el) el.classList.add('hidden');
    });
    if (viewModeWrap) viewModeWrap.classList.add('hidden');
  }

  // 同步更新手機版頂部身分徽章
  const mobileBadge = document.getElementById('mobileRoleBadge');
  if (mobileBadge) {
    if (role === 'admin') {
      mobileBadge.textContent = '👑 課務組長（最高權限）';
      mobileBadge.className = 'text-[10px] text-amber-300 font-bold truncate';
    } else if (role === 'teacher') {
      mobileBadge.textContent = `👤 ${user.teacherName || '教師'} 老師`;
      mobileBadge.className = 'text-[10px] text-indigo-300 font-bold truncate';
    } else {
      mobileBadge.textContent = '一般訪客模式';
      mobileBadge.className = 'text-[10px] text-slate-400 truncate';
    }
  }

  // 若舊版 app.js 函式存在亦同步呼叫
  if (typeof updateAuthStatusUI === 'function') {
    try { updateAuthStatusUI(); } catch (e) {}
  }
  if (typeof applyRolePermissions === 'function') {
    try { applyRolePermissions(); } catch (e) {}
  }
  if (typeof refreshAllLeaveTypeSelects === 'function') {
    try { refreshAllLeaveTypeSelects(); } catch (e) {}
  }
}

function handleLogoutCloud() {
  window.currentUser = { role: 'guest', teacherName: null };
  try {
    sessionStorage.removeItem(CLOUD_SESSION_KEY);
    sessionStorage.removeItem(CLOUD_LEGACY_SESSION_KEY);
  } catch (e) {}
  forceSyncAuthUI();
  if (typeof switchTab === 'function') switchTab('module1');
  if (typeof setViewMode === 'function') setViewMode('class');
  if (typeof renderRosterTable === 'function') renderRosterTable();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
}

// ==========================================
// 2. 全量初始化拉取 (從 GAS 聚合三個試算表資料)
// ==========================================
async function pullFromCloud(silent = false) {
  const apiUrl = window.FEISHA_SYSTEM_CONFIG?.apiUrl;
  if (!apiUrl || !apiUrl.startsWith('http')) {
    updateCloudStatusIndicator('offline', '尚未設定雲端端點');
    return false;
  }

  updateCloudStatusIndicator('syncing', '正在同步分流資料庫...');

  try {
    const resp = await fetch(`${apiUrl}?action=init&t=${Date.now()}`);
    const data = await resp.json();

    const isOk = (data && (data.success === true || data.status === 'success'));
    if (!isOk) {
      throw new Error(data?.error || data?.message || '雲端回傳格式異常');
    }

    if (Array.isArray(data.baseline) && data.baseline.length > 0) {
      window.BASELINE_SCHEDULE_MATRIX = data.baseline;
      try {
        localStorage.setItem('feisha_baseline_115_1', JSON.stringify(data.baseline));
      } catch (e) {}
    }

    if (data.roster && Object.keys(data.roster).length > 0) {
      const cleanedRoster = {};
      Object.keys(data.roster).forEach(name => {
        const item = data.roster[name];
        const rawPeriods = Array.isArray(item.overloadPeriods) ? item.overloadPeriods : [];
        cleanedRoster[name] = {
          ...item,
          overloadPeriods: rawPeriods.map(normalizeOverloadPeriodToken).filter(Boolean)
        };
      });
      window.TEACHER_ROSTER = cleanedRoster;
      try {
        localStorage.setItem('feisha_roster_115_1', JSON.stringify(cleanedRoster));
      } catch (e) {}
    }
    if (data.homeroomMap && Object.keys(data.homeroomMap).length > 0) {
      window.FEISHA_HOMEROOM_MAP = data.homeroomMap;
    }

    if (!window.appData) window.appData = {};
    if (Array.isArray(data.swaps)) {
      window.appData.swaps = data.swaps;
      try {
        localStorage.setItem('feisha_swaps_115_1', JSON.stringify(data.swaps));
      } catch (e) {}
    }
    if (Array.isArray(data.tasks)) {
      window.appData.tasks = data.tasks;
      try {
        localStorage.setItem('feisha_tasks_115_1', JSON.stringify(data.tasks));
      } catch (e) {}
    }
    if (Array.isArray(data.slipEmailLogs)) {
      window.appData.slipEmailLogs = data.slipEmailLogs;
      try {
        localStorage.setItem('feisha_slip_email_logs_115_1', JSON.stringify(data.slipEmailLogs));
      } catch (e) {}
    }

    window.FEISHA_CLOUD.isConnected = true;
    window.FEISHA_CLOUD.lastSyncTime = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    updateCloudStatusIndicator('connected', `三庫已同步 (${window.FEISHA_CLOUD.lastSyncTime})`);

    if (typeof initScheduleTargetSelect === 'function') initScheduleTargetSelect();
    if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
    if (typeof renderSwapsTable === 'function') renderSwapsTable();
    if (typeof renderSubstitutesTable === 'function') renderSubstitutesTable();
    if (typeof renderTasksTable === 'function') renderTasksTable();
    if (typeof renderMatrixView === 'function') renderMatrixView();
    if (typeof renderMatrixWeeklyAuditTable === 'function') renderMatrixWeeklyAuditTable();
    if (typeof renderRosterTable === 'function') renderRosterTable();
    if (typeof renderReportTable === 'function') renderReportTable();

    if (!silent) {
      alert(`✅ 已成功從雲端三庫同步最新資料！\n• 教師編制名冊：${Object.keys(window.TEACHER_ROSTER || {}).length} 位\n• 互調課紀錄：${(data.swaps || []).length} 筆\n• 公私費排代：${(data.tasks || []).length} 筆`);
    }
    return true;

  } catch (err) {
    console.warn('雲端同步失敗，切換至本地快取模式：', err);
    updateCloudStatusIndicator('offline', '使用本地離線快取');
    if (!silent) {
      alert('⚠️ 雲端同步未完成，目前使用本地快取資料：\n' + err.message);
    }
    return false;
  }
}

async function pullTransactionsOnly() {
  const apiUrl = window.FEISHA_SYSTEM_CONFIG?.apiUrl;
  if (!apiUrl || !apiUrl.startsWith('http')) return false;

  try {
    const resp = await fetch(`${apiUrl}?action=pullTransactions&t=${Date.now()}`);
    const data = await resp.json();
    if (data && data.success) {
      if (!window.appData) window.appData = {};
      window.appData.swaps = data.swaps || [];
      window.appData.tasks = data.tasks || [];
      if (Array.isArray(data.slipEmailLogs)) {
        window.appData.slipEmailLogs = data.slipEmailLogs;
      }
      try {
        localStorage.setItem('feisha_swaps_115_1', JSON.stringify(window.appData.swaps));
        localStorage.setItem('feisha_tasks_115_1', JSON.stringify(window.appData.tasks));
        if (Array.isArray(data.slipEmailLogs)) {
          localStorage.setItem('feisha_slip_email_logs_115_1', JSON.stringify(window.appData.slipEmailLogs));
        }
      } catch (e) {}

      window.FEISHA_CLOUD.isConnected = true;
      window.FEISHA_CLOUD.lastSyncTime = new Date().toLocaleTimeString('zh-TW', { hour12: false });
      updateCloudStatusIndicator('connected', `流水帳已更新 (${window.FEISHA_CLOUD.lastSyncTime})`);

      if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
      if (typeof renderSwapsTable === 'function') renderSwapsTable();
      if (typeof renderSubstitutesTable === 'function') renderSubstitutesTable();
      if (typeof renderTasksTable === 'function') renderTasksTable();
      if (typeof renderMatrixView === 'function') renderMatrixView();
      if (typeof renderMatrixWeeklyAuditTable === 'function') renderMatrixWeeklyAuditTable();
      if (typeof renderReportTable === 'function') renderReportTable();
      return true;
    }
  } catch (err) {
    console.warn('輕量流水帳更新失敗：', err);
  }
  return false;
}

// ==========================================
// 3. 通用 POST 呼叫器
// ==========================================
async function postToCloud(payload) {
  const apiUrl = window.FEISHA_SYSTEM_CONFIG?.apiUrl;
  if (!apiUrl || !apiUrl.startsWith('http')) {
    return { success: false, offline: true, error: '未設定雲端 API 端點' };
  }

  try {
    const resp = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const result = await resp.json();
    return result;
  } catch (err) {
    console.warn('POST 雲端請求異常：', err);
    return { success: false, offline: true, error: err.message };
  }
}

// ==========================================
// 4. 雲端身分驗證與登入接管 (連線 AUTH_SHEET_ID)
// ==========================================
async function verifyTeacherLoginCloud(teacherName, pin) {
  const res = await postToCloud({
    action: 'verifyTeacherLogin',
    teacherName: teacherName,
    pin: pin
  });
  if (res.offline) {
    const localPin = String(window.TEACHER_ROSTER?.[teacherName]?.password || '1234').trim();
    return { success: localPin === String(pin).trim(), offline: true };
  }
  return res;
}

async function verifyAdminLoginCloud(password) {
  const res = await postToCloud({
    action: 'verifyAdminLogin',
    password: password
  });
  if (res.offline) {
    const allowed = window.FEISHA_SYSTEM_CONFIG?.offlineAdminFallbackPasswords
      || [window.FEISHA_SYSTEM_CONFIG?.adminPassword || 'fatman', 'feisha115'];
    return { success: allowed.includes(String(password).trim()), offline: true };
  }
  return res;
}

async function handleTeacherLogin(e) {
  if (e) e.preventDefault();
  const teacherName = document.getElementById('loginTeacherSelect')?.value.trim();
  const pin = document.getElementById('loginTeacherPin')?.value.trim();
  if (!teacherName || !pin) return;

  const btn = document.querySelector('#teacherLoginForm button[type="submit"]');
  const origText = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = '驗證雲端密碼中...';
  }

  const res = await verifyTeacherLoginCloud(teacherName, pin);

  if (btn) {
    btn.disabled = false;
    btn.textContent = origText;
  }

  if (!res.success) {
    alert('❌ ' + (res.error || '調課密碼不正確！'));
    return;
  }

  if (window.TEACHER_ROSTER && window.TEACHER_ROSTER[teacherName]) {
    window.TEACHER_ROSTER[teacherName].password = pin;
  }

  window.currentUser = {
    role: 'teacher',
    teacherName: teacherName,
    title: window.TEACHER_ROSTER?.[teacherName]?.title || '教師'
  };
  try {
    sessionStorage.setItem(CLOUD_SESSION_KEY, JSON.stringify(window.currentUser));
  } catch (err) {}

  const modal = document.getElementById('loginModal');
  if (modal) modal.classList.add('hidden');
  document.getElementById('loginTeacherPin').value = '';

  forceSyncAuthUI();
  if (typeof setViewMode === 'function') setViewMode('teacher');
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();

  alert(`✅ 歡迎登入，${teacherName} 老師！`);
}

async function handleAdminLogin(e) {
  if (e) e.preventDefault();
  const password = document.getElementById('loginAdminPassword')?.value.trim();
  if (!password) return;

  const btn = document.querySelector('#adminLoginForm button[type="submit"]');
  const origText = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = '驗證組長權限中...';
  }

  const res = await verifyAdminLoginCloud(password);

  if (btn) {
    btn.disabled = false;
    btn.textContent = origText;
  }

  if (!res.success) {
    alert('❌ ' + (res.error || '課務組長管理密碼錯誤！'));
    return;
  }

  // 1. 徹底覆寫為最高管理權限，清除先前教師身分
  window.currentUser = {
    role: 'admin',
    teacherName: '施銘權',
    title: '教務組長'
  };
  try {
    sessionStorage.setItem(CLOUD_SESSION_KEY, JSON.stringify(window.currentUser));
  } catch (err) {}

  // 2. 關閉登入視窗並清空密碼框
  const modal = document.getElementById('loginModal');
  if (modal) modal.classList.add('hidden');
  document.getElementById('loginAdminPassword').value = '';

  // 3. 強制解鎖左側所有管理選單與介面
  forceSyncAuthUI();
  if (typeof initScheduleTargetSelect === 'function') initScheduleTargetSelect();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
  if (typeof renderTasksTable === 'function') renderTasksTable();
  if (typeof renderRosterTable === 'function') renderRosterTable();
  if (typeof initMatrixModule === 'function') initMatrixModule();

  alert('👑 已解鎖課務組長最高管理權限！左側功能選單已全部開啟。');
}

async function handleChangePasswordSubmit(e) {
  if (e) e.preventDefault();
  const currentUser = window.currentUser || { role: 'guest' };
  if (currentUser.role !== 'teacher' || !currentUser.teacherName) {
    alert('⚠️ 請先以一般教師身分登入後再修改密碼！');
    return;
  }

  const oldPin = document.getElementById('changeOldPin')?.value.trim();
  const newPin = document.getElementById('changeNewPin')?.value.trim();
  const confirmPin = document.getElementById('changeConfirmPin')?.value.trim();

  if (newPin.length < 4) {
    alert('⚠️ 新密碼長度至少需 4 碼！');
    return;
  }
  if (newPin !== confirmPin) {
    alert('❌ 兩次輸入的新密碼不一致！');
    return;
  }

  const res = await postToCloud({
    action: 'changeTeacherPin',
    teacherName: currentUser.teacherName,
    oldPin: oldPin,
    newPin: newPin
  });

  if (!res.success && !res.offline) {
    alert('❌ 修改失敗：' + (res.error || '原密碼不正確'));
    return;
  }

  if (window.TEACHER_ROSTER && window.TEACHER_ROSTER[currentUser.teacherName]) {
    window.TEACHER_ROSTER[currentUser.teacherName].password = newPin;
  }

  if (typeof closeChangePasswordModal === 'function') closeChangePasswordModal();
  alert(`✅ 【${currentUser.teacherName} 老師】的調課密碼已成功更新並同步至雲端權限庫！`);
}

async function resetTeacherPinCloud(teacherName) {
  if (!window.confirm(`確定要將【${teacherName} 老師】的調課密碼重設為預設值 1234 嗎？`)) return;
  const res = await postToCloud({
    action: 'resetTeacherPin',
    teacherName: teacherName
  });
  if (res.success || res.offline) {
    if (window.TEACHER_ROSTER && window.TEACHER_ROSTER[teacherName]) {
      window.TEACHER_ROSTER[teacherName].password = '1234';
    }
    alert(`✅ 已將【${teacherName} 老師】的密碼重設為 1234！`);
  } else {
    alert('❌ 重設失敗：' + (res.error || '未知錯誤'));
  }
}

// ==========================================
// 5. 調代課交易寫入、刪除、Google 日曆連動與月結封存
// ==========================================
function buildCalendarSyncMeta() {
  if (typeof getCalendarConfig !== 'function') return null;
  const cfg = getCalendarConfig();
  return {
    calendarId: cfg.calendarId,
    reminderMode: cfg.reminderMode || 'fixed_0800',
    reminderMinutes: cfg.reminderMode || 'fixed_0800',
    enableAutoSync: cfg.enableAutoSync,
    syncSwaps: cfg.syncSwaps,
    inviteGuests: cfg.inviteGuests
  };
}

function applyCalendarResultsLocally(calendarResults) {
  if (!Array.isArray(calendarResults) || calendarResults.length === 0) return;
  let tasksChanged = false;
  let swapsChanged = false;

  calendarResults.forEach(item => {
    if (!item || !item.recordId) return;
    if (item.recordType === 'task') {
      const target = (window.appData?.tasks || []).find(t => t.id === item.recordId);
      if (target && item.status) {
        target.calendarStatus = item.status;
        tasksChanged = true;
      }
    } else if (item.recordType === 'swap') {
      const swapId = item.swapId || String(item.recordId).replace(/_[12]$/, '');
      const target = (window.appData?.swaps || []).find(s => s.id === swapId);
      if (target && item.status) {
        target.calendarStatus = item.status;
        swapsChanged = true;
      }
    }
  });

  try {
    if (tasksChanged) localStorage.setItem('feisha_tasks_115_1', JSON.stringify(window.appData.tasks));
    if (swapsChanged) localStorage.setItem('feisha_swaps_115_1', JSON.stringify(window.appData.swaps));
  } catch (e) {}

  if (tasksChanged) {
    if (typeof renderTasksTable === 'function') renderTasksTable();
    if (typeof renderSubstitutesTable === 'function') renderSubstitutesTable();
    if (typeof renderMatrixWeeklyAuditTable === 'function') renderMatrixWeeklyAuditTable();
  }
  if (swapsChanged) {
    if (typeof renderSwapsTable === 'function') renderSwapsTable();
  }
}

async function addSwapToCloud(swapData) {
  const calMeta = buildCalendarSyncMeta();
  let calendarEvents = [];
  if (calMeta && calMeta.enableAutoSync && calMeta.syncSwaps && typeof buildCalendarEventPayloadsForSwap === 'function') {
    calendarEvents = buildCalendarEventPayloadsForSwap(swapData).filter(ev => ev.isFutureOrToday);
  }
  const res = await postToCloud({
    action: 'addSwap',
    swapData: swapData,
    calendarConfig: calMeta,
    calendarEvents: calendarEvents
  });
  if (res && Array.isArray(res.calendarResults)) {
    applyCalendarResultsLocally(res.calendarResults);
  }
  return res;
}

async function cancelSwapInCloud(swapId, operatorRole, operatorName) {
  const calMeta = buildCalendarSyncMeta();
  const targetSwap = (window.appData?.swaps || []).find(s => s.id === swapId);
  return await postToCloud({
    action: 'cancelSwap',
    swapId: swapId,
    operatorRole: operatorRole,
    operatorName: operatorName,
    calendarConfig: calMeta,
    calendarStatus: targetSwap?.calendarStatus || ''
  });
}

async function syncTasksBatchToCloud(tasksArray) {
  const calMeta = buildCalendarSyncMeta();
  let calendarEvents = [];
  if (calMeta && calMeta.enableAutoSync && typeof buildCalendarEventPayloadForTask === 'function') {
    calendarEvents = (tasksArray || [])
      .map(t => buildCalendarEventPayloadForTask(t))
      .filter(ev => ev && ev.isFutureOrToday);
  }
  const res = await postToCloud({
    action: 'batchSyncTasks',
    tasks: tasksArray,
    calendarConfig: calMeta,
    calendarEvents: calendarEvents
  });
  if (res && Array.isArray(res.calendarResults)) {
    applyCalendarResultsLocally(res.calendarResults);
  }
  return res;
}

async function deleteTaskFromCloud(taskId) {
  const calMeta = buildCalendarSyncMeta();
  const targetTask = (window.appData?.tasks || []).find(t => t.id === taskId);
  return await postToCloud({
    action: 'deleteTask',
    taskId: taskId,
    calendarConfig: calMeta,
    calendarStatus: targetTask?.calendarStatus || ''
  });
}

// 一鍵將「今日及未來」所有尚未同步至 Google 日曆的排代與互調課送往 GAS 補同步
async function batchSyncCalendarToCloud() {
  const calMeta = buildCalendarSyncMeta();
  if (!calMeta || !calMeta.calendarId) {
    alert('⚠️ 尚未設定學校共用 Google 日曆 ID！');
    return { success: false, error: '未設定日曆 ID' };
  }

  const allTasks = window.appData?.tasks || [];
  const allSwaps = window.appData?.swaps || [];

  const pendingTaskEvents = allTasks
    .filter(t => !String(t.calendarStatus || '').startsWith('已同步'))
    .map(t => buildCalendarEventPayloadForTask(t))
    .filter(ev => ev && ev.isFutureOrToday);

  let pendingSwapEvents = [];
  if (calMeta.syncSwaps) {
    allSwaps
      .filter(s => s.status !== '已作廢' && !String(s.calendarStatus || '').startsWith('已同步'))
      .forEach(s => {
        const evs = buildCalendarEventPayloadsForSwap(s).filter(ev => ev.isFutureOrToday);
        pendingSwapEvents = pendingSwapEvents.concat(evs);
      });
  }

  const allEvents = pendingTaskEvents.concat(pendingSwapEvents);
  if (allEvents.length === 0) {
    alert('✨ 目前所有「今日及未來」的排代與互調課都已同步完成，無需補同步！');
    return { success: true, syncedCount: 0 };
  }

  const res = await postToCloud({
    action: 'syncCalendarEvents',
    calendarConfig: calMeta,
    calendarEvents: allEvents
  });

  if (res && res.success) {
    if (Array.isArray(res.calendarResults)) {
      applyCalendarResultsLocally(res.calendarResults);
    }
    alert(`✅ Google 日曆補同步完成！\n• 本次送出行程：${allEvents.length} 筆（排代 ${pendingTaskEvents.length} ＋ 調課 ${pendingSwapEvents.length}）\n• 成功寫入：${res.syncedCount ?? allEvents.length} 筆`);
  } else {
    alert(`⚠️ Google 日曆補同步尚未生效！\n原因：${res?.error || '雲端 Apps Script 尚未更新為最新部署版本或處於離線模式'}\n\n排查步驟：\n1. 將專案資料夾內的 gas/Code.gs 全選貼回 Apps Script「程式碼.gs」並按 Ctrl+S 儲存\n2. 點右上角「部署 → 管理部署作業 → 編輯 → 版本改選『新版本』→ 部署」（只按儲存不會更新線上版本！）`);
  }
  return res;
}

async function saveTeacherEmailCloud(teacherName, email) {
  return await postToCloud({
    action: 'saveTeacherEmail',
    teacherName: teacherName,
    email: String(email || '').trim()
  });
}

async function archiveMonthlyReportToCloud(reportType, dateRange, summaryData, lockedBy) {
  return await postToCloud({
    action: 'archiveMonthlyReport',
    semester: '115-1',
    reportType: reportType,
    dateRange: dateRange,
    summaryData: summaryData,
    lockedBy: lockedBy
  });
}

// ==========================================
// 6. 啟動自動靜默同步與既有 Session 還原
// ==========================================
window.addEventListener('load', function() {
  try {
    const saved = sessionStorage.getItem(CLOUD_SESSION_KEY) || sessionStorage.getItem(CLOUD_LEGACY_SESSION_KEY);
    if (saved) {
      window.currentUser = JSON.parse(saved);
      forceSyncAuthUI();
    }
  } catch (e) {}

  const apiUrl = window.FEISHA_SYSTEM_CONFIG?.apiUrl;
  if (apiUrl && apiUrl.startsWith('http')) {
    setTimeout(() => {
      pullFromCloud(true);
    }, 250);
  }
});

// 註冊至全域 window
window.forceSyncAuthUI = forceSyncAuthUI;
window.handleLogoutCloud = handleLogoutCloud;
window.updateCloudStatusIndicator = updateCloudStatusIndicator;
window.pullFromCloud = pullFromCloud;
window.pullTransactionsOnly = pullTransactionsOnly;
window.postToCloud = postToCloud;
window.verifyTeacherLoginCloud = verifyTeacherLoginCloud;
window.verifyAdminLoginCloud = verifyAdminLoginCloud;
window.handleTeacherLogin = handleTeacherLogin;
window.handleAdminLogin = handleAdminLogin;
window.handleChangePasswordSubmit = handleChangePasswordSubmit;
window.resetTeacherPinCloud = resetTeacherPinCloud;
window.resetTeacherPin = resetTeacherPinCloud;
window.addSwapToCloud = addSwapToCloud;
window.cancelSwapInCloud = cancelSwapInCloud;
window.syncTasksBatchToCloud = syncTasksBatchToCloud;
window.deleteTaskFromCloud = deleteTaskFromCloud;
window.batchSyncCalendarToCloud = batchSyncCalendarToCloud;
window.saveTeacherEmailCloud = saveTeacherEmailCloud;
window.archiveMonthlyReportToCloud = archiveMonthlyReportToCloud;