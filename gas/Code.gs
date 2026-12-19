/**
 * 雲林縣立飛沙國民中學 115學年度第1學期
 * 課務排代、調課與月結管理系統 - 多試算表分流路由 ＋ Google 日曆雙向同步升級版 (Code.gs - 路線 A)
 *
 * 【本版升級重點】
 * 1. 支援 6 大假別（特殊專案、一般專案(公假)、身心調適假、病假、公假、其它）＋ 互調課自動分色
 * 2. 做法 B：自動將當事教師 Gmail 加入活動邀請名單（sendInvites: true），手機依課前設定精準提醒
 * 3. 只同步「今日及未來」行程，過去歷史補登／CSV 匯入自動標記「略過(歷史)」，絕不洗版老師日曆
 * 4. 完整支援模組 6「一鍵補同步未來行程 (syncCalendarEvents)」與「教師通知信箱雲端保存 (saveTeacherEmail)」
 * 5. 保留原本四庫分流（BASE / AUTH / TRANS / ARCHIVE）與所有權限／指紋防重邏輯，100% 向下相容
 */

// 飛沙國中日常作息時間表 (第0節早自習 ~ 第8節課後輔導)
const PERIOD_TIME_MAP = {
  0: { start: [7, 30],  end: [8, 15],  label: '早自習' },
  1: { start: [8, 30],  end: [9, 15],  label: '第1節' },
  2: { start: [9, 25],  end: [10, 10], label: '第2節' },
  3: { start: [10, 20], end: [11, 5],  label: '第3節' },
  4: { start: [11, 15], end: [12, 0],  label: '第4節' },
  5: { start: [13, 15], end: [14, 0],  label: '第5節' },
  6: { start: [14, 10], end: [14, 55], label: '第6節' },
  7: { start: [15, 5],  end: [15, 50], label: '第7節' },
  8: { start: [16, 10], end: [16, 55], label: '第8節' }
};

const DEFAULT_SHARED_CALENDAR_ID = 'c_9f7d9e917c79ee2de6f54ed275f97d9bfdb493ba457a0135b69438213e217ba6@group.calendar.google.com';

// 日曆事件色碼（依課務性質分色，不揭露假別保護同仁隱私）
const EVENT_KIND_COLOR_MAP = {
  'sub': '10',      // 代課：綠色 (Basil)
  'homeroom': '5',  // 代導：黃色 (Banana)
  'swap': '9'       // 互調課：藍色 (Blueberry)
};

// ==========================================
// 0. 取得各分流試算表、日曆實例、假別正規化與輔助工具
// ==========================================
function getTargetSpreadsheet(propKey) {
  const props = PropertiesService.getScriptProperties();
  const sheetId = props.getProperty(propKey);
  if (!sheetId) {
    throw new Error('尚未設定指令碼屬性：' + propKey + '，請至 GAS 專案設定中填入對應的試算表 ID。');
  }
  return SpreadsheetApp.openById(sheetId.trim());
}

function getTargetCalendar(overrideCalId) {
  const tryIds = [];
  if (overrideCalId && String(overrideCalId).trim()) {
    tryIds.push(String(overrideCalId).trim());
  }
  const props = PropertiesService.getScriptProperties();
  const propCalId = props.getProperty('CALENDAR_ID');
  if (propCalId && propCalId.trim()) {
    tryIds.push(propCalId.trim());
  }
  tryIds.push(DEFAULT_SHARED_CALENDAR_ID);

  for (let i = 0; i < tryIds.length; i++) {
    try {
      const cal = CalendarApp.getCalendarById(tryIds[i]);
      if (cal) return cal;
    } catch (e) {}
  }
  return CalendarApp.getDefaultCalendar();
}

// 首次授權與日曆連線測試工具（可在 GAS 編輯器上方選取後按「▶ 執行」）
function testCalendarPermission() {
  const cal = getTargetCalendar();
  Logger.log('✅ 成功連線至 Google 日曆：' + cal.getName() + ' (' + cal.getId() + ')');
}

function getOrCreateSheet(ss, sheetName, headers) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    if (headers && headers.length > 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#f1f5f9')
        .setFontColor('#0f172a');
      sheet.setFrozenRows(1);
    }
  }
  return sheet;
}

function normalizeServerLeaveType(rawFeeType, reason) {
  const f = String(rawFeeType || '').trim();
  const r = String(reason || '').trim();
  if (f === '特殊專案' || f.indexOf('特殊專案') !== -1 || f.indexOf('特專') !== -1) return '特殊專案';
  if (f === '一般專案(公假)' || f === '一般專案' || f.indexOf('一般專案') !== -1) return '一般專案(公假)';
  if (f === '身心調適假' || f.indexOf('身心') !== -1 || r.indexOf('身心調適') !== -1) return '身心調適假';
  if (f === '病假' || f.indexOf('病假') !== -1 || f.indexOf('生理假') !== -1) return '病假';
  if (f === '其它' || f === '其他' || f.indexOf('自理') !== -1 || f.indexOf('自費') !== -1 || f.indexOf('喪') !== -1 || f.indexOf('婚') !== -1 || f.indexOf('產') !== -1 || f.indexOf('事假') !== -1) return '其它';
  if (f === '公假' || f.indexOf('公') !== -1) return '公假';
  return f ? '其它' : '公假';
}

// 取得 AUTH_SHEET_ID -> Teachers 的「教師姓名 -> Gmail」對照表
function getTeacherEmailMapFromAuth() {
  const map = {};
  try {
    const authSS = getTargetSpreadsheet('AUTH_SHEET_ID');
    const teachers = sheetToObjects(authSS.getSheetByName('Teachers'));
    teachers.forEach(t => {
      const name = String(t.teacherName || '').trim();
      const email = String(t.email || '').trim();
      if (name && email && email.indexOf('@') !== -1) {
        map[name] = email;
      }
    });
  } catch (e) {}
  return map;
}

// 合併前端傳入之 guests 與雲端名冊 email
function resolveGuestsList(explicitGuests, teacherNames, emailMap, inviteGuestsFlag) {
  if (inviteGuestsFlag === false) return [];
  const set = {};
  if (Array.isArray(explicitGuests)) {
    explicitGuests.forEach(m => {
      const clean = String(m || '').trim();
      if (clean && clean.indexOf('@') !== -1) set[clean] = true;
    });
  }
  if (Array.isArray(teacherNames) && emailMap) {
    teacherNames.forEach(name => {
      const m = emailMap[String(name || '').trim()];
      if (m && m.indexOf('@') !== -1) set[m] = true;
    });
  }
  return Object.keys(set);
}

// 判斷民國年 (1151102) 或西元年是否為「今日或未來」（避免歷史 CSV 匯入洗版日曆）
function isDateTodayOrFuture(dateInput) {
  let clean = String(dateInput || '').replace(/[^0-9]/g, '').trim();
  let year, month, day;
  if (clean.length === 6) clean = '0' + clean;
  if (clean.length === 7) {
    year = parseInt(clean.slice(0, 3), 10) + 1911;
    month = parseInt(clean.slice(3, 5), 10) - 1;
    day = parseInt(clean.slice(5, 7), 10);
  } else if (clean.length === 8) {
    year = parseInt(clean.slice(0, 4), 10);
    month = parseInt(clean.slice(4, 6), 10) - 1;
    day = parseInt(clean.slice(6, 8), 10);
  } else {
    return false;
  }
  const target = new Date(year, month, day);
  if (isNaN(target.getTime())) return false;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return target.getTime() >= today.getTime();
}

// 解析民國年 (1151102) 或西元年 (2026-11-02) 並組合節次起訖 Date 物件
function buildEventTimeRange(dateInput, periodNum) {
  let clean = String(dateInput || '').replace(/[^0-9]/g, '').trim();
  let year, month, day;

  if (clean.length === 6) clean = '0' + clean;
  if (clean.length === 7) {
    year = parseInt(clean.slice(0, 3), 10) + 1911;
    month = parseInt(clean.slice(3, 5), 10) - 1;
    day = parseInt(clean.slice(5, 7), 10);
  } else if (clean.length === 8) {
    year = parseInt(clean.slice(0, 4), 10);
    month = parseInt(clean.slice(4, 6), 10) - 1;
    day = parseInt(clean.slice(6, 8), 10);
  } else {
    return null;
  }

  const p = Number(periodNum);
  const slot = PERIOD_TIME_MAP[p];
  if (!slot || isNaN(p) || p < 0 || p > 8) {
    const allDayDate = new Date(year, month, day);
    return isNaN(allDayDate.getTime()) ? null : { isAllDay: true, date: allDayDate };
  }

  const startTime = new Date(year, month, day, slot.start[0], slot.start[1], 0);
  const endTime = new Date(year, month, day, slot.end[0], slot.end[1], 0);
  if (isNaN(startTime.getTime())) return null;

  return { isAllDay: false, startTime: startTime, endTime: endTime, periodLabel: slot.label };
}

// 計算「固定當日早上 08:00 通知」需設定的提前分鐘數（第 0 節 07:30 早自習提前 15 分於 07:15 提醒以免錯過）
function calcFixed0800ReminderMinutes(startTime) {
  if (!startTime || isNaN(startTime.getTime())) return 15;
  const eightAm = new Date(startTime.getFullYear(), startTime.getMonth(), startTime.getDate(), 8, 0, 0);
  const diffMin = Math.round((startTime.getTime() - eightAm.getTime()) / 60000);
  if (diffMin < 0) return 15; // 早於 08:00（如 07:30 早自習）改於 07:15 提醒
  return diffMin;
}

// 套用事件顏色與提醒時間（預設固定當日早上 08:00 通知）
function applyEventStyleAndReminder(ev, colorId, reminderSetting, startTime) {
  if (!ev) return;
  if (colorId) {
    try { ev.setColor(String(colorId)); } catch (e) {}
  }
  try {
    ev.removeAllReminders();
    const settingStr = (reminderSetting === undefined || reminderSetting === null || reminderSetting === '')
      ? 'fixed_0800'
      : String(reminderSetting);

    if (settingStr === '0') {
      return; // 關閉提醒
    }
    if (settingStr === 'fixed_0800') {
      const mins = calcFixed0800ReminderMinutes(startTime || ev.getStartTime());
      ev.addPopupReminder(mins);
      return;
    }
    const numMin = Number(settingStr);
    if (!isNaN(numMin) && numMin > 0) {
      ev.addPopupReminder(numMin);
    } else {
      const mins = calcFixed0800ReminderMinutes(startTime || ev.getStartTime());
      ev.addPopupReminder(mins);
    }
  } catch (e) {}
}

// 建立排代／代導 Google 日曆行程（不含假別與事由、固定 08:00 提醒、邀請代課＋請假兩位教師並寄 Email）
function createTaskCalendarEvent(cal, taskObj, calendarConfig, explicitGuests, emailMap) {
  try {
    if (!cal) return '未同步';
    const cfg = calendarConfig || {};
    if (cfg.enableAutoSync === false) return '未同步';

    // 過去歷史日期不寫入日曆（避免 CSV 補登洗版）
    if (!isDateTodayOrFuture(taskObj.date)) {
      return '略過(歷史)';
    }

    const cpRaw = String(taskObj.classPeriod || '').trim();
    const isHr = cpRaw.indexOf('代導') !== -1 || String(taskObj.classId || '').trim() === '代導' || Number(taskObj.period) === 0;
    const periodToUse = isHr ? 0 : (Number(taskObj.period) || 1);
    const timeRange = buildEventTimeRange(taskObj.date, periodToUse);
    if (!timeRange) return '日期異常';

    // 防重複：同時段已有相同系統編號時直接回傳既有 eventId
    if (!timeRange.isAllDay && taskObj.id) {
      const existingEvents = cal.getEvents(timeRange.startTime, timeRange.endTime);
      for (let i = 0; i < existingEvents.length; i++) {
        if ((existingEvents[i].getDescription() || '').indexOf(String(taskObj.id)) !== -1) {
          return '已同步|' + existingEvents[i].getId();
        }
      }
    }

    const colorId = isHr ? EVENT_KIND_COLOR_MAP['homeroom'] : EVENT_KIND_COLOR_MAP['sub'];
    const cpText = isHr ? (cpRaw || '代導') : (cpRaw || `${taskObj.classId || ''}/${periodToUse}`);

    // 標題與內文刻意不放假別（特殊專案／公假／病假等）與請假事由，保護同仁隱私
    const title = isHr
      ? `[代導] ${taskObj.subTeacher} → ${cpText}（代${taskObj.origTeacher || ''}）`
      : `[代課] ${taskObj.subTeacher} → ${cpText} ${taskObj.subject || ''}（代${taskObj.origTeacher || ''}）`.replace(/\s+/g, ' ').trim();

    const descLines = [
      `【飛沙國中 課務排代通知】`,
      `• 授課／代理教師：${taskObj.subTeacher} (${taskObj.subTitle || '教師'})`,
      `• 原任課教師：${taskObj.origTeacher || '無'}`,
      `• 班級／節次：${cpText}${taskObj.subject ? ' ' + taskObj.subject : ''}`,
      `• 系統編號：${taskObj.id || ''}`
    ];

    const options = {
      description: descLines.join('\n'),
      location: isHr ? '導師室/班級' : `${taskObj.classId || ''} 教室`
    };

    // 同時邀請「代課＋請假」兩位老師並寄送 Email 邀請信
    const guests = resolveGuestsList(explicitGuests, [taskObj.subTeacher, taskObj.origTeacher], emailMap, cfg.inviteGuests);
    if (guests.length > 0) {
      options.guests = guests.join(',');
      options.sendInvites = true;
    }

    let ev;
    if (timeRange.isAllDay) {
      ev = cal.createAllDayEvent(title, timeRange.date, options);
    } else {
      ev = cal.createEvent(title, timeRange.startTime, timeRange.endTime, options);
    }

    if (ev) {
      const remSetting = cfg.reminderMode || cfg.reminderMinutes || 'fixed_0800';
      applyEventStyleAndReminder(ev, colorId, remSetting, timeRange.startTime);
      return `已同步|${ev.getId()}`;
    }
    return '未同步';
  } catch (err) {
    Logger.log('建立排代日曆行程失敗：' + err.message);
    return '同步失敗';
  }
}

// 建立互調課 Google 日曆行程 (原時段 + 調移時段，不含事由、固定 08:00 提醒、邀請雙方並寄 Email)
function createSwapCalendarEvents(cal, swapObj, calendarConfig, explicitGuests, emailMap) {
  const eventIds = [];
  try {
    if (!cal) return eventIds;
    const cfg = calendarConfig || {};
    if (cfg.enableAutoSync === false || cfg.syncSwaps === false) return eventIds;

    const guests = resolveGuestsList(explicitGuests, [swapObj.origTeacher, swapObj.targetTeacher], emailMap, cfg.inviteGuests);
    const colorId = EVENT_KIND_COLOR_MAP['swap'] || '9';
    const remSetting = cfg.reminderMode || cfg.reminderMinutes || 'fixed_0800';

    // 1. 原課堂異動行程（若為今日或未來）
    if (isDateTodayOrFuture(swapObj.origDate)) {
      const origRange = buildEventTimeRange(swapObj.origDate, swapObj.origPeriod);
      if (origRange && !origRange.isAllDay) {
        const title1 = `[調課] ${swapObj.targetTeacher} 授課（原${swapObj.origTeacher}｜${swapObj.origClassSubject} 第${swapObj.origPeriod}節）`;
        const desc1 = [
          `【飛沙國中 同仁互調課通知】`,
          `• 本時段授課教師：${swapObj.targetTeacher}`,
          `• 原排定教師：${swapObj.origTeacher} (${swapObj.origClassSubject || ''})`,
          `• 對調時段：${swapObj.targetDate} 第${swapObj.targetPeriod}節 (${swapObj.targetClassSubject || ''})`,
          `• 調課單號：${swapObj.id || ''}`
        ].join('\n');
        const opt1 = { description: desc1, location: '飛沙國中' };
        if (guests.length > 0) {
          opt1.guests = guests.join(',');
          opt1.sendInvites = true;
        }
        const ev1 = cal.createEvent(title1, origRange.startTime, origRange.endTime, opt1);
        if (ev1) {
          applyEventStyleAndReminder(ev1, colorId, remSetting, origRange.startTime);
          eventIds.push(ev1.getId());
        }
      }
    }

    // 2. 調移目標時段行程（若為今日或未來）
    if (isDateTodayOrFuture(swapObj.targetDate)) {
      const targetRange = buildEventTimeRange(swapObj.targetDate, swapObj.targetPeriod);
      if (targetRange && !targetRange.isAllDay) {
        const title2 = `[調課] ${swapObj.origTeacher} 授課（原${swapObj.targetTeacher}｜${swapObj.targetClassSubject} 第${swapObj.targetPeriod}節）`;
        const desc2 = [
          `【飛沙國中 同仁互調課通知】`,
          `• 本時段授課教師：${swapObj.origTeacher}`,
          `• 原排定教師：${swapObj.targetTeacher} (${swapObj.targetClassSubject || ''})`,
          `• 對調時段：${swapObj.origDate} 第${swapObj.origPeriod}節 (${swapObj.origClassSubject || ''})`,
          `• 調課單號：${swapObj.id || ''}`
        ].join('\n');
        const opt2 = { description: desc2, location: '飛沙國中' };
        if (guests.length > 0) {
          opt2.guests = guests.join(',');
          opt2.sendInvites = true;
        }
        const ev2 = cal.createEvent(title2, targetRange.startTime, targetRange.endTime, opt2);
        if (ev2) {
          applyEventStyleAndReminder(ev2, colorId, remSetting, targetRange.startTime);
          eventIds.push(ev2.getId());
        }
      }
    }
  } catch (err) {
    Logger.log('建立調課日曆行程失敗：' + err.message);
  }
  return eventIds;
}

// 依據 calendarStatus 或 eventIds 字串刪除 Google 日曆對應行程（含單號備援清理）
function deleteCalendarEventsFromStatus(cal, statusStr, fallbackRecordId) {
  let deleted = 0;
  try {
    if (!cal) return 0;
    const raw = String(statusStr || '');
    if (raw.indexOf('|') !== -1) {
      const parts = raw.split('|');
      const idsPart = parts.slice(1).join('|');
      const eventIds = idsPart.split(',').map(s => s.trim()).filter(Boolean);
      eventIds.forEach(evId => {
        try {
          const ev = cal.getEventById(evId);
          if (ev) {
            ev.deleteEvent();
            deleted++;
          }
        } catch (innerErr) {
          Logger.log('刪除單筆日曆行程略過 (' + evId + ')：' + innerErr.message);
        }
      });
    }

    if (deleted === 0 && fallbackRecordId) {
      const now = new Date();
      const fromDt = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
      const toDt = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000);
      const found = cal.getEvents(fromDt, toDt, { search: String(fallbackRecordId) });
      found.forEach(ev => {
        if ((ev.getDescription() || '').indexOf(String(fallbackRecordId)) !== -1) {
          ev.deleteEvent();
          deleted++;
        }
      });
    }
  } catch (err) {
    Logger.log('刪除日曆行程異常：' + err.message);
  }
  return deleted;
}

// 建立與前端 buildTaskFingerprint 完全一致的四欄位唯一指紋
function buildServerTaskFingerprint(t) {
  let d = String(t.date || '').replace(/[^0-9]/g, '').trim();
  if (d.length === 6) d = '0' + d;
  const sub = String(t.subTeacher || '').trim();
  const orig = String(t.origTeacher || '').trim();
  let cp = String(t.classPeriod || '').trim();
  if (!cp) {
    const cid = String(t.classId || '').trim();
    const p = String(t.period || '').trim();
    cp = (cid === '代導') ? '代導' : (cid && p ? `${cid}/${p}` : cid);
  }
  return `${d}|${sub}|${orig}|${cp}`;
}

// ==========================================
// 1. 首次建置與手動補同步工具 (可直接於 GAS 編輯器上方選擇執行)
// ==========================================
function initAllSplitDatabases() {
  const baseSS = getTargetSpreadsheet('BASE_SHEET_ID');
  getOrCreateSheet(baseSS, 'BaselineSchedule', ['classId', 'day', 'period', 'subject', 'teacher', 'isOvertime', 'isSpecialEd']);
  getOrCreateSheet(baseSS, 'Holidays', ['rocDate', 'name', 'type']);
  const sysSheet = getOrCreateSheet(baseSS, 'SystemConfig', ['key', 'value', 'note']);
  if (sysSheet.getLastRow() === 1) {
    sysSheet.getRange(2, 1, 4, 3).setValues([
      ['startDate', '2026-08-31T00:00:00', '115-1 學期開學日 (週一)'],
      ['totalWeeks', '21', '全學期總週數'],
      ['rateNormal', '455', '日間第1~7節公費代課鐘點費'],
      ['rateEighth', '500', '第8節課後輔導代收代付鐘點費']
    ]);
  }

  const authSS = getTargetSpreadsheet('AUTH_SHEET_ID');
  const teacherSheet = getOrCreateSheet(authSS, 'Teachers', ['teacherName', 'title', 'subject', 'homeroomClass', 'baseHours', 'overloadHours', 'overloadPeriods', 'pin', 'email']);
  if (teacherSheet.getLastRow() === 1) {
    const defaultTeachers = [
      ['阮建安', '701導師', '國文/數學', '701', 16, 1, '1-5', '1234', ''],
      ['蔡明振', '801導師', '國文', '801', 16, 3, '1-3,2-6,3-6', '1234', ''],
      ['張碧菁', '901導師', '數學', '901', 16, 1, '5-4', '1234', ''],
      ['林㞽鋌', '902導師', '自然', '902', 16, 3, '2-4,3-4,4-5', '1234', ''],
      ['吳靜瑜', '專任教師', '英語', '', 20, 0, '', '1234', ''],
      ['蔡芷儀', '專任教師', '藝術', '', 20, 0, '', '1234', ''],
      ['陳文鈴', '專任教師', '綜合/童軍', '', 20, 0, '', '1234', ''],
      ['施銘權', '教務組長', '數學', '', 10, 2, '1-7,4-6', '1234', ''],
      ['林秋霞', '訓導組長', '體育', '', 10, 1, '2-2', '1234', ''],
      ['李貞慧', '輔導主任', '社會', '', 8, 3, '2-1,2-4,4-3', '1234', ''],
      ['吳俊德', '總務主任', '生科/健體', '', 8, 0, '', '1234', ''],
      ['蔡麗昭', '教導主任', '自然', '', 8, 2, '3-3,4-3', '1234', ''],
      ['鄭宇涵', '資源班導師', '特教', '', 18, 0, '', '1234', '']
    ];
    teacherSheet.getRange(2, 1, defaultTeachers.length, 9).setValues(defaultTeachers);
  }

  const adminSheet = getOrCreateSheet(authSS, 'AdminAuth', ['role', 'accountName', 'password', 'updatedAt']);
  if (adminSheet.getLastRow() === 1) {
    adminSheet.getRange(2, 1, 1, 4).setValues([
      ['admin', '施銘權 (教務組長)', '1234', new Date().toLocaleString('zh-TW')]
    ]);
  }

  const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');
  getOrCreateSheet(transSS, 'swaps', [
    'id', 'origTeacher', 'origDate', 'origPeriod', 'origClassSubject',
    'targetTeacher', 'targetDate', 'targetPeriod', 'targetClassSubject',
    'reason', 'status', 'timestamp'
  ]);
  getOrCreateSheet(transSS, 'tasks', [
    'id', 'semester', 'feeType', 'subTeacher', 'subTitle', 'docNo',
    'date', 'period', 'classId', 'subject', 'hours', 'hourlyRate',
    'homeroomFee', 'totalAmount', 'origTeacher', 'reason', 'calendarStatus', 'classPeriod'
  ]);

  const archiveId = PropertiesService.getScriptProperties().getProperty('ARCHIVE_SHEET_ID');
  if (archiveId) {
    const archSS = SpreadsheetApp.openById(archiveId.trim());
    getOrCreateSheet(archSS, 'MonthlyArchive', ['archiveId', 'semester', 'reportType', 'dateRange', 'summaryJson', 'lockedBy', 'lockedAt']);
  }

  Logger.log('✅ 飛沙國中 115-1 分流資料庫工作表與表頭全部初始化完成！');
}

// 一鍵補同步工具：將試算表 tasks 與 swaps 中「今日及未來且尚未同步」的紀錄補建至 Google 日曆
function syncAllPendingCalendar(calendarConfig) {
  const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');
  const cfg = calendarConfig || {};
  const cal = getTargetCalendar(cfg.calendarId);
  const emailMap = getTeacherEmailMapFromAuth();
  let syncedCount = 0;

  // 1. 補同步 tasks
  const taskSheet = transSS.getSheetByName('tasks');
  if (taskSheet && taskSheet.getLastRow() > 1) {
    const data = taskSheet.getDataRange().getValues();
    const headers = data[0].map(h => String(h).trim());
    const calCol = headers.indexOf('calendarStatus');
    if (calCol !== -1) {
      for (let i = 1; i < data.length; i++) {
        const statusVal = String(data[i][calCol] || '').trim();
        if (!statusVal.startsWith('已同步|')) {
          const rowObj = {};
          headers.forEach((h, idx) => { if (h) rowObj[h] = data[i][idx]; });
          if (!isDateTodayOrFuture(rowObj.date)) continue;
          const newStatus = createTaskCalendarEvent(cal, rowObj, cfg, [], emailMap);
          if (newStatus.startsWith('已同步|')) {
            taskSheet.getRange(i + 1, calCol + 1).setValue(newStatus);
            syncedCount++;
          }
        }
      }
    }
  }

  // 2. 補同步 swaps（生效中且尚無 eventId）
  const swapSheet = transSS.getSheetByName('swaps');
  if (cfg.syncSwaps !== false && swapSheet && swapSheet.getLastRow() > 1) {
    const sData = swapSheet.getDataRange().getValues();
    const sHeaders = sData[0].map(h => String(h).trim());
    const stCol = sHeaders.indexOf('status');
    if (stCol !== -1) {
      for (let i = 1; i < sData.length; i++) {
        const stVal = String(sData[i][stCol] || '').trim();
        if (stVal === '生效中') {
          const sObj = {};
          sHeaders.forEach((h, idx) => { if (h) sObj[h] = sData[i][idx]; });
          const evIds = createSwapCalendarEvents(cal, sObj, cfg, [], emailMap);
          if (evIds.length > 0) {
            swapSheet.getRange(i + 1, stCol + 1).setValue('生效中|' + evIds.join(','));
            syncedCount += evIds.length;
          }
        }
      }
    }
  }

  Logger.log('✅ 已補同步 ' + syncedCount + ' 筆未來課務行程至 Google 日曆！');
  return syncedCount;
}

// ==========================================
// 2. HTTP GET 路由：前端拉取資料
// ==========================================
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'init';

  try {
    if (action === 'pullTransactions') {
      const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');
      const slipLogsRaw = sheetToObjects(transSS.getSheetByName('slipEmailLogs')).reverse();
      return jsonResponse({
        success: true,
        swaps: sheetToObjects(transSS.getSheetByName('swaps')),
        tasks: sheetToObjects(transSS.getSheetByName('tasks')),
        slipEmailLogs: slipLogsRaw,
        serverTime: new Date().toISOString()
      });
    }

    const baseSS = getTargetSpreadsheet('BASE_SHEET_ID');
    const authSS = getTargetSpreadsheet('AUTH_SHEET_ID');
    const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');

    const baseline = sheetToObjects(baseSS.getSheetByName('BaselineSchedule')).map(r => ({
      classId: String(r.classId),
      day: Number(r.day),
      period: Number(r.period),
      subject: String(r.subject),
      teacher: String(r.teacher),
      isOvertime: Number(r.isOvertime) || 0,
      isSpecialEd: Number(r.isSpecialEd) || 0
    }));

    const holidays = sheetToObjects(baseSS.getSheetByName('Holidays'));
    const sysConfig = sheetToObjects(baseSS.getSheetByName('SystemConfig'));

    const rawTeachers = sheetToObjects(authSS.getSheetByName('Teachers'));
    const roster = {};
    const homeroomMap = {};
    rawTeachers.forEach(t => {
      const name = String(t.teacherName).trim();
      if (!name) return;
      roster[name] = {
        title: String(t.title || ''),
        subject: String(t.subject || ''),
        baseHours: Number(t.baseHours) || 16,
        overloadHours: Number(t.overloadHours) || 0,
        overloadPeriods: t.overloadPeriods ? String(t.overloadPeriods).split(',').map(s => s.trim()).filter(Boolean) : [],
        email: String(t.email || '').trim()
      };
      if (t.homeroomClass) {
        homeroomMap[String(t.homeroomClass).trim()] = name;
      }
    });

    const swaps = sheetToObjects(transSS.getSheetByName('swaps')).map(s => {
      const st = String(s.status || '');
      if (st.indexOf('生效中|') === 0) {
        return { ...s, status: '生效中', calendarStatus: '已同步|' + st.slice(4) };
      }
      return s;
    });
    const tasks = sheetToObjects(transSS.getSheetByName('tasks'));
    const slipEmailLogs = sheetToObjects(transSS.getSheetByName('slipEmailLogs')).reverse();

    return jsonResponse({
      success: true,
      baseline: baseline,
      holidays: holidays,
      sysConfig: sysConfig,
      roster: roster,
      homeroomMap: homeroomMap,
      swaps: swaps,
      tasks: tasks,
      slipEmailLogs: slipEmailLogs,
      serverTime: new Date().toISOString()
    });

  } catch (err) {
    return jsonResponse({ success: false, error: err.message });
  }
}

// ==========================================
// 3. HTTP POST 路由：驗證、寫入交易與雙向同步 Google 日曆
// ==========================================
function doPost(e) {
  let payload = {};
  try {
    payload = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonResponse({ success: false, error: '無效的 JSON 請求格式' });
  }

  const action = payload.action;
  const lock = LockService.getScriptLock();

  const writeActions = [
    'addSwap', 'cancelSwap', 'addTask', 'batchSyncTasks', 'deleteTask',
    'syncPendingCalendar', 'syncCalendarEvents', 'saveTeacherEmail',
    'changeTeacherPin', 'resetTeacherPin', 'archiveMonthlyReport', 'sendSlipEmail'
  ];
  if (writeActions.indexOf(action) !== -1) {
    if (!lock.tryLock(15000)) {
      return jsonResponse({ success: false, error: '系統目前有多筆課務寫入排隊中，請稍候 3 秒再試！' });
    }
  }

  try {
    // ------------------------------------------
    // A. 身分驗證與教師信箱儲存 (連線至 AUTH_SHEET_ID)
    // ------------------------------------------
    if (action === 'verifyTeacherLogin') {
      const authSS = getTargetSpreadsheet('AUTH_SHEET_ID');
      const teachers = sheetToObjects(authSS.getSheetByName('Teachers'));
      const found = teachers.find(t => String(t.teacherName).trim() === String(payload.teacherName).trim());
      if (!found) return jsonResponse({ success: false, error: '名冊中找不到此教師' });

      const dbPin = String(found.pin || '1234').trim();
      if (dbPin !== String(payload.pin || '').trim()) {
        return jsonResponse({ success: false, error: '調課密碼不正確' });
      }
      return jsonResponse({ success: true, teacherName: found.teacherName, title: found.title });
    }

    if (action === 'verifyAdminLogin') {
      const authSS = getTargetSpreadsheet('AUTH_SHEET_ID');
      const admins = sheetToObjects(authSS.getSheetByName('AdminAuth'));
      const adminRow = admins.find(a => String(a.role).trim() === 'admin');
      if (!adminRow || !adminRow.password) {
        return jsonResponse({ success: false, error: '尚未於 AdminAuth 分頁設定組長密碼' });
      }
      const dbPass = String(adminRow.password).trim();
      if (dbPass !== String(payload.password || '').trim()) {
        return jsonResponse({ success: false, error: '課務組長管理密碼錯誤' });
      }
      return jsonResponse({ success: true, accountName: adminRow.accountName || '課務組長' });
    }

    if (action === 'changeTeacherPin') {
      const authSS = getTargetSpreadsheet('AUTH_SHEET_ID');
      const sheet = authSS.getSheetByName('Teachers');
      const data = sheet.getDataRange().getValues();
      const headers = data[0];
      const nameCol = headers.indexOf('teacherName');
      const pinCol = headers.indexOf('pin');

      for (let i = 1; i < data.length; i++) {
        if (String(data[i][nameCol]).trim() === String(payload.teacherName).trim()) {
          const curPin = String(data[i][pinCol] || '1234').trim();
          if (curPin !== String(payload.oldPin || '').trim()) {
            return jsonResponse({ success: false, error: '原密碼輸入不正確' });
          }
          sheet.getRange(i + 1, pinCol + 1).setValue(String(payload.newPin).trim());
          return jsonResponse({ success: true });
        }
      }
      return jsonResponse({ success: false, error: '找不到該教師資料' });
    }

    if (action === 'resetTeacherPin') {
      const authSS = getTargetSpreadsheet('AUTH_SHEET_ID');
      const sheet = authSS.getSheetByName('Teachers');
      const data = sheet.getDataRange().getValues();
      const headers = data[0];
      const nameCol = headers.indexOf('teacherName');
      const pinCol = headers.indexOf('pin');

      for (let i = 1; i < data.length; i++) {
        if (String(data[i][nameCol]).trim() === String(payload.teacherName).trim()) {
          sheet.getRange(i + 1, pinCol + 1).setValue('1234');
          return jsonResponse({ success: true });
        }
      }
      return jsonResponse({ success: false, error: '找不到該教師資料' });
    }

    // 儲存教師 Google 日曆通知信箱 (自動補 email 欄位，跨電腦共用)
    if (action === 'saveTeacherEmail') {
      const authSS = getTargetSpreadsheet('AUTH_SHEET_ID');
      const sheet = authSS.getSheetByName('Teachers');
      if (!sheet) return jsonResponse({ success: false, error: '找不到 Teachers 工作表' });
      const data = sheet.getDataRange().getValues();
      const headers = data[0].map(h => String(h).trim());
      const nameCol = headers.indexOf('teacherName');
      let emailCol = headers.indexOf('email');
      if (emailCol === -1) {
        emailCol = headers.length;
        sheet.getRange(1, emailCol + 1).setValue('email').setFontWeight('bold').setBackground('#f1f5f9');
      }
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][nameCol]).trim() === String(payload.teacherName).trim()) {
          sheet.getRange(i + 1, emailCol + 1).setValue(String(payload.email || '').trim());
          return jsonResponse({ success: true });
        }
      }
      return jsonResponse({ success: false, error: '找不到該教師資料' });
    }

    // ------------------------------------------
    // B. 互調課寫入與撤銷 (同步建立與刪除 Google 日曆行程 ＋ 邀請雙方 Gmail)
    // ------------------------------------------
    if (action === 'addSwap') {
      const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');
      const sheet = getOrCreateSheet(transSS, 'swaps', [
        'id', 'origTeacher', 'origDate', 'origPeriod', 'origClassSubject',
        'targetTeacher', 'targetDate', 'targetPeriod', 'targetClassSubject',
        'reason', 'status', 'timestamp'
      ]);
      const s = payload.swapData;
      if (!s) return jsonResponse({ success: false, error: '缺少調課資料' });

      const existing = sheetToObjects(sheet);
      const conflict = existing.some(r =>
        String(r.status || '').startsWith('生效中') &&
        String(r.origTeacher) === String(s.origTeacher) &&
        String(r.origDate) === String(s.origDate) &&
        Number(r.origPeriod) === Number(s.origPeriod)
      );
      if (conflict) {
        return jsonResponse({ success: false, error: '後端檢核攔截：該時段已存在生效中的調課紀錄！' });
      }

      const swapId = s.id || ('SW_' + Date.now());
      const calCfg = payload.calendarConfig || {};
      const cal = getTargetCalendar(calCfg.calendarId);
      const emailMap = getTeacherEmailMapFromAuth();
      const explicitGuests = (Array.isArray(payload.calendarEvents) && payload.calendarEvents[0] && payload.calendarEvents[0].guests)
        ? payload.calendarEvents[0].guests : [];
      const eventIds = createSwapCalendarEvents(cal, { ...s, id: swapId }, calCfg, explicitGuests, emailMap);
      const statusWithEvents = eventIds.length > 0 ? `生效中|${eventIds.join(',')}` : (s.status || '生效中');

      sheet.appendRow([
        swapId,
        s.origTeacher,
        String(s.origDate),
        Number(s.origPeriod),
        s.origClassSubject,
        s.targetTeacher,
        String(s.targetDate),
        Number(s.targetPeriod),
        s.targetClassSubject,
        s.reason || '',
        statusWithEvents,
        s.timestamp || new Date().toLocaleString('zh-TW')
      ]);

      const calResults = eventIds.length > 0
        ? [{ recordType: 'swap', recordId: swapId, swapId: swapId, status: '已同步|' + eventIds.join(',') }]
        : [];
      return jsonResponse({
        success: true,
        id: swapId,
        calendarEventsCreated: eventIds.length,
        calendarResults: calResults
      });
    }

    if (action === 'cancelSwap') {
      const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');
      const sheet = transSS.getSheetByName('swaps');
      if (!sheet) return jsonResponse({ success: false, error: '找不到 swaps 工作表' });

      const data = sheet.getDataRange().getValues();
      const headers = data[0];
      const idCol = headers.indexOf('id');
      const statusCol = headers.indexOf('status');
      const calCfg = payload.calendarConfig || {};
      const cal = getTargetCalendar(calCfg.calendarId);

      for (let i = 1; i < data.length; i++) {
        if (String(data[i][idCol]).trim() === String(payload.swapId).trim()) {
          const curStatus = String(data[i][statusCol] || '');
          deleteCalendarEventsFromStatus(cal, curStatus, payload.swapId);
          sheet.getRange(i + 1, statusCol + 1).setValue('已作廢');
          return jsonResponse({ success: true });
        }
      }
      return jsonResponse({ success: false, error: '找不到該筆調課編號' });
    }

    // ------------------------------------------
    // C. 公私費代課寫入、刪除與補同步 (6 大假別分色 ＋ 邀請當事教師 ＋ 僅同步今日及未來)
    // ------------------------------------------
    if (action === 'batchSyncTasks' || action === 'addTask') {
      const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');
      const sheet = getOrCreateSheet(transSS, 'tasks', [
        'id', 'semester', 'feeType', 'subTeacher', 'subTitle', 'docNo',
        'date', 'period', 'classId', 'subject', 'hours', 'hourlyRate',
        'homeroomFee', 'totalAmount', 'origTeacher', 'reason', 'calendarStatus', 'classPeriod'
      ]);

      const taskList = payload.tasks || (payload.taskData ? [payload.taskData] : []);
      if (taskList.length === 0) return jsonResponse({ success: false, error: '無排代資料可寫入' });

      const existing = sheetToObjects(sheet);
      const fingerprintSet = new Set();
      existing.forEach(r => {
        fingerprintSet.add(buildServerTaskFingerprint(r));
      });

      const calCfg = payload.calendarConfig || {};
      const cal = getTargetCalendar(calCfg.calendarId);
      const emailMap = getTeacherEmailMapFromAuth();
      const guestsByTaskId = {};
      if (Array.isArray(payload.calendarEvents)) {
        payload.calendarEvents.forEach(ev => {
          if (ev && ev.recordId && Array.isArray(ev.guests)) {
            guestsByTaskId[ev.recordId] = ev.guests;
          }
        });
      }

      const rowsToAppend = [];
      const calResults = [];
      let skippedDuplicates = 0;
      let calendarCreatedCount = 0;

      taskList.forEach(t => {
        const subName = String(t.subTeacher || '').trim();
        let dStr = String(t.date || '').replace(/[^0-9]/g, '').trim();
        if (dStr.length === 6) dStr = '0' + dStr;

        if (!subName || !dStr) return;

        const fp = buildServerTaskFingerprint({ ...t, date: dStr, subTeacher: subName });
        if (fingerprintSet.has(fp)) {
          skippedDuplicates++;
          return;
        }

        fingerprintSet.add(fp);

        const taskId = t.id || ('TASK_' + Date.now() + '_' + rowsToAppend.length);
        const rawHours = (t.hours !== undefined && t.hours !== null && t.hours !== '') ? Number(t.hours) : 1;
        const rawTotal = (t.totalAmount !== undefined && t.totalAmount !== null && t.totalAmount !== '')
          ? Number(t.totalAmount)
          : ((rawHours * (Number(t.hourlyRate) || 0)) + (Number(t.homeroomFee) || 0));
        const normalizedCp = String(t.classPeriod || '').trim() ||
          (String(t.classId || '').trim() === '代導' ? '代導' : `${t.classId || ''}/${t.period || 1}`);

        const taskRecord = {
          id: taskId,
          semester: t.semester || '115-1',
          feeType: normalizeServerLeaveType(t.feeType || '公假', t.reason),
          subTeacher: subName,
          subTitle: t.subTitle || '',
          docNo: t.docNo || '',
          date: dStr,
          period: Number(t.period) || 0,
          classId: String(t.classId || ''),
          subject: String(t.subject || ''),
          hours: rawHours,
          hourlyRate: Number(t.hourlyRate) || 0,
          homeroomFee: Number(t.homeroomFee) || 0,
          totalAmount: rawTotal,
          origTeacher: String(t.origTeacher || '').trim(),
          reason: t.reason || '',
          classPeriod: normalizedCp
        };

        const calStatus = createTaskCalendarEvent(cal, taskRecord, calCfg, guestsByTaskId[taskId] || [], emailMap);
        if (calStatus.startsWith('已同步|')) {
          calendarCreatedCount++;
        }
        calResults.push({ recordType: 'task', recordId: taskId, status: calStatus });

        rowsToAppend.push([
          taskRecord.id,
          taskRecord.semester,
          taskRecord.feeType,
          taskRecord.subTeacher,
          taskRecord.subTitle,
          taskRecord.docNo,
          taskRecord.date,
          taskRecord.period,
          taskRecord.classId,
          taskRecord.subject,
          taskRecord.hours,
          taskRecord.hourlyRate,
          taskRecord.homeroomFee,
          taskRecord.totalAmount,
          taskRecord.origTeacher,
          taskRecord.reason,
          calStatus,
          taskRecord.classPeriod
        ]);
      });

      if (rowsToAppend.length > 0) {
        sheet.getRange(sheet.getLastRow() + 1, 1, rowsToAppend.length, 18).setValues(rowsToAppend);
      }

      return jsonResponse({
        success: true,
        inserted: rowsToAppend.length,
        skippedDuplicates: skippedDuplicates,
        calendarCreated: calendarCreatedCount,
        calendarResults: calResults
      });
    }

    if (action === 'deleteTask') {
      const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');
      const sheet = transSS.getSheetByName('tasks');
      if (!sheet) return jsonResponse({ success: false, error: '找不到 tasks 工作表' });

      const data = sheet.getDataRange().getValues();
      const headers = data[0];
      const idCol = headers.indexOf('id');
      const calCol = headers.indexOf('calendarStatus');
      const calCfg = payload.calendarConfig || {};
      const cal = getTargetCalendar(calCfg.calendarId);

      for (let i = data.length - 1; i >= 1; i--) {
        if (String(data[i][idCol]).trim() === String(payload.taskId).trim()) {
          if (calCol !== -1) {
            deleteCalendarEventsFromStatus(cal, data[i][calCol], payload.taskId);
          }
          sheet.deleteRow(i + 1);
          return jsonResponse({ success: true });
        }
      }
      return jsonResponse({ success: false, error: '找不到該筆排代編號' });
    }

    // 模組 6「🔄 一鍵補同步未來行程」對應入口（同時保留舊 action syncPendingCalendar）
    if (action === 'syncCalendarEvents') {
      const calCfg = payload.calendarConfig || {};
      const cal = getTargetCalendar(calCfg.calendarId);
      const emailMap = getTeacherEmailMapFromAuth();
      const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');
      const taskSheet = transSS.getSheetByName('tasks');
      const swapSheet = transSS.getSheetByName('swaps');

      const events = Array.isArray(payload.calendarEvents) ? payload.calendarEvents : [];
      const calResults = [];
      let okCount = 0;

      // 依前端傳入的待補同步列表補建，並回寫試算表狀態欄
      const taskRowIndexMap = {};
      let taskCalCol = -1;
      if (taskSheet && taskSheet.getLastRow() > 1) {
        const td = taskSheet.getDataRange().getValues();
        const th = td[0].map(h => String(h).trim());
        const tidCol = th.indexOf('id');
        taskCalCol = th.indexOf('calendarStatus');
        for (let i = 1; i < td.length; i++) {
          taskRowIndexMap[String(td[i][tidCol]).trim()] = i + 1;
        }
      }

      const swapRowIndexMap = {};
      let swapStCol = -1;
      if (swapSheet && swapSheet.getLastRow() > 1) {
        const sd = swapSheet.getDataRange().getValues();
        const sh = sd[0].map(h => String(h).trim());
        const sidCol = sh.indexOf('id');
        swapStCol = sh.indexOf('status');
        for (let i = 1; i < sd.length; i++) {
          swapRowIndexMap[String(sd[i][sidCol]).trim()] = i + 1;
        }
      }

      const swapMergedIds = {};
      events.forEach(ev => {
        if (!ev || !ev.startIso || !ev.endIso) return;
        try {
          const startDt = new Date(ev.startIso);
          const endDt = new Date(ev.endIso);
          if (isNaN(startDt.getTime()) || isNaN(endDt.getTime())) return;

          // 防重複檢查
          const existing = cal.getEvents(startDt, endDt);
          let matched = null;
          const refKey = String(ev.recordId || ev.swapId || '');
          for (let j = 0; j < existing.length; j++) {
            const desc = existing[j].getDescription() || '';
            if (refKey && desc.indexOf(refKey) !== -1) { matched = existing[j]; break; }
            if (ev.swapId && desc.indexOf(ev.swapId) !== -1 && existing[j].getTitle() === ev.title) { matched = existing[j]; break; }
          }

          let finalEv = matched;
          if (!finalEv) {
            const opts = {
              description: (ev.description || '') + (refKey ? '\n[SYS_REF:' + refKey + ']' : ''),
              location: ev.location || '飛沙國中'
            };
            const guests = resolveGuestsList(ev.guests, [], emailMap, calCfg.inviteGuests);
            if (guests.length > 0) {
              opts.guests = guests.join(',');
              opts.sendInvites = true;
            }
            finalEv = cal.createEvent(ev.title || '飛沙國中課務異動', startDt, endDt, opts);
            if (finalEv) {
              const effRem = (ev.reminderMode || calCfg.reminderMode || ev.reminderMinutes || calCfg.reminderMinutes || 'fixed_0800');
              applyEventStyleAndReminder(finalEv, ev.colorId, effRem, startDt);
            }
          }

          if (finalEv) {
            const eid = finalEv.getId();
            okCount++;
            if (ev.recordType === 'task') {
              const statusText = '已同步|' + eid;
              if (taskSheet && taskCalCol !== -1 && taskRowIndexMap[ev.recordId]) {
                taskSheet.getRange(taskRowIndexMap[ev.recordId], taskCalCol + 1).setValue(statusText);
              }
              calResults.push({ recordType: 'task', recordId: ev.recordId, status: statusText });
            } else if (ev.recordType === 'swap' && ev.swapId) {
              if (!swapMergedIds[ev.swapId]) swapMergedIds[ev.swapId] = [];
              swapMergedIds[ev.swapId].push(eid);
            }
          }
          if (events.length > 5) Utilities.sleep(150);
        } catch (err) {
          Logger.log('補同步單筆失敗：' + err.message);
        }
      });

      Object.keys(swapMergedIds).forEach(swId => {
        const idsStr = swapMergedIds[swId].join(',');
        if (swapSheet && swapStCol !== -1 && swapRowIndexMap[swId]) {
          swapSheet.getRange(swapRowIndexMap[swId], swapStCol + 1).setValue('生效中|' + idsStr);
        }
        calResults.push({ recordType: 'swap', recordId: swId, swapId: swId, status: '已同步|' + idsStr });
      });

      return jsonResponse({ success: true, syncedCount: okCount, calendarResults: calResults });
    }

    if (action === 'syncPendingCalendar') {
      const count = syncAllPendingCalendar(payload.calendarConfig || {});
      return jsonResponse({ success: true, syncedCount: count });
    }

    // ------------------------------------------
    // D. 月結核銷封存 (連線至 ARCHIVE_SHEET_ID -> MonthlyArchive)
    // ------------------------------------------
    if (action === 'archiveMonthlyReport') {
      const archSS = getTargetSpreadsheet('ARCHIVE_SHEET_ID');
      const sheet = getOrCreateSheet(archSS, 'MonthlyArchive', [
        'archiveId', 'semester', 'reportType', 'dateRange', 'summaryJson', 'lockedBy', 'lockedAt'
      ]);
      sheet.appendRow([
        'ARC_' + Date.now().toString(36).toUpperCase(),
        payload.semester || '115-1',
        payload.reportType || '5-0',
        payload.dateRange || '',
        JSON.stringify(payload.summaryData || {}),
        payload.lockedBy || '教務組長',
        new Date().toLocaleString('zh-TW')
      ]);
      return jsonResponse({ success: true });
    }

    // ------------------------------------------
    // E. 手動寄發 B5 代調課單圖片檔並寫入寄發時間紀錄 (連線至 TRANS_SHEET_ID -> slipEmailLogs)
    // ------------------------------------------
    if (action === 'sendSlipEmail') {
      const recipients = Array.isArray(payload.recipients)
        ? payload.recipients.map(s => String(s || '').trim()).filter(s => s.indexOf('@') !== -1)
        : [];
      if (recipients.length === 0) {
        return jsonResponse({ success: false, error: '未提供有效的收件 Email 信箱' });
      }
      const b64 = String(payload.imageBase64 || '').trim();
      if (!b64) {
        return jsonResponse({ success: false, error: '缺少 B5 圖片檔資料' });
      }

      const fileName = String(payload.fileName || '飛沙國中_代調課單_B5.png').trim();
      const subject = String(payload.subject || '【飛沙國中代調課通知】B5 代調課單').trim();
      const plainBody = String(payload.body || '檢附雲林縣立飛沙國民中學 B5 代調課單圖片檔，請查收。');
      const bytes = Utilities.base64Decode(b64);
      const blob = Utilities.newBlob(bytes, 'image/png', fileName);

      const escapedHtmlBody = plainBody
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');

      const htmlBody = [
        '<div style="font-family: Microsoft JhengHei, PingFang TC, sans-serif; font-size: 14px; color: #1e293b; line-height: 1.65;">',
        `<p>${escapedHtmlBody}</p>`,
        '<div style="margin-top: 16px;">',
        '<img src="cid:slipImg" alt="飛沙國中 B5 代調課單" style="max-width: 100%; width: 620px; height: auto; border: 1px solid #cbd5e1; border-radius: 6px;">',
        '</div>',
        '</div>'
      ].join('');

      MailApp.sendEmail({
        to: recipients.join(','),
        subject: subject,
        body: plainBody,
        htmlBody: htmlBody,
        attachments: [blob],
        inlineImages: { slipImg: blob }
      });

      const meta = payload.meta || {};
      const logId = 'MAIL_' + Date.now().toString(36).toUpperCase();
      const sentAtStr = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy/MM/dd HH:mm:ss');
      const recordIdsStr = Array.isArray(meta.recordIds) ? meta.recordIds.join(',') : String(meta.recordIds || '');

      const transSS = getTargetSpreadsheet('TRANS_SHEET_ID');
      const logSheet = getOrCreateSheet(transSS, 'slipEmailLogs', [
        'id', 'sentAt', 'weekNum', 'recordIds', 'origTeachers', 'subTeachers',
        'recipients', 'fileName', 'sentBy', 'status'
      ]);

      const statusLabel = String(meta.statusLabel || '已寄發').trim();

      logSheet.appendRow([
        logId,
        sentAtStr,
        meta.weekNum || '',
        recordIdsStr,
        meta.origTeachers || '',
        meta.subTeachers || '',
        recipients.join(', '),
        fileName,
        meta.sentBy || '課務組長',
        statusLabel
      ]);

      return jsonResponse({
        success: true,
        log: {
          id: logId,
          sentAt: sentAtStr,
          weekNum: meta.weekNum || '',
          recordIds: Array.isArray(meta.recordIds) ? meta.recordIds : recordIdsStr.split(',').filter(Boolean),
          origTeachers: meta.origTeachers || '',
          subTeachers: meta.subTeachers || '',
          recipients: recipients.join(', '),
          fileName: fileName,
          sentBy: meta.sentBy || '課務組長',
          status: statusLabel
        }
      });
    }

    return jsonResponse({ success: false, error: '未知的操作指令：' + action });

  } catch (err) {
    return jsonResponse({ success: false, error: err.message });
  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

// 授權測試工具：首次加入 MailApp 寄信功能時，可在 GAS 編輯器上方選取執行一次以觸發 Google 寄信授權
function authorizeMailPermission() {
  Logger.log('✅ MailApp 剩餘今日寄信配額：' + MailApp.getRemainingDailyQuota());
}

// ==========================================
// 4. 輔助工具函式
// ==========================================
function sheetToObjects(sheet) {
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) return [];

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(h => String(h).trim());
  const result = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every(cell => cell === '' || cell === null)) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = row[idx];
    });
    result.push(obj);
  }
  return result;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
