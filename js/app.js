/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 主控與 RBAC 門禁模組 (js/app.js)
 * 升級：左側側邊欄導航聯動、身分切換與樣式狀態維護
 */

const STORAGE_KEY_TASKS = 'feisha_tasks_115_1';
const STORAGE_KEY_SWAPS = 'feisha_swaps_115_1';
const STORAGE_KEY_CONFIG = 'feisha_config_115_1';
const STORAGE_KEY_CUSTOM_ROSTER = 'feisha_teacher_roster_115_1';
const STORAGE_KEY_SLIP_LOGS = 'feisha_slip_email_logs_115_1';
const SESSION_KEY_AUTH = window.FEISHA_SESSION_KEY || 'feisha_auth_user';
const LEGACY_SESSION_KEY_AUTH = window.FEISHA_LEGACY_SESSION_KEY || 'feisha_current_session_115_1';
const SESSION_KEY_SITE_GATE = 'feisha_site_gate_unlocked_115_1';

// ==========================================
// 首頁存取密碼門禁控制
// ==========================================
function initSiteEntryGate() {
  const gate = document.getElementById('siteEntryGate');
  if (!gate) return;
  let unlocked = false;
  try {
    unlocked = sessionStorage.getItem(SESSION_KEY_SITE_GATE) === '1';
  } catch (e) {}

  if (unlocked) {
    document.body.classList.remove('site-locked');
    gate.classList.add('hidden');
  } else {
    document.body.classList.add('site-locked');
    gate.classList.remove('hidden');
    const pwdInput = document.getElementById('siteEntryPasswordInput');
    if (pwdInput) setTimeout(() => pwdInput.focus(), 60);
  }
}

function handleSiteEntrySubmit(event) {
  if (event) event.preventDefault();
  const pwdInput = document.getElementById('siteEntryPasswordInput');
  const errEl = document.getElementById('siteEntryErrorMsg');
  const gate = document.getElementById('siteEntryGate');
  if (!pwdInput) return;

  const expected = (window.FEISHA_SYSTEM_CONFIG && window.FEISHA_SYSTEM_CONFIG.siteAccessPassword) || '@094504@';
  const entered = String(pwdInput.value || '').trim();

  if (entered === expected) {
    try {
      sessionStorage.setItem(SESSION_KEY_SITE_GATE, '1');
    } catch (e) {}
    if (errEl) errEl.classList.add('hidden');
    pwdInput.value = '';
    document.body.classList.remove('site-locked');
    if (gate) gate.classList.add('hidden');
  } else {
    if (errEl) errEl.classList.remove('hidden');
    pwdInput.focus();
    pwdInput.select();
  }
}

function toggleSiteGatePasswordVisibility() {
  const pwdInput = document.getElementById('siteEntryPasswordInput');
  const btn = document.getElementById('siteEntryTogglePwdBtn');
  if (!pwdInput) return;
  if (pwdInput.type === 'password') {
    pwdInput.type = 'text';
    if (btn) btn.textContent = '🙈';
  } else {
    pwdInput.type = 'password';
    if (btn) btn.textContent = '👁️';
  }
}

window.initSiteEntryGate = initSiteEntryGate;
window.handleSiteEntrySubmit = handleSiteEntrySubmit;
window.toggleSiteGatePasswordVisibility = toggleSiteGatePasswordVisibility;

// ==========================================
// 密碼輸入框即時「大小寫 ＋ 輸入法（中／英／其他）」雙狀態提醒
// 適用全站所有密碼欄（首頁門禁、教師/組長登入、修改密碼），相容桌機與手機軟鍵盤
// ==========================================
window._lastKnownCapsLock = null;
window._lastKnownImeMode = 'unknown'; // 'en' | 'zh' | 'other' | 'ime_pending' | 'unknown'

function initPasswordCaseIndicators() {
  const pwdIds = [
    'siteEntryPasswordInput',
    'loginTeacherPin',
    'loginAdminPassword',
    'changeOldPin',
    'changeNewPin',
    'changeConfirmPin'
  ];

  const uiMap = new Map();

  const classifyTextScript = (text) => {
    const str = String(text || '');
    if (!str) return null;
    // 中文漢字、注音符號、中文標點、全形英數符號
    if (/[\u4e00-\u9fff\u3400-\u4dbf\u3100-\u312f\u3000-\u303f\uff00-\uffef]/.test(str)) {
      return 'zh';
    }
    // 其他非 ASCII 語言文字（日文假名、韓文、泰文、俄文等）
    if (/[^\x00-\x7F]/.test(str)) {
      return 'other';
    }
    if (/[\x20-\x7E]/.test(str)) {
      return 'en';
    }
    return null;
  };

  const renderIndicator = (ui, opts) => {
    if (!ui) return;
    const { wrap, caseBadge, imeBadge } = ui;
    if (opts.hide) {
      wrap.className = 'mt-1.5 hidden';
      return;
    }

    wrap.className = 'mt-1.5 flex flex-wrap items-center gap-1.5';

    // 1. 大小寫標籤
    if (opts.caseState === 'upper') {
      caseBadge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300';
      caseBadge.textContent = opts.caseText || '🔠 大寫（Caps Lock）';
    } else {
      caseBadge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200';
      caseBadge.textContent = opts.caseText || '🔤 小寫';
    }

    // 2. 輸入法標籤（中文 / 英文 / 其他輸入法）
    const ime = opts.imeState || window._lastKnownImeMode || 'unknown';
    if (ime === 'zh') {
      imeBadge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300';
      imeBadge.textContent = '🇹🇼 中文輸入法（請切換英文）';
    } else if (ime === 'other') {
      imeBadge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-orange-100 text-orange-900 border border-orange-300';
      imeBadge.textContent = '🌐 其他輸入法（請切換英文）';
    } else if (ime === 'ime_pending') {
      imeBadge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300';
      imeBadge.textContent = '⚠️ 中文／其他輸入法作用中（請切英文）';
    } else if (ime === 'en') {
      imeBadge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200';
      imeBadge.textContent = '🇺🇸 英文輸入';
    } else {
      imeBadge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-50 text-slate-500 border border-slate-200';
      imeBadge.textContent = '⌨️ 英文／輸入法偵測中';
    }
  };

  const detectFromKeyboardOrPointer = (e, ui) => {
    let capsOn = window._lastKnownCapsLock === true;
    if (e && typeof e.getModifierState === 'function') {
      capsOn = Boolean(e.getModifierState('CapsLock'));
      window._lastKnownCapsLock = capsOn;
    }

    let caseState = capsOn ? 'upper' : 'lower';
    let caseText = capsOn ? '🔠 大寫（Caps Lock）' : '🔤 小寫';
    let imeState = window._lastKnownImeMode;

    if (e && (e.type === 'keydown' || e.type === 'keyup')) {
      const shiftOn = Boolean(e.shiftKey);
      const isImeKey = Boolean(e.isComposing) || e.key === 'Process' || e.keyCode === 229;

      if (isImeKey) {
        const navLang = String(navigator.language || '').toLowerCase();
        imeState = navLang.startsWith('zh') ? 'zh' : 'ime_pending';
        window._lastKnownImeMode = imeState;
      } else if (e.key && e.key.length === 1) {
        const script = classifyTextScript(e.key);
        if (script) {
          imeState = script;
          window._lastKnownImeMode = script;
        }
        if (/[a-zA-Z]/.test(e.key)) {
          const effectiveUpper = capsOn ? !shiftOn : shiftOn;
          caseState = effectiveUpper ? 'upper' : 'lower';
          caseText = effectiveUpper
            ? (capsOn ? '🔠 大寫（Caps Lock）' : '🔠 大寫（Shift）')
            : '🔤 小寫';
        }
      }
    }

    renderIndicator(ui, { hide: false, caseState, caseText, imeState });
  };

  // 全域監聽鍵盤與滑鼠，即時同步 CapsLock 與輸入法狀態
  const trackGlobalEvent = (e) => {
    if (e && typeof e.getModifierState === 'function') {
      window._lastKnownCapsLock = Boolean(e.getModifierState('CapsLock'));
    }
    const active = document.activeElement;
    if (active && uiMap.has(active)) {
      detectFromKeyboardOrPointer(e, uiMap.get(active));
    }
  };
  document.addEventListener('keydown', trackGlobalEvent, true);
  document.addEventListener('keyup', trackGlobalEvent, true);
  document.addEventListener('mousedown', trackGlobalEvent, true);

  pwdIds.forEach(id => {
    const input = document.getElementById(id);
    if (!input || uiMap.has(input)) return;

    const wrap = document.createElement('div');
    wrap.id = `${id}CaseHint`;
    wrap.className = 'mt-1.5 hidden';
    wrap.setAttribute('aria-live', 'polite');

    const caseBadge = document.createElement('span');
    const imeBadge = document.createElement('span');
    wrap.appendChild(caseBadge);
    wrap.appendChild(imeBadge);

    const anchor = (input.parentElement && input.parentElement.classList.contains('relative'))
      ? input.parentElement
      : input;
    anchor.insertAdjacentElement('afterend', wrap);

    const ui = { wrap, caseBadge, imeBadge };
    uiMap.set(input, ui);

    input.addEventListener('focus', () => {
      const capsOn = window._lastKnownCapsLock === true;
      // 密碼欄預設在多數瀏覽器下會自動停用 IME（英文模式）；若先前尚未偵測到中文/其他輸入法，顯示英文輸入或偵測中
      const imeState = window._lastKnownImeMode !== 'unknown'
        ? window._lastKnownImeMode
        : (input.type === 'password' ? 'en' : 'unknown');
      renderIndicator(ui, {
        hide: false,
        caseState: capsOn ? 'upper' : 'lower',
        caseText: capsOn ? '🔠 大寫（Caps Lock）' : '🔤 小寫',
        imeState
      });
    });

    input.addEventListener('keydown', (e) => detectFromKeyboardOrPointer(e, ui));
    input.addEventListener('keyup', (e) => detectFromKeyboardOrPointer(e, ui));
    input.addEventListener('mouseup', (e) => detectFromKeyboardOrPointer(e, ui));

    // IME 組字事件（偵測中文輸入法／日韓及其他輸入法）
    input.addEventListener('compositionstart', () => {
      const navLang = String(navigator.language || '').toLowerCase();
      window._lastKnownImeMode = navLang.startsWith('zh') ? 'zh' : 'ime_pending';
      const capsOn = window._lastKnownCapsLock === true;
      renderIndicator(ui, {
        hide: false,
        caseState: capsOn ? 'upper' : 'lower',
        caseText: capsOn ? '🔠 大寫（Caps Lock）' : '🔤 小寫',
        imeState: window._lastKnownImeMode
      });
    });

    input.addEventListener('compositionupdate', (e) => {
      const script = classifyTextScript(e.data) || (String(navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'other');
      window._lastKnownImeMode = script;
      const capsOn = window._lastKnownCapsLock === true;
      renderIndicator(ui, {
        hide: false,
        caseState: capsOn ? 'upper' : 'lower',
        caseText: capsOn ? '🔠 大寫（Caps Lock）' : '🔤 小寫',
        imeState: script
      });
    });

    input.addEventListener('compositionend', (e) => {
      const script = classifyTextScript(e.data);
      if (script) window._lastKnownImeMode = script;
      const capsOn = window._lastKnownCapsLock === true;
      renderIndicator(ui, {
        hide: false,
        caseState: capsOn ? 'upper' : 'lower',
        caseText: capsOn ? '🔠 大寫（Caps Lock）' : '🔤 小寫',
        imeState: window._lastKnownImeMode
      });
    });

    // 手機軟鍵盤與貼上／輸入字元相容偵測
    input.addEventListener('input', () => {
      const val = String(input.value || '');
      const lastChar = val.slice(-1);
      const script = classifyTextScript(lastChar);
      if (script) window._lastKnownImeMode = script;

      let caseState = window._lastKnownCapsLock === true ? 'upper' : 'lower';
      let caseText = caseState === 'upper' ? '🔠 大寫（Caps Lock）' : '🔤 小寫';
      if (/[A-Z]/.test(lastChar)) {
        caseState = 'upper';
        caseText = '🔠 大寫字母';
      } else if (/[a-z]/.test(lastChar)) {
        caseState = 'lower';
        caseText = '🔤 小寫字母';
      }

      renderIndicator(ui, {
        hide: false,
        caseState,
        caseText,
        imeState: window._lastKnownImeMode !== 'unknown' ? window._lastKnownImeMode : 'en'
      });
    });

    input.addEventListener('blur', () => {
      const warnActive = window._lastKnownCapsLock === true || window._lastKnownImeMode === 'zh' || window._lastKnownImeMode === 'other';
      if (!warnActive) {
        renderIndicator(ui, { hide: true });
      }
    });
  });
}

window.initPasswordCaseIndicators = initPasswordCaseIndicators;

window.currentUser = {
  role: 'guest',
  teacherName: null
};

window.appData = {
  tasks: [],
  swaps: [],
  slipEmailLogs: [],
  config: {
    apiUrl: window.FEISHA_SYSTEM_CONFIG ? window.FEISHA_SYSTEM_CONFIG.apiUrl : '',
    calendarId: window.FEISHA_SYSTEM_CONFIG ? window.FEISHA_SYSTEM_CONFIG.calendarId : '',
    reminderMinutes: 15,
    adminPassword: 'fatman'
  }
};

window.addEventListener('DOMContentLoaded', () => {
  try { initSiteEntryGate(); } catch (e) { console.warn('首頁門禁初始化異常：', e); }
  try { initPasswordCaseIndicators(); } catch (e) { console.warn('密碼大小寫提示初始化異常：', e); }
  try { loadLocalData(); } catch (e) { console.warn('本地快取讀取異常：', e); }
  try { initSidebarState(); } catch (e) { console.warn(e); }
  try { initAuthSession(); } catch (e) { console.error('身分狀態初始化異常：', e); }
  try { populateLoginTeacherSelect(); } catch (e) { console.warn(e); }
  try { initTeacherSelects(); } catch (e) { console.warn(e); }
  try { initRateSettingsUI(); } catch (e) { console.warn(e); }
  try { renderHolidaysSettingsUI(); } catch (e) { console.warn(e); }
  try { initCalendarSettingsUI(); } catch (e) { console.warn(e); }
  try { refreshAllLeaveTypeSelects(); } catch (e) { console.warn(e); }
  try { renderRosterTable(); } catch (e) { console.warn(e); }

  try {
    if (typeof initAcademicWeek === 'function') {
      initAcademicWeek();
    } else if (typeof renderScheduleGrid === 'function') {
      renderScheduleGrid();
    }
  } catch (e) {
    console.error('課表初始化異常：', e);
  }

  try { if (typeof renderTasksTable === 'function') renderTasksTable(); } catch (e) {}
  try { if (typeof renderSwapsTable === 'function') renderSwapsTable(); } catch (e) {}
  try { if (typeof renderReportTable === 'function') renderReportTable(); } catch (e) {}
});

function loadLocalData() {
  const savedTasks = localStorage.getItem(STORAGE_KEY_TASKS);
  const savedSwaps = localStorage.getItem(STORAGE_KEY_SWAPS);
  const savedRoster = localStorage.getItem(STORAGE_KEY_CUSTOM_ROSTER);
  const savedSlipLogs = localStorage.getItem(STORAGE_KEY_SLIP_LOGS);

  if (savedTasks) {
    try { window.appData.tasks = JSON.parse(savedTasks); } catch (e) {}
  }
  if (savedSwaps) {
    try { window.appData.swaps = JSON.parse(savedSwaps); } catch (e) {}
  }
  if (savedSlipLogs) {
    try {
      const parsedLogs = JSON.parse(savedSlipLogs);
      if (Array.isArray(parsedLogs)) window.appData.slipEmailLogs = parsedLogs;
    } catch (e) {}
  }
  if (savedRoster) {
    try {
      const roster = JSON.parse(savedRoster);
      if (roster && typeof roster === 'object') {
        window.TEACHER_ROSTER = Object.assign(window.TEACHER_ROSTER || {}, roster);
      }
    } catch (e) {}
  }
}

// ==========================================
// RBAC 三層身分控制 (Session-based)
// ==========================================
function initAuthSession() {
  let sessionStr = sessionStorage.getItem(SESSION_KEY_AUTH);
  // 向下相容舊版 Session Key，自動搬移
  if (!sessionStr) {
    const legacy = sessionStorage.getItem(LEGACY_SESSION_KEY_AUTH);
    if (legacy) {
      sessionStr = legacy;
      try {
        sessionStorage.setItem(SESSION_KEY_AUTH, legacy);
        sessionStorage.removeItem(LEGACY_SESSION_KEY_AUTH);
      } catch (e) {}
    }
  }
  if (sessionStr) {
    try {
      const parsed = JSON.parse(sessionStr);
      if (parsed && (parsed.role === 'teacher' || parsed.role === 'admin')) {
        window.currentUser = parsed;
      }
    } catch (e) {
      window.currentUser = { role: 'guest', teacherName: null };
    }
  } else {
    window.currentUser = { role: 'guest', teacherName: null };
  }
  applyRbacPermissions();
}

function applyRbacPermissions() {
  const role = window.currentUser.role;
  const navMod2 = document.getElementById('tab-module2');
  const navMod3 = document.getElementById('tab-module3');
  const navMod4 = document.getElementById('tab-module4');
  const navMod5 = document.getElementById('tab-module5');
  const navMod6 = document.getElementById('tab-module6');
  const viewModeWrapper = document.getElementById('scheduleViewModeWrapper');
  const scheduleSendSlipBtn = document.getElementById('scheduleSendSlipBtn');

  if (role === 'guest') {
    if (navMod2) navMod2.classList.add('hidden');
    if (navMod3) navMod3.classList.add('hidden');
    if (navMod4) navMod4.classList.add('hidden');
    if (navMod5) navMod5.classList.add('hidden');
    if (navMod6) navMod6.classList.add('hidden');

    if (viewModeWrapper) viewModeWrapper.classList.add('hidden');
    if (scheduleSendSlipBtn) scheduleSendSlipBtn.classList.add('hidden');
    window.scheduleViewMode = 'class';
    if (typeof initScheduleTargetSelect === 'function') initScheduleTargetSelect();

    switchTab('module1');
  } else if (role === 'teacher') {
    if (navMod2) navMod2.classList.add('hidden');
    if (navMod3) navMod3.classList.remove('hidden');
    if (navMod4) navMod4.classList.add('hidden');
    if (navMod5) navMod5.classList.add('hidden');
    if (navMod6) navMod6.classList.add('hidden');
    if (viewModeWrapper) viewModeWrapper.classList.remove('hidden');
    if (scheduleSendSlipBtn) scheduleSendSlipBtn.classList.remove('hidden');
  } else if (role === 'admin') {
    if (navMod2) navMod2.classList.remove('hidden');
    if (navMod3) navMod3.classList.remove('hidden');
    if (navMod4) navMod4.classList.remove('hidden');
    if (navMod5) navMod5.classList.remove('hidden');
    if (navMod6) navMod6.classList.remove('hidden');
    if (viewModeWrapper) viewModeWrapper.classList.remove('hidden');
    if (scheduleSendSlipBtn) scheduleSendSlipBtn.classList.remove('hidden');
  }

  renderAuthHeaderUi();
  if (typeof refreshAllLeaveTypeSelects === 'function') refreshAllLeaveTypeSelects();
  if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
}

function renderAuthHeaderUi() {
  const container = document.getElementById('authStatusContainer');
  const mobileBadge = document.getElementById('mobileRoleBadge');
  const role = window.currentUser.role;

  if (mobileBadge) {
    if (role === 'admin') {
      mobileBadge.textContent = '👑 課務組長（最高權限）';
      mobileBadge.className = 'text-[10px] text-amber-300 font-bold truncate';
    } else if (role === 'teacher') {
      mobileBadge.textContent = `👤 ${window.currentUser.teacherName || '教師'} 老師`;
      mobileBadge.className = 'text-[10px] text-indigo-300 font-bold truncate';
    } else {
      mobileBadge.textContent = '一般訪客模式';
      mobileBadge.className = 'text-[10px] text-slate-400 truncate';
    }
  }

  if (!container) return;

  if (role === 'guest') {
    container.innerHTML = `
      <button onclick="openLoginModal()" class="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer">
        <span>🔑 身分登入</span>
      </button>
    `;
  } else if (role === 'teacher') {
    const name = window.currentUser.teacherName || '教師';
    container.innerHTML = `
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-black text-indigo-300 flex items-center gap-1">
            👤 ${name} 老師
          </span>
          <span class="text-[10px] bg-indigo-900/80 text-indigo-200 px-1.5 py-0.2 rounded border border-indigo-700/50">已登入</span>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <button onclick="openChangePasswordModal()" class="py-1 px-2 text-center rounded-md bg-slate-700 hover:bg-slate-600 text-slate-200 hover:text-white text-[11px] font-semibold transition cursor-pointer">
            🔑 改密碼
          </button>
          <button onclick="logout()" class="py-1 px-2 text-center rounded-md bg-rose-900/60 hover:bg-rose-800 text-rose-200 text-[11px] font-bold transition cursor-pointer">
            🚪 登出
          </button>
        </div>
      </div>
    `;
  } else if (role === 'admin') {
    container.innerHTML = `
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-black text-emerald-300 flex items-center gap-1">
            👑 課務組長
          </span>
          <span class="text-[10px] bg-emerald-900/80 text-emerald-200 px-1.5 py-0.2 rounded border border-emerald-700/50">最高權限</span>
        </div>
        <button onclick="logout()" class="w-full py-1 rounded-md bg-rose-900/60 hover:bg-rose-800 text-rose-200 text-xs font-bold transition cursor-pointer">
          🚪 登出最高權限
        </button>
      </div>
    `;
  }
}

// ==========================================
// 導航切換核心 (適配側邊欄按鈕垂直樣式)
// ==========================================
function switchTab(tabId) {
  const role = window.currentUser?.role || 'guest';

  if (role === 'guest' && tabId !== 'module1') return;
  if (role === 'teacher' && tabId !== 'module1' && tabId !== 'module3') return;

  document.querySelectorAll('.tab-content').forEach(p => p.classList.add('hidden'));
  const activePane = document.getElementById(tabId);
  if (activePane) activePane.classList.remove('hidden');

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.remove('bg-indigo-600', 'text-white', 'font-bold', 'shadow-sm');
    btn.classList.add('text-slate-300', 'font-semibold', 'hover:bg-slate-800', 'hover:text-white');
  });

  const activeBtn = document.getElementById(`tab-${tabId}`);
  if (activeBtn) {
    activeBtn.classList.remove('text-slate-300', 'font-semibold', 'hover:bg-slate-800');
    activeBtn.classList.add('bg-indigo-600', 'text-white', 'font-bold', 'shadow-sm');
  }

  if (tabId === 'module1' && typeof renderScheduleGrid === 'function') renderScheduleGrid();
  if (tabId === 'module2' && typeof renderTasksTable === 'function') renderTasksTable();
  if (tabId === 'module3' && typeof renderSwapsTable === 'function') renderSwapsTable();
  if (tabId === 'module5' && typeof renderReportTable === 'function') renderReportTable();
  closeMobileSidebar();
}

// ==========================================
// 側邊欄收合控制 (桌機圖示列 / 手機漢堡抽屜)
// ==========================================
const STORAGE_KEY_SIDEBAR_COLLAPSED = 'feisha_sidebar_collapsed_115_1';

function initSidebarState() {
  const sidebar = document.getElementById('mainSidebar');
  const toggleBtn = document.getElementById('desktopSidebarToggleBtn');
  if (!sidebar) return;
  try {
    const collapsed = localStorage.getItem(STORAGE_KEY_SIDEBAR_COLLAPSED) === '1';
    if (collapsed) {
      sidebar.classList.add('sidebar-collapsed');
      if (toggleBtn) toggleBtn.textContent = '▶';
    }
  } catch (e) {}
}

function toggleDesktopSidebar() {
  const sidebar = document.getElementById('mainSidebar');
  const toggleBtn = document.getElementById('desktopSidebarToggleBtn');
  if (!sidebar) return;
  const isNowCollapsed = sidebar.classList.toggle('sidebar-collapsed');
  if (toggleBtn) toggleBtn.textContent = isNowCollapsed ? '▶' : '◀';
  try {
    localStorage.setItem(STORAGE_KEY_SIDEBAR_COLLAPSED, isNowCollapsed ? '1' : '0');
  } catch (e) {}
}

function toggleMobileSidebar() {
  const sidebar = document.getElementById('mainSidebar');
  const backdrop = document.getElementById('mobileSidebarBackdrop');
  if (!sidebar) return;
  const isOpen = !sidebar.classList.contains('-translate-x-full');
  if (isOpen) {
    closeMobileSidebar();
  } else {
    sidebar.classList.remove('-translate-x-full');
    if (backdrop) backdrop.classList.remove('hidden');
  }
}

function closeMobileSidebar() {
  const sidebar = document.getElementById('mainSidebar');
  const backdrop = document.getElementById('mobileSidebarBackdrop');
  if (sidebar) sidebar.classList.add('-translate-x-full');
  if (backdrop) backdrop.classList.add('hidden');
}

// 登入彈窗邏輯
function openLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) modal.classList.remove('hidden');
  switchLoginRoleTab('teacher');
}

function closeLoginModal() {
  const modal = document.getElementById('loginModal');
  if (modal) modal.classList.add('hidden');
}

function switchLoginRoleTab(role) {
  const teacherBtn = document.getElementById('loginTabTeacherBtn');
  const adminBtn = document.getElementById('loginTabAdminBtn');
  const teacherForm = document.getElementById('teacherLoginForm');
  const adminForm = document.getElementById('adminLoginForm');

  if (role === 'teacher') {
    if (teacherBtn) teacherBtn.className = "flex-1 py-1.5 rounded-md font-bold transition bg-white shadow-xs text-indigo-700 cursor-pointer";
    if (adminBtn) adminBtn.className = "flex-1 py-1.5 rounded-md font-semibold transition text-slate-500 hover:text-slate-800 cursor-pointer";
    if (teacherForm) teacherForm.classList.remove('hidden');
    if (adminForm) adminForm.classList.add('hidden');
  } else {
    if (adminBtn) adminBtn.className = "flex-1 py-1.5 rounded-md font-bold transition bg-white shadow-xs text-slate-900 cursor-pointer";
    if (teacherBtn) teacherBtn.className = "flex-1 py-1.5 rounded-md font-semibold transition text-slate-500 hover:text-slate-800 cursor-pointer";
    if (adminForm) adminForm.classList.remove('hidden');
    if (teacherForm) teacherForm.classList.add('hidden');
  }
}

function populateLoginTeacherSelect() {
  const sel = document.getElementById('loginTeacherSelect');
  if (!sel) return;
  const roster = window.TEACHER_ROSTER || {};
  sel.innerHTML = '';
  Object.keys(roster).forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = `${name} 老師 (${roster[name]?.title || '教師'})`;
    sel.appendChild(opt);
  });
}

function logout() {
  if (window.confirm('確定要登出目前身分嗎？')) {
    try {
      sessionStorage.removeItem(SESSION_KEY_AUTH);
      sessionStorage.removeItem(LEGACY_SESSION_KEY_AUTH);
    } catch (e) {}
    window.currentUser = { role: 'guest', teacherName: null };
    if (typeof forceSyncAuthUI === 'function') forceSyncAuthUI();
    else applyRbacPermissions();
    if (typeof switchTab === 'function') switchTab('module1');
    if (typeof setViewMode === 'function') setViewMode('class');
    if (typeof renderRosterTable === 'function') renderRosterTable();
    if (typeof renderScheduleGrid === 'function') renderScheduleGrid();
    alert('🔒 已安全登出，回到一般訪客課表檢視模式。');
  }
}

function openChangePasswordModal() {
  const modal = document.getElementById('changePasswordModal');
  if (modal) modal.classList.remove('hidden');
}

function closeChangePasswordModal() {
  const modal = document.getElementById('changePasswordModal');
  if (modal) modal.classList.add('hidden');
}

function initTeacherSelects() {
  const roster = window.TEACHER_ROSTER || {};
  const names = Object.keys(roster);
  ['swapOrigTeacher', 'swapTargetTeacher', 'modalSubTeacher', 'modalOrigTeacher'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '';
    names.forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = `${name} (${roster[name]?.title || '教師'})`;
      el.appendChild(opt);
    });
  });
}

function renderRosterTable() {
  const tbody = document.getElementById('rosterTbody');
  if (!tbody) return;
  const roster = window.TEACHER_ROSTER || {};
  let html = '';
  const dayNameMap = { '1': '一', '2': '二', '3': '三', '4': '四', '5': '五' };
  const isAdmin = window.currentUser?.role === 'admin';

  Object.keys(roster).forEach(name => {
    const teacher = roster[name] || {};
    const periodsFormatted = (teacher.overloadPeriods || []).map(code => {
      const parts = code.split('-');
      return `週${dayNameMap[parts[0]] || parts[0]}(${parts[1] || ''})`;
    }).join('、');

    const teacherEmail = typeof getTeacherEmail === 'function' ? getTeacherEmail(name) : (teacher.email || '');

    html += `
      <tr class="hover:bg-slate-50 border-b border-slate-100 transition text-xs">
        <td class="py-2.5 px-3 font-bold text-slate-800">${name}</td>
        <td class="py-2.5 px-3 text-slate-600">${teacher.title || '專任教師'}</td>
        <td class="py-2.5 px-3 text-center font-mono font-semibold">${teacher.baseHours || 16}</td>
        <td class="py-2.5 px-3 text-center font-mono font-bold text-amber-700">+${teacher.overloadHours || 0}</td>
        <td class="py-2.5 px-3 text-[11px] text-indigo-700 font-semibold">${periodsFormatted || '無固定兼課'}</td>
        <td class="py-2 px-3">
          ${isAdmin ? `
            <input type="email" value="${teacherEmail}" onchange="onTeacherEmailInputChange('${name}', this.value)" placeholder="輸入 Gmail 以接收日曆提醒..." class="w-full min-w-[180px] px-2.5 py-1 rounded-md border border-slate-300 bg-white font-mono text-[11px] text-slate-800 focus:ring-2 focus:ring-indigo-500">
          ` : `<span class="text-slate-400 font-mono text-[11px]">${teacherEmail ? '已設定' : '未設定'}</span>`}
        </td>
        <td class="py-2.5 px-3 text-center">
          ${isAdmin ? `
            <button onclick="adminResetTeacherPassword('${name}')" class="px-2 py-1 text-[11px] font-bold rounded bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 transition shadow-2xs cursor-pointer">
              🔄 復原為 1234
            </button>
          ` : `<span class="text-slate-400 font-mono">••••</span>`}
        </td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

function adminResetTeacherPassword(teacherName) {
  if (window.currentUser?.role !== 'admin') {
    alert('請先以課務組長身分登入！');
    return;
  }
  if (typeof resetTeacherPinCloud === 'function') {
    resetTeacherPinCloud(teacherName);
    return;
  }
  if (window.confirm(`確定要將【${teacherName} 老師】的調課密碼復原為預設「1234」嗎？`)) {
    const roster = window.TEACHER_ROSTER || {};
    if (roster[teacherName]) {
      roster[teacherName].password = '1234';
      localStorage.setItem(STORAGE_KEY_CUSTOM_ROSTER, JSON.stringify(roster));
    }
    alert(`✅ 【${teacherName} 老師】密碼已在本機重設為 1234！`);
  }
}

// ==========================================
// 鐘點費率設定與全系統假別選單同步
// ==========================================
function initRateSettingsUI() {
  if (typeof getFeishaRates !== 'function') return;
  const rates = getFeishaRates();
  const regInput = document.getElementById('settingRegularRate');
  const eighthInput = document.getElementById('settingEighthRate');
  const ovInput = document.getElementById('settingOverloadRate');
  if (regInput) regInput.value = rates.regularHourlyRate;
  if (eighthInput) eighthInput.value = rates.eighthHourlyRate;
  if (ovInput) ovInput.value = rates.overloadHourlyRate;
}

function handleSaveRateSettings(e) {
  if (e) e.preventDefault();
  if (window.currentUser?.role !== 'admin') {
    alert('❌ 權限限制：僅限課務組長可修改鐘點費率基準！');
    return;
  }
  const reg = parseInt(document.getElementById('settingRegularRate')?.value, 10);
  const eighth = parseInt(document.getElementById('settingEighthRate')?.value, 10);
  const ov = parseInt(document.getElementById('settingOverloadRate')?.value, 10);

  if (isNaN(reg) || reg < 0 || isNaN(eighth) || eighth < 0 || isNaN(ov) || ov < 0) {
    alert('⚠️ 請輸入大於或等於 0 的有效金額！');
    return;
  }

  const saved = saveFeishaRates({
    regularHourlyRate: reg,
    eighthHourlyRate: eighth,
    overloadHourlyRate: ov
  });
  initRateSettingsUI();
  refreshAllLeaveTypeSelects();
  if (typeof renderReportTable === 'function') renderReportTable();
  alert(`✅ 鐘點費率基準已更新並套用全系統！\n• 日間第 1~7 節：$${saved.regularHourlyRate}\n• 第 8 節課輔：$${saved.eighthHourlyRate}\n• 兼課超鐘點：$${saved.overloadHourlyRate}`);
}

function handleResetRateSettings() {
  if (window.currentUser?.role !== 'admin') {
    alert('❌ 權限限制：僅限課務組長可重設鐘點費率基準！');
    return;
  }
  const defs = window.FEISHA_DEFAULT_RATES || { regularHourlyRate: 455, eighthHourlyRate: 500, overloadHourlyRate: 455 };
  saveFeishaRates(defs);
  initRateSettingsUI();
  refreshAllLeaveTypeSelects();
  if (typeof renderReportTable === 'function') renderReportTable();
  alert(`🔄 已恢復系統預設費率（日間 $${defs.regularHourlyRate}／第 8 節 $${defs.eighthHourlyRate}／兼課 $${defs.overloadHourlyRate}）。`);
}

function applyQuickRate(inputId, preset) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const rates = typeof getFeishaRates === 'function'
    ? getFeishaRates()
    : { regularHourlyRate: 455, eighthHourlyRate: 500, overloadHourlyRate: 455 };

  if (preset === 'regular') input.value = rates.regularHourlyRate;
  else if (preset === 'eighth') input.value = rates.eighthHourlyRate;
  else if (preset === 'zero') input.value = 0;

  input.classList.add('ring-2', 'ring-indigo-400');
  setTimeout(() => input.classList.remove('ring-2', 'ring-indigo-400'), 600);
}

function refreshAllLeaveTypeSelects() {
  if (typeof populateLeaveTypeSelect !== 'function') return;
  const isAdmin = window.currentUser?.role === 'admin';

  // 1. 模組 2 篩選器
  const filterSel = document.getElementById('tasksFeeFilter');
  if (filterSel) {
    populateLeaveTypeSelect(filterSel, { includeAll: true, includeAdminOnly: true, showPriceHint: false });
  }

  // 2. 模組 2 手動新增
  const manualSel = document.getElementById('manualFeeType');
  if (manualSel) {
    populateLeaveTypeSelect(manualSel, { includeAll: false, includeAdminOnly: true, showPriceHint: true });
  }

  // 3. 模組 3 自辦代課 (僅組長可選特殊專案)
  const subSel = document.getElementById('subFeeType');
  if (subSel) {
    populateLeaveTypeSelect(subSel, { includeAll: false, includeAdminOnly: isAdmin, showPriceHint: true });
    const hint = document.getElementById('subFeeRoleHint');
    if (hint) {
      hint.textContent = isAdmin ? '(組長權限：已解鎖特殊專案)' : '(特殊專案限組長排代)';
    }
    if (typeof syncModule3RoleLocks === 'function') syncModule3RoleLocks();
    if (typeof onSubFeeTypeChange === 'function') onSubFeeTypeChange();
  }

  // 4. 模組 4 智慧排代矩陣 (組長專屬)
  const matrixSel = document.getElementById('matrixFeeType');
  if (matrixSel) {
    populateLeaveTypeSelect(matrixSel, { includeAll: false, includeAdminOnly: true, showPriceHint: true });
    if (typeof onMatrixFeeTypeChange === 'function') onMatrixFeeTypeChange();
  }
}

// ==========================================
// 國定假日／停課日管理 (連動 5-7 兼課超鐘點)
// ==========================================
function renderHolidaysSettingsUI() {
  const container = document.getElementById('holidaysTagsList');
  if (!container || typeof getFeishaHolidays !== 'function') return;
  const list = getFeishaHolidays();
  if (list.length === 0) {
    container.innerHTML = '<span class="text-slate-400 text-xs">目前未設定任何停課日或國定假日。</span>';
    return;
  }
  const dayNames = ['日', '一', '二', '三', '四', '五', '六'];
  container.innerHTML = list.map(h => {
    const y = parseInt(h.date.slice(0, 3), 10) + 1911;
    const m = parseInt(h.date.slice(3, 5), 10);
    const d = parseInt(h.date.slice(5, 7), 10);
    const dt = new Date(y, m - 1, d);
    const dow = !isNaN(dt.getTime()) ? `週${dayNames[dt.getDay()]}` : '';
    const readable = `${h.date.slice(0, 3)}/${h.date.slice(3, 5)}/${h.date.slice(5, 7)}`;
    return `
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-950 border border-amber-300 font-bold shadow-2xs">
        <span class="font-mono text-amber-800">${readable} (${dow})</span>
        <span>${h.name}</span>
        <button type="button" onclick="handleRemoveHoliday('${h.date}')" class="ml-0.5 w-4 h-4 rounded-full bg-amber-200/80 hover:bg-rose-500 hover:text-white text-amber-900 flex items-center justify-center text-[10px] font-black transition cursor-pointer" title="移除此停課日">✕</button>
      </span>
    `;
  }).join('');
}

function handleAddHoliday(e) {
  if (e) e.preventDefault();
  if (window.currentUser?.role !== 'admin') {
    alert('❌ 權限限制：僅限課務組長可管理停課／假日設定！');
    return;
  }
  const dateInput = document.getElementById('newHolidayDate');
  const nameInput = document.getElementById('newHolidayName');
  const rawDate = (dateInput?.value || '').replace(/[^0-9]/g, '');
  const name = (nameInput?.value || '').trim();
  if (rawDate.length !== 7) {
    alert('⚠️ 請輸入正確的 7 碼民國年日期（例如：1151113）！');
    return;
  }
  if (!name) {
    alert('⚠️ 請填寫假日或停課事由名稱！');
    return;
  }
  const list = getFeishaHolidays().filter(h => h.date !== rawDate);
  list.push({ date: rawDate, name });
  saveFeishaHolidays(list);
  if (dateInput) dateInput.value = '';
  if (nameInput) nameInput.value = '';
  renderHolidaysSettingsUI();
  if (typeof renderReportTable === 'function') renderReportTable();
}

function handleRemoveHoliday(rocDate) {
  if (window.currentUser?.role !== 'admin') {
    alert('❌ 權限限制：僅限課務組長可管理停課／假日設定！');
    return;
  }
  const list = getFeishaHolidays().filter(h => h.date !== rocDate);
  saveFeishaHolidays(list);
  renderHolidaysSettingsUI();
  if (typeof renderReportTable === 'function') renderReportTable();
}

function handleResetHolidays() {
  if (window.currentUser?.role !== 'admin') {
    alert('❌ 權限限制：僅限課務組長可管理停課／假日設定！');
    return;
  }
  saveFeishaHolidays(window.FEISHA_DEFAULT_HOLIDAYS || []);
  renderHolidaysSettingsUI();
  if (typeof renderReportTable === 'function') renderReportTable();
  alert('🔄 已恢復 115-1 預設國定假日清單！');
}

// ==========================================
// Google 日曆設定與教師通知信箱介面控制
// ==========================================
function initCalendarSettingsUI() {
  if (typeof getCalendarConfig !== 'function') return;
  const cfg = getCalendarConfig();
  const idEl = document.getElementById('settingCalendarId');
  const remEl = document.getElementById('settingReminderMinutes');
  const autoEl = document.getElementById('settingCalAutoSync');
  const swapEl = document.getElementById('settingCalSyncSwaps');
  const guestEl = document.getElementById('settingCalInviteGuests');

  if (idEl) idEl.value = cfg.calendarId || '';
  if (remEl) remEl.value = String(cfg.reminderMode || 'fixed_0800');
  if (autoEl) autoEl.checked = cfg.enableAutoSync !== false;
  if (swapEl) swapEl.checked = cfg.syncSwaps !== false;
  if (guestEl) guestEl.checked = cfg.inviteGuests !== false;
}

function handleSaveCalendarSettings(e) {
  if (e) e.preventDefault();
  if (window.currentUser?.role !== 'admin') {
    alert('❌ 權限限制：僅限課務組長可修改 Google 日曆設定！');
    return;
  }
  const calendarId = document.getElementById('settingCalendarId')?.value.trim() || '';
  const reminderMode = document.getElementById('settingReminderMinutes')?.value || 'fixed_0800';
  const enableAutoSync = Boolean(document.getElementById('settingCalAutoSync')?.checked);
  const syncSwaps = Boolean(document.getElementById('settingCalSyncSwaps')?.checked);
  const inviteGuests = Boolean(document.getElementById('settingCalInviteGuests')?.checked);

  saveCalendarConfig({ calendarId, reminderMode, reminderMinutes: reminderMode, enableAutoSync, syncSwaps, inviteGuests });
  const remText = reminderMode === 'fixed_0800'
    ? '固定當日早上 08:00（早自習為 07:15）'
    : (reminderMode === '0' ? '關閉' : `上課前 ${reminderMode} 分鐘`);
  alert(`✅ Google 日曆連動設定已儲存！\n• 手機通知時間：${remText}\n• 邀請當事教師信箱並寄 Email：${inviteGuests ? '已開啟' : '已關閉'}\n• 互調課同步：${syncSwaps ? '已開啟' : '已關閉'}`);
}

function onTeacherEmailInputChange(teacherName, emailVal) {
  if (window.currentUser?.role !== 'admin') return;
  if (typeof saveTeacherEmail === 'function') {
    saveTeacherEmail(teacherName, emailVal);
  }
  if (typeof saveTeacherEmailCloud === 'function') {
    saveTeacherEmailCloud(teacherName, emailVal);
  }
}

function openSharedGoogleCalendar() {
  const cfg = typeof getCalendarConfig === 'function' ? getCalendarConfig() : {};
  const cid = cfg.calendarId || window.FEISHA_SYSTEM_CONFIG?.calendarId || '';
  if (!cid) {
    alert('⚠️ 尚未設定共用日曆 ID！');
    return;
  }
  const url = `https://calendar.google.com/calendar/u/0/r?cid=${encodeURIComponent(cid)}`;
  window.open(url, '_blank', 'noopener');
}

// 註冊至全域 window (登入驗證與雲端同步統一由 js/cloud.js 承接)
window.switchTab = switchTab;
window.openLoginModal = openLoginModal;
window.closeLoginModal = closeLoginModal;
window.switchLoginRoleTab = switchLoginRoleTab;
window.logout = logout;
window.openChangePasswordModal = openChangePasswordModal;
window.closeChangePasswordModal = closeChangePasswordModal;
window.adminResetTeacherPassword = adminResetTeacherPassword;
window.renderRosterTable = renderRosterTable;
window.initRateSettingsUI = initRateSettingsUI;
window.handleSaveRateSettings = handleSaveRateSettings;
window.handleResetRateSettings = handleResetRateSettings;
window.renderHolidaysSettingsUI = renderHolidaysSettingsUI;
window.handleAddHoliday = handleAddHoliday;
window.handleRemoveHoliday = handleRemoveHoliday;
window.handleResetHolidays = handleResetHolidays;
window.initCalendarSettingsUI = initCalendarSettingsUI;
window.handleSaveCalendarSettings = handleSaveCalendarSettings;
window.onTeacherEmailInputChange = onTeacherEmailInputChange;
window.openSharedGoogleCalendar = openSharedGoogleCalendar;
window.applyQuickRate = applyQuickRate;
window.refreshAllLeaveTypeSelects = refreshAllLeaveTypeSelects;
window.initSidebarState = initSidebarState;
window.toggleDesktopSidebar = toggleDesktopSidebar;
window.toggleMobileSidebar = toggleMobileSidebar;
window.closeMobileSidebar = closeMobileSidebar;