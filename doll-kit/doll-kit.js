/**
 * DollKit v2.0 — 3D 盲盒精品圖層搭配模組（皮克斯／任天堂黏土公仔質感）
 * --------------------------------------------------------------------------
 * 零外部相依（免 Three.js / 免網路 / 本機雙擊 HTML 直接載入），支援 3 種精緻渲染模式：
 *   1. mode: 'full'    — 22 位原裝 3D 盲盒去背高清全身公仔（最精緻・預設）
 *   2. mode: 'gesture' — 6 種真 3D 盲盒手勢樣板（比愛心/比讚/剪刀手/啦啦隊/太鼓棒/握拳）× 任意臉孔 × 自由換色
 *   3. mode: 'body'    — 6 種真 3D 盲盒身材樣板（圓滾/經典Mii/修長/寬肩/裙擺/外套）× 任意臉孔 × 自由換色
 *
 * 臉孔畫風支援一鍵切換：faceStyle: '3d'（3D 黏土臉，無縫融合）或 'watercolor'（手繪水彩臉）
 *
 * 快速用法：
 *   <script src="../doll-kit/doll-assets.js"></script>
 *   <script src="../doll-kit/doll-kit.js"></script>
 *   <script>
 *     // 1. 精品全身 3D 盲盒公仔
 *     DollKit.render('#box', { ...DollFaces.byName('阮建安'), mode: 'full', size: 180 });
 *     // 2. 3D 盲盒手勢自由混搭（例如阮建安換成「帥氣比讚 👍」＋ 換衣服色相）
 *     DollKit.render('#box', { ...DollFaces.byName('阮建安'), mode: 'gesture', gesture: 'thumbs_up', hue: 190 });
 *     // 3. 22 位 3D 盲盒跑跳遊樂場
 *     const pg = DollKit.mountPlayground('#stage', DollFaces.ALL, { mode: 'full' });
 *     // 4. 大公仔衝出來抱牌子報喜
 *     DollKit.showHeroBanner(DollFaces.byName('阮建安'), { badge: '答對了！', title: '滿分 100 分！🎉' });
 *   </script>
 */
(function (global) {
  'use strict';

  const DEFAULT_PHRASES = [
    '加油加油！💖',
    '表現超棒的！🌟',
    '好運加持中！🍀',
    '嘿咻！跳一個！✨',
    '大家一起衝呀！🥳',
    '咚咚咔！開心學習！🥁'
  ];

  function getAssets() {
    return global.DollAssets || { bodies: [], gestures: [], dolls: [] };
  }

  function resolveEl(target) {
    if (!target) return null;
    return typeof target === 'string' ? document.querySelector(target) : target;
  }

  function ensureStyles() {
    if (document.getElementById('doll-kit-styles')) return;
    const style = document.createElement('style');
    style.id = 'doll-kit-styles';
    style.textContent = `
      .dk-doll-wrap {
        position: relative;
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        user-select: none;
        -webkit-user-select: none;
        cursor: pointer;
        vertical-align: bottom;
      }
      .dk-shadow {
        position: absolute;
        bottom: -2px;
        left: 50%;
        transform: translateX(-50%);
        width: 48%;
        height: 8px;
        border-radius: 9999px;
        background: radial-gradient(ellipse at center, rgba(15,23,42,0.18) 0%, rgba(15,23,42,0.07) 52%, rgba(15,23,42,0) 84%);
        pointer-events: none;
        z-index: 0;
        transition: transform 0.2s ease, opacity 0.2s ease;
      }
      .dk-stage-box {
        position: relative;
        z-index: 2;
        display: inline-block;
        transform-origin: 50% 98%;
        will-change: transform;
      }
      .dk-base-img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        pointer-events: none;
      }
      /* 3D 盲盒臉孔清晰無遮擋融合框 */
      .dk-face-slot {
        position: absolute;
        border-radius: 9999px;
        overflow: hidden;
        pointer-events: none;
        box-shadow:
          0 0 0 2.5px rgba(255, 255, 255, 0.92),
          0 2px 6px rgba(15, 23, 42, 0.14);
        background: #ffffff;
      }
      .dk-face-slot img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .dk-face-slot::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: 9999px;
        background: radial-gradient(circle at 30% 16%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 45%);
        pointer-events: none;
      }

      /* 任天堂 2.5D 彈性物理動作動畫 (Squash & Stretch) */
      @keyframes dkIdle3D {
        0%, 100% { transform: translateY(0) scale(1, 1) rotate(-1.5deg); }
        50%      { transform: translateY(-6px) scale(0.985, 1.022) rotate(1.8deg); }
      }
      @keyframes dkRun3D {
        0%, 100% { transform: translateY(0) scale(1.05, 0.94) rotate(-4deg); }
        45%      { transform: translateY(-16px) scale(0.95, 1.06) rotate(4deg); }
      }
      @keyframes dkCheer3D {
        0%, 100% { transform: translateY(0) scale(1.07, 0.92) rotate(-3deg); }
        45%      { transform: translateY(-24px) scale(0.94, 1.08) rotate(3deg); }
      }
      @keyframes dkTension3D {
        0%, 100% { transform: translateX(-2.5px) scale(1.02, 0.97); }
        50%      { transform: translateX(2.5px) scale(1.02, 0.97); }
      }
      @keyframes dkJumpPop3D {
        0%   { transform: translateY(0) scale(1, 1); }
        35%  { transform: translateY(-30px) scale(0.93, 1.10) rotate(7deg); }
        70%  { transform: translateY(-4px) scale(1.08, 0.92) rotate(-4deg); }
        100% { transform: translateY(0) scale(1, 1); }
      }
      @keyframes dkShadowIdle {
        0%, 100% { transform: translateX(-50%) scale(1); opacity: 1; }
        50%      { transform: translateX(-50%) scale(0.90); opacity: 0.78; }
      }
      @keyframes dkShadowBounce {
        0%, 100% { transform: translateX(-50%) scale(1); opacity: 1; }
        45%      { transform: translateX(-50%) scale(0.66); opacity: 0.36; }
      }
      @keyframes dkShadowJumpPop {
        0%   { transform: translateX(-50%) scale(1); opacity: 1; }
        35%  { transform: translateX(-50%) scale(0.56); opacity: 0.26; }
        70%  { transform: translateX(-50%) scale(0.94); opacity: 0.88; }
        100% { transform: translateX(-50%) scale(1); opacity: 1; }
      }

      .dk-mood-idle .dk-stage-box { animation: dkIdle3D 1.65s ease-in-out infinite; }
      .dk-mood-idle .dk-shadow,
      .dk-mood-idle .dk-pg-shadow-oval { animation: dkShadowIdle 1.65s ease-in-out infinite; }
      .dk-mood-run .dk-stage-box { animation: dkRun3D 0.42s ease-in-out infinite; }
      .dk-mood-run .dk-shadow,
      .dk-mood-run .dk-pg-shadow-oval { animation: dkShadowBounce 0.42s ease-in-out infinite; }
      .dk-mood-cheer .dk-stage-box,
      .dk-mood-celebrate .dk-stage-box { animation: dkCheer3D 0.50s cubic-bezier(0.34, 1.4, 0.64, 1) infinite; }
      .dk-mood-cheer .dk-shadow,
      .dk-mood-celebrate .dk-shadow,
      .dk-mood-cheer .dk-pg-shadow-oval,
      .dk-mood-celebrate .dk-pg-shadow-oval { animation: dkShadowBounce 0.50s ease-in-out infinite; }
      .dk-mood-tension .dk-stage-box { animation: dkTension3D 0.13s linear infinite; }
      .dk-jumping .dk-stage-box { animation: dkJumpPop3D 0.48s cubic-bezier(0.34, 1.56, 0.64, 1) !important; }
      .dk-jumping .dk-shadow,
      .dk-jumping .dk-pg-shadow-oval { animation: dkShadowJumpPop 0.48s cubic-bezier(0.34, 1.56, 0.64, 1) !important; }

      /* 漫畫糖果對話氣泡 */
      @keyframes dkBubbleIn {
        0% { opacity: 0; transform: translate(-50%, -70%) scale(0.5); }
        70% { opacity: 1; transform: translate(-50%, -108%) scale(1.06); }
        100% { opacity: 1; transform: translate(-50%, -100%) scale(1); }
      }
      .dk-bubble {
        position: absolute;
        left: 50%;
        top: 0;
        transform: translate(-50%, -100%);
        background: #ffffff;
        color: #1e293b;
        border: 2.5px solid #1e293b;
        border-radius: 9999px;
        padding: 4px 12px;
        font-family: 'Zen Maru Gothic', 'Noto Sans TC', 'Microsoft JhengHei', sans-serif;
        font-size: 12.5px;
        font-weight: 900;
        white-space: nowrap;
        box-shadow: 0 3px 0 #1e293b;
        pointer-events: none;
        z-index: 40;
        animation: dkBubbleIn 0.25s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
      }
      .dk-bubble::after {
        content: '';
        position: absolute;
        left: 50%;
        bottom: -7px;
        transform: translateX(-50%);
        border-left: 5px solid transparent;
        border-right: 5px solid transparent;
        border-top: 7px solid #1e293b;
      }
      .dk-bubble-gold {
        background: linear-gradient(180deg, #fef9c3 0%, #fde047 100%);
        box-shadow: 0 3px 0 #f43f5e;
      }

      /* 遊樂場容器與獨立底層地板陰影圖層 */
      .dk-playground {
        position: relative;
        overflow: visible;
        width: 100%;
        min-height: 190px;
      }
      .dk-pg-shadows {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 1;
      }
      .dk-pg-shadow {
        position: absolute;
        bottom: 1px;
        left: 0;
        height: 8px;
        transform-origin: 50% 50%;
        will-change: transform;
        pointer-events: none;
      }
      .dk-pg-shadow-oval {
        position: absolute;
        left: 50%;
        top: 0;
        width: 48%;
        height: 100%;
        transform: translateX(-50%);
        border-radius: 9999px;
        background: radial-gradient(ellipse at center, rgba(15,23,42,0.17) 0%, rgba(15,23,42,0.06) 54%, rgba(15,23,42,0) 86%);
      }
      .dk-pg-actor {
        position: absolute;
        bottom: 4px;
        left: 0;
        transform-origin: 50% 100%;
        will-change: transform;
      }
      .dk-pg-heart {
        position: absolute;
        pointer-events: none;
        font-size: 18px;
        z-index: 60;
        animation: dkFloatUp 0.85s ease-out forwards;
      }
      @keyframes dkFloatUp {
        0% { opacity: 1; transform: translate(-50%, 0) scale(0.7); }
        100% { opacity: 0; transform: translate(-50%, -46px) scale(1.25); }
      }

      /* 大公仔報喜彈窗 */
      .dk-hero-overlay {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.56);
        backdrop-filter: blur(4px);
        cursor: pointer;
        font-family: 'Zen Maru Gothic', 'Noto Sans TC', 'Microsoft JhengHei', sans-serif;
      }
      @keyframes dkHeroIn {
        0% { opacity: 0; transform: translateY(180px) scale(0.24); }
        65% { opacity: 1; transform: translateY(-8px) scale(1.06); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      .dk-hero-stage {
        display: flex;
        flex-direction: column;
        align-items: center;
        animation: dkHeroIn 0.52s cubic-bezier(0.22, 1.25, 0.36, 1) forwards;
      }
      .dk-hero-board {
        position: relative;
        margin-top: -54px;
        z-index: 8;
        padding: 7px;
        border-radius: 28px;
        border: 3.5px solid #1e293b;
        background: linear-gradient(135deg, #fde68a, #fbcfe8, #bae6fd, #a7f3d0);
        box-shadow: 0 9px 0 #1e293b, 0 18px 34px rgba(30, 41, 59, 0.2);
        min-width: min(460px, 82vw);
      }
      .dk-hero-board-inner {
        background: #ffffff;
        border: 2.5px solid #1e293b;
        border-radius: 21px;
        padding: 18px 30px;
        text-align: center;
      }
      .dk-hero-hand {
        position: absolute;
        top: 50%;
        width: 44px;
        height: 44px;
        border-radius: 9999px;
        border: 3px solid #1e293b;
        box-shadow: 0 3px 0 #1e293b;
        transform: translateY(-50%);
      }
    `;
    document.head.appendChild(style);
  }

  function findTemplate(mode, bodyId, gestureId) {
    const assets = getAssets();
    if (mode === 'body') {
      return assets.bodies.find(b => b.id === bodyId) || assets.bodies[1] || assets.bodies[0];
    }
    return assets.gestures.find(g => g.id === gestureId) || assets.gestures[0];
  }

  /**
   * 建構公仔內部 DOM（依 mode 決定顯示：原裝 3D 全身 / 3D 身材樣板＋臉 / 3D 手勢樣板＋臉）
   */
  function renderDollContent(wrap, state) {
    const assets = getAssets();
    const h = state.height || state.size || 170;

    // 決定使用的臉孔圖 (3D 黏土臉 or 水彩臉 or 自訂 URL)
    let faceSrc = state.faceUrl || '';
    if (!faceSrc) {
      faceSrc = (state.faceStyle === 'watercolor')
        ? (state.faceWatercolor || state.face3d || '')
        : (state.face3d || state.faceWatercolor || '');
    }

    let baseSrc = '';
    let aspect = 0.72;
    let faceBox = null;

    if (state.mode === 'full' && state.full3d) {
      baseSrc = state.full3d;
      aspect = (state.fullW && state.fullH) ? (state.fullW / state.fullH) : 0.76;
    } else {
      const tpl = findTemplate(state.mode === 'body' ? 'body' : 'gesture', state.body, state.gesture);
      if (tpl) {
        baseSrc = tpl.img;
        aspect = (tpl.w && tpl.h) ? (tpl.w / tpl.h) : 0.65;
        faceBox = tpl.face;
      }
    }

    const w = Math.round(h * aspect);
    const wrapW = Math.max(w, Math.round(h * 0.56));
    wrap.style.width = `${wrapW}px`;
    wrap.style.height = `${h}px`;
    if (state._shadowEl) {
      state._shadowEl.style.width = `${wrapW}px`;
    }

    // 色相調整濾鏡只套在 3D 樣板底圖上，臉孔完全維持自然膚色不變色！
    const hueDeg = Number(state.hue || 0);
    const satVal = state.saturate !== undefined ? Number(state.saturate) : 1;
    const imgFilter = (state.mode !== 'full' && (hueDeg !== 0 || satVal !== 1))
      ? `filter: hue-rotate(${hueDeg}deg) saturate(${satVal});`
      : '';

    let faceHTML = '';
    if (faceBox && faceSrc && !state.blankFace) {
      const dPx = (faceBox.rH * 2 * h).toFixed(1);
      const leftPct = (faceBox.cx * 100).toFixed(2);
      const topPct = (faceBox.cy * 100).toFixed(2);
      faceHTML = `
        <div class="dk-face-slot" style="width:${dPx}px;height:${dPx}px;left:${leftPct}%;top:${topPct}%;transform:translate(-50%,-50%);">
          <img src="${faceSrc}" alt="${state.name || 'face'}">
        </div>
      `;
    }

    const shadowHTML = (state.hideShadow || state._shadowEl) ? '' : '<div class="dk-shadow"></div>';

    wrap.innerHTML = `
      ${shadowHTML}
      <div class="dk-stage-box" style="width:${w}px;height:${h}px;">
        <img class="dk-base-img" src="${baseSrc}" alt="${state.name || '3D Doll'}" style="${imgFilter}">
        ${faceHTML}
      </div>
    `;
  }

  /**
   * 建立單一 3D 盲盒公仔實體
   */
  function createDoll(config = {}) {
    ensureStyles();
    const state = {
      id: config.id || '',
      name: config.name || '',
      mode: config.mode || (config.full3d ? 'full' : 'gesture'), // full | gesture | body
      faceStyle: config.faceStyle || '3d', // 3d | watercolor
      faceUrl: config.faceUrl || '',
      face3d: config.face3d || '',
      faceWatercolor: config.faceWatercolor || '',
      full3d: config.full3d || '',
      fullW: config.fullW || 0,
      fullH: config.fullH || 0,
      body: config.body || config.bodyType || 'classic_mii',
      gesture: config.gesture || 'heart_pose',
      hue: config.hue || 0,
      saturate: config.saturate !== undefined ? config.saturate : 1,
      rimColor: config.rimColor || '#fb7185',
      skinColor: config.skinColor || '#ffd5bb',
      size: config.size || config.height || 170,
      mood: config.mood || 'idle',
      blankFace: !!config.blankFace,
      hideShadow: !!config.hideShadow,
      _shadowEl: config.shadowEl || null
    };

    if (config.faceId && global.DollFaces) {
      const preset = global.DollFaces.byId(config.faceId);
      if (preset) Object.assign(state, preset, config);
    } else if (config.personName && global.DollFaces) {
      const preset = global.DollFaces.byName(config.personName);
      if (preset) Object.assign(state, preset, config);
    }

    const wrap = document.createElement('div');
    wrap.className = `dk-doll-wrap dk-mood-${state.mood}`;
    renderDollContent(wrap, state);

    let bubbleEl = null;
    let bubbleTimer = null;

    function say(text, durationMs = 2600, gold = false) {
      clearTimeout(bubbleTimer);
      if (bubbleEl && bubbleEl.parentNode) bubbleEl.parentNode.removeChild(bubbleEl);
      if (!text) return;
      bubbleEl = document.createElement('div');
      bubbleEl.className = 'dk-bubble' + (gold ? ' dk-bubble-gold' : '');
      bubbleEl.textContent = text;
      wrap.appendChild(bubbleEl);
      if (durationMs > 0) {
        bubbleTimer = setTimeout(() => {
          if (bubbleEl && bubbleEl.parentNode) bubbleEl.parentNode.removeChild(bubbleEl);
          bubbleEl = null;
        }, durationMs);
      }
    }

    function jump() {
      wrap.classList.remove('dk-jumping');
      if (state._shadowEl) state._shadowEl.classList.remove('dk-jumping');
      void wrap.offsetWidth;
      wrap.classList.add('dk-jumping');
      if (state._shadowEl) state._shadowEl.classList.add('dk-jumping');
      setTimeout(() => {
        wrap.classList.remove('dk-jumping');
        if (state._shadowEl) state._shadowEl.classList.remove('dk-jumping');
      }, 500);
    }

    function setMood(newMood) {
      const moods = ['dk-mood-idle', 'dk-mood-run', 'dk-mood-cheer', 'dk-mood-celebrate', 'dk-mood-tension'];
      wrap.classList.remove(...moods);
      if (state._shadowEl) state._shadowEl.classList.remove(...moods);
      state.mood = newMood || 'idle';
      wrap.classList.add(`dk-mood-${state.mood}`);
      if (state._shadowEl) state._shadowEl.classList.add(`dk-mood-${state.mood}`);
    }

    function update(partial = {}) {
      Object.assign(state, partial);
      wrap.className = `dk-doll-wrap dk-mood-${state.mood}`;
      if (state._shadowEl) state._shadowEl.className = `dk-pg-shadow dk-mood-${state.mood}`;
      const prevBubble = bubbleEl;
      renderDollContent(wrap, state);
      if (prevBubble) wrap.appendChild(prevBubble);
    }

    wrap.addEventListener('click', (e) => {
      jump();
      if (typeof config.onClick === 'function') {
        config.onClick(handle, e);
      } else if (config.autoSpeak !== false) {
        const phrase = config.clickPhrase || DEFAULT_PHRASES[Math.floor(Math.random() * DEFAULT_PHRASES.length)];
        say(phrase, 2400);
      }
    });

    if (config.bubble) say(config.bubble, config.bubbleDuration || 0);

    const handle = {
      el: wrap,
      state,
      say,
      jump,
      setMood,
      update,
      destroy() {
        clearTimeout(bubbleTimer);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      }
    };
    return handle;
  }

  function render(target, config = {}) {
    const el = resolveEl(target);
    if (!el) return null;
    if (config.clear !== false) el.innerHTML = '';
    const doll = createDoll(config);
    el.appendChild(doll.el);
    return doll;
  }

  /**
   * 3D 盲盒多人跑跳遊樂場（支援 'full' 全身原裝 / 'gesture' 3D手勢混搭 / 'body' 3D身材混搭！）
   */
  function mountPlayground(target, dollsList = [], options = {}) {
    ensureStyles();
    const host = resolveEl(target);
    if (!host) return null;

    const stage = document.createElement('div');
    stage.className = 'dk-playground';
    if (options.height) stage.style.height = typeof options.height === 'number' ? `${options.height}px` : options.height;
    host.innerHTML = '';
    host.appendChild(stage);

    const dollSize = options.dollSize || (dollsList.length > 14 ? 114 : 132);
    let renderMode = options.mode || 'full';
    let faceStyle = options.faceStyle || '3d';
    let mode = 'idle';
    let actors = [];
    let rafId = null;
    let lastT = performance.now();
    let destroyed = false;

    function spawnHeart(x, y) {
      const h = document.createElement('div');
      h.className = 'dk-pg-heart';
      h.textContent = Math.random() < 0.5 ? '💖' : '⭐';
      h.style.left = `${x}px`;
      h.style.top = `${y}px`;
      stage.appendChild(h);
      setTimeout(() => h.remove(), 860);
    }

    function buildActors(list) {
      stage.innerHTML = '';
      actors = [];
      const shadowLayer = document.createElement('div');
      shadowLayer.className = 'dk-pg-shadows';
      stage.appendChild(shadowLayer);

      const w = Math.max(320, stage.clientWidth || 860);
      const count = list.length;
      list.forEach((item, i) => {
        const shadowEl = document.createElement('div');
        shadowEl.className = 'dk-pg-shadow dk-mood-idle';
        shadowEl.innerHTML = '<div class="dk-pg-shadow-oval"></div>';
        shadowLayer.appendChild(shadowEl);

        const holder = document.createElement('div');
        holder.className = 'dk-pg-actor';
        const doll = createDoll({
          ...item,
          mode: item.mode || renderMode,
          faceStyle: item.faceStyle || faceStyle,
          size: dollSize,
          mood: 'idle',
          hideShadow: true,
          shadowEl,
          onClick: (d) => {
            const actor = actors[i];
            if (actor) {
              actor.targetX = 16 + Math.random() * Math.max(80, (stage.clientWidth || 860) - dollSize - 32);
              actor.wait = 0.1;
              spawnHeart(actor.x + dollSize * 0.4, Math.max(16, stage.clientHeight - dollSize));
            }
            if (typeof options.onDollClick === 'function') {
              options.onDollClick(item, d);
            } else {
              d.say(DEFAULT_PHRASES[Math.floor(Math.random() * DEFAULT_PHRASES.length)], 2400);
            }
          }
        });
        holder.appendChild(doll.el);
        stage.appendChild(holder);

        const pad = 12;
        const availW = Math.max(100, w - dollSize - pad * 2);
        const startX = pad + (count > 1 ? (i / (count - 1)) * availW : availW * 0.5);
        // depth: 0 = 最前排 (貼地底、較大、zIndex 最高), 1 = 後排 (略往後、較小、zIndex 較低)
        const depth = (i % 3) * 0.5;

        actors.push({
          index: i,
          item,
          holder,
          shadowEl,
          doll,
          x: startX,
          y: depth * 14, // 柔和地面縱深 (0px ~ 14px)，腳踏實地不浮空！
          vx: 0,
          targetX: pad + Math.random() * availW,
          wait: 0.2 + Math.random() * 1.8,
          speed: 74 + Math.random() * 46,
          bumpCd: 0
        });
      });
    }

    buildActors(dollsList);

    function setMode(newMode) {
      mode = newMode || 'idle';
      const w = Math.max(320, stage.clientWidth || 860);
      const availW = Math.max(100, w - dollSize - 24);
      if (mode === 'gogo') {
        actors.forEach(a => {
          a.doll.setMood('run');
          a.targetX = 12 + Math.random() * availW;
          a.wait = 0;
        });
      } else if (mode === 'tension') {
        const sorted = actors.slice().sort((a, b) => a.x - b.x);
        const n = sorted.length;
        sorted.forEach((a, rank) => {
          a.doll.setMood('tension');
          a.targetX = 12 + (n > 1 ? (rank / (n - 1)) * availW : availW * 0.5);
        });
      } else if (mode === 'celebrate') {
        const sorted = actors.slice().sort((a, b) => a.x - b.x);
        const n = sorted.length;
        sorted.forEach((a, rank) => {
          a.doll.setMood('celebrate');
          a.targetX = 12 + (n > 1 ? (rank / (n - 1)) * availW : availW * 0.5);
          if (rank % 3 === 0) spawnHeart(a.x + dollSize * 0.4, 30);
        });
      } else {
        actors.forEach(a => {
          a.doll.setMood('idle');
          a.targetX = 12 + Math.random() * availW;
          a.wait = 0.2 + Math.random() * 1.2;
        });
      }
    }

    function setDisplayMode(newRenderMode, newFaceStyle) {
      renderMode = newRenderMode || renderMode;
      if (newFaceStyle) faceStyle = newFaceStyle;
      actors.forEach(a => a.doll.update({ mode: renderMode, faceStyle }));
    }

    function sayRandom(text, durationMs = 2800, gold = false) {
      if (!actors.length) return;
      const a = actors[Math.floor(Math.random() * actors.length)];
      a.doll.jump();
      a.doll.say(text, durationMs, gold);
    }

    function tick(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const w = Math.max(320, stage.clientWidth || 860);
      const minX = 6;
      const maxX = Math.max(minX + 40, w - dollSize - 6);

      actors.forEach((a) => {
        if (a.bumpCd > 0) a.bumpCd -= dt;
        const dx = a.targetX - a.x;

        if (mode === 'idle') {
          if (Math.abs(dx) < 8) {
            a.vx *= 0.82;
            if (a.doll.state.mood === 'run') a.doll.setMood('idle');
            a.wait -= dt;
            if (a.wait <= 0) {
              a.targetX = minX + Math.random() * (maxX - minX);
              a.wait = 0.8 + Math.random() * 2.2;
            }
          } else {
            const desired = Math.sign(dx) * a.speed;
            a.vx += (desired - a.vx) * Math.min(1, dt * 5);
            if (a.doll.state.mood !== 'run') a.doll.setMood('run');
          }
          a.x = Math.max(minX, Math.min(maxX, a.x + a.vx * dt));
        } else if (mode === 'gogo') {
          if (Math.abs(dx) < 16) {
            a.targetX = a.x > (minX + maxX) * 0.5
              ? minX + Math.random() * (maxX - minX) * 0.35
              : maxX - Math.random() * (maxX - minX) * 0.35;
          }
          const desired = Math.sign(dx) * a.speed * 2.4;
          a.vx += (desired - a.vx) * Math.min(1, dt * 7);
          a.x = Math.max(minX, Math.min(maxX, a.x + a.vx * dt));
        } else {
          a.x += dx * Math.min(1, dt * 6.5);
          a.vx = dx * 3;
        }

        const lean = Math.max(-6, Math.min(6, a.vx * 0.025));
        // 正確透視景深：越靠近前景 (y=0) 越前面 (zIndex 越高) 且略大；越往後排 (y=14) 越後面且略小！
        const depthScale = 1.0 - (a.y / 14) * 0.08;
        a.holder.style.zIndex = String(40 - Math.round(a.y));
        a.holder.style.transform = `translate3d(${a.x.toFixed(1)}px, ${(-a.y).toFixed(1)}px, 0) scale(${depthScale.toFixed(3)}) rotate(${lean.toFixed(1)}deg)`;
        // 獨立底層地面陰影：水平貼地、不傾斜、絕不壓到任何公仔身體！
        if (a.shadowEl) {
          a.shadowEl.style.transform = `translate3d(${a.x.toFixed(1)}px, ${(-a.y).toFixed(1)}px, 0) scale(${depthScale.toFixed(3)})`;
        }
      });

      if (mode === 'idle') {
        const minGap = dollSize * 0.52;
        for (let i = 0; i < actors.length; i++) {
          for (let j = i + 1; j < actors.length; j++) {
            const a = actors[i];
            const b = actors[j];
            if (Math.abs(a.y - b.y) > 8) continue;
            if (Math.abs(b.x - a.x) < minGap && a.bumpCd <= 0 && b.bumpCd <= 0) {
              a.bumpCd = 3.2;
              b.bumpCd = 3.2;
              a.doll.jump();
              b.doll.jump();
              a.targetX = Math.max(minX, a.x - 110);
              b.targetX = Math.min(maxX, b.x + 110);
              spawnHeart((a.x + b.x + dollSize) * 0.5, Math.max(20, stage.clientHeight - dollSize));
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);

    return {
      el: stage,
      setMode,
      setDisplayMode,
      sayRandom,
      setDolls(newList) { buildActors(newList); },
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        actors.forEach(a => a.doll.destroy());
        stage.remove();
      }
    };
  }

  /**
   * 3D 盲盒大公仔抱牌子報喜彈窗
   */
  function showHeroBanner(dollConfig = {}, opts = {}) {
    ensureStyles();
    const existing = document.getElementById('dk-hero-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'dk-hero-overlay';
    overlay.className = 'dk-hero-overlay';

    const skin = dollConfig.skinColor || '#ffd5bb';
    const rim = dollConfig.rimColor || '#fb7185';
    const doll = createDoll({
      ...dollConfig,
      size: 255,
      mood: 'celebrate',
      hideShadow: true,
      autoSpeak: false
    });

    const stage = document.createElement('div');
    stage.className = 'dk-hero-stage';

    if (opts.cheerText) {
      const topPill = document.createElement('div');
      topPill.style.cssText = 'margin-bottom:6px;z-index:10;padding:6px 22px;border-radius:9999px;border:3px solid #1e293b;background:linear-gradient(180deg,#fef9c3,#fde047);box-shadow:0 4px 0 #f43f5e;font-weight:900;font-size:18px;color:#1e293b;';
      topPill.textContent = opts.cheerText;
      stage.appendChild(topPill);
    }

    stage.appendChild(doll.el);

    const board = document.createElement('div');
    board.className = 'dk-hero-board';
    board.innerHTML = `
      <div class="dk-hero-hand" style="left:-22px;background:${skin};">
        <div style="position:absolute;right:4px;top:7px;width:10px;height:24px;border-radius:99px;border:2px solid #1e293b;background:${rim};"></div>
      </div>
      <div class="dk-hero-hand" style="right:-22px;background:${skin};">
        <div style="position:absolute;left:4px;top:7px;width:10px;height:24px;border-radius:99px;border:2px solid #1e293b;background:${rim};"></div>
      </div>
      <div class="dk-hero-board-inner">
        ${opts.badge ? `<div style="display:inline-block;margin-bottom:8px;padding:3px 14px;border-radius:9999px;border:2px solid #1e293b;background:#fef9c3;font-weight:900;font-size:15px;color:#854d0e;">${opts.badge}</div>` : ''}
        <div style="font-size:42px;font-weight:900;color:#1e293b;letter-spacing:0.08em;line-height:1.15;">${opts.title || '太棒啦！🎉'}</div>
        ${opts.subtitle ? `<div style="margin-top:6px;font-size:16px;font-weight:700;color:#64748b;">${opts.subtitle}</div>` : ''}
      </div>
    `;
    stage.appendChild(board);

    const hint = document.createElement('div');
    hint.style.cssText = 'margin-top:14px;padding:5px 16px;border-radius:9999px;border:2px solid #1e293b;background:#fff;font-size:12px;font-weight:900;color:#334155;box-shadow:0 3px 0 #1e293b;';
    hint.textContent = '✨ 點擊任意處關閉';
    stage.appendChild(hint);

    overlay.appendChild(stage);
    document.body.appendChild(overlay);

    let timer = null;
    function close() {
      clearTimeout(timer);
      doll.destroy();
      overlay.remove();
    }
    overlay.addEventListener('click', close);
    if (opts.duration !== 0) {
      timer = setTimeout(close, opts.duration || 4200);
    }
    return { close };
  }

  global.DollKit = {
    version: '2.0.0',
    get BODY_TYPES() { return getAssets().bodies; },
    get GESTURES() { return getAssets().gestures; },
    createDoll,
    render,
    mountPlayground,
    showHeroBanner
  };
})(window);
