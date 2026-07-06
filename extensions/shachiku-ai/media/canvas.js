/**
 * 社畜AI — Canvas 2D 描画エンジン (Phase 2)
 *
 * 2層構成:
 *   - 背景キャンバス (background-canvas): オフィス要素 + 時間帯フィルター
 *   - キャラクターキャンバス (character-canvas): 社員スプライト + ゾーン移動
 *
 * FR-601〜FR-606 対応
 */

(function () {
  'use strict';

  // ============================================================
  // 定数
  // ============================================================
  var CANVAS_W_DEFAULT = 240;
  var CANVAS_H_DEFAULT = 160;
  var FRAME_W = 48;
  var FRAME_H = 64;
  var DEFAULT_FRAME_DURATION = 150;

  // Spritesheet フレームマッピング: idle(0,1), commuting_in(2,3), working(4,5),
  // coffee_break(6,7), error(8,9), celebrating(10,11), overtime(12,13),
  // commuting_out(14,15), react_click(16,17)
  var STATE_FRAME_OFFSET = {
    idle: 0, commuting_in: 2, working: 4, coffee_break: 6,
    error: 8, celebrating: 10, overtime: 12, commuting_out: 14, react_click: 16,
  };
  var STATE_FRAME_COUNT = {
    idle: 2, commuting_in: 2, working: 2, coffee_break: 2,
    error: 2, celebrating: 2, overtime: 2, commuting_out: 2, react_click: 2,
  };
  var ONESHOT_CONFIG = {
    commuting_in:  { duration: 1500, returnTo: 'idle' },
    error:         { duration: 2000, returnTo: 'idle' },
    celebrating:   { duration: 1200, returnTo: 'idle' },
    commuting_out: { duration: 1500, returnTo: 'idle' },
    react_click:   { duration: 800,  returnTo: null },
  };

  // ============================================================
  // DOM 参照
  // ============================================================
  var charCanvas = document.getElementById('character-canvas');
  var charCtx = charCanvas ? charCanvas.getContext('2d') : null;
  var bgCanvas = document.getElementById('background-canvas');
  var bgCtx = bgCanvas ? bgCanvas.getContext('2d') : null;
  var stateTextEl = document.getElementById('state-text');
  var appEl = document.getElementById('app');

  // ============================================================
  // 状態管理 — キャラクター
  // ============================================================
  var currentAnim = 'idle';
  var frameIndex = 0;
  var lastFrameTime = 0;
  var prevAnim = 'idle';
  var frameDuration = DEFAULT_FRAME_DURATION;
  var animationSpeed = 1.0;
  var reducedMotion = false;
  var animationId = null;
  var autoReturnTimer = null;
  var spritesheetImage = null;
  var useSpritesheet = false;
  var canvasWidth = CANVAS_W_DEFAULT;
  var canvasHeight = CANVAS_H_DEFAULT;

  // ============================================================
  // 状態管理 — オフィス背景 (Phase 2)
  // ============================================================
  var bgElements = [];          // OfficeElement[]
  var bgColors = {};            // ColorPalette
  var bgPcScreenColors = {};    // PcScreenColors
  var bgFilter = { overlayColor: '#FFFFFF', overlayAlpha: 0.0, label: 'none' };
  var bgTimeBasedLighting = false;
  var bgDirty = true;
  var bgImageUris = {};
  var bgImages = {};
  var bgImagesLoaded = 0;
  var pcScreenState = 'off';     // 'off' | 'idle' | 'working' | 'error'
  var pcGlowPhase = 0;           // PC画面パルス用

  // ============================================================
  // 状態管理 — ゾーン移動 (Phase 2)
  // ============================================================
  var charPosX = Math.floor((CANVAS_W_DEFAULT - FRAME_W) / 2);  // デフォルト位置（デスク）
  var charPosY = Math.floor((CANVAS_H_DEFAULT - FRAME_H) / 2);
  var charTargetX = charPosX;
  var charTargetY = charPosY;
  var charMoveStartX = charPosX;
  var charMoveStartY = charPosY;
  var charMoveDuration = 0;
  var charMoveElapsed = 0;
  var charIsMoving = false;

  // ============================================================
  // アイドル時フレームレート低減 (T036)
  // ============================================================
  var IDLE_REDUCE_DELAY = 3000;  // idle 継続 3秒後から fps 低下
  var IDLE_FRAME_INTERVAL = 66;  // ~15fps (1000/15 ≈ 66ms)
  var idleStartTime = 0;         // idle 開始タイムスタンプ
  var isLowFpsMode = false;      // 低 fps モードフラグ
  var lowFpsTimerId = null;      // 低 fps モードのタイマーID

  // ============================================================
  // デバッグログ
  // ============================================================
  var debugLogging = false;
  var logBuffer = [];
  var MAX_LOG_ENTRIES = 50;
  function log(level, msg) {
    if (!debugLogging && level === 'info') return;
    var entry = { time: new Date().toISOString(), level: level, msg: msg };
    logBuffer.push(entry);
    if (logBuffer.length > MAX_LOG_ENTRIES) logBuffer = logBuffer.slice(-MAX_LOG_ENTRIES);
    var fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    fn('[社畜AI Canvas]', msg);
  }

  // ============================================================
  // Spritesheet 読み込み
  // ============================================================
  function loadSpritesheet() {
    var img = new Image();
    img.onload = function () {
      spritesheetImage = img;
      useSpritesheet = true;
      log('info', 'Spritesheet loaded: ' + img.naturalWidth + 'x' + img.naturalHeight + 'px');
      if (!animationId && !reducedMotion) startAnimationLoop();
      else drawCurrentFrame();
    };
    img.onerror = function () {
      log('warn', 'Spritesheet load failed');
      useSpritesheet = false;
      if (!animationId && !reducedMotion) startAnimationLoop();
    };
    img.src = window.__spritesheetUri || 'sprites/shachiku-employee-spritesheet.png';
  }

  // ============================================================
  // 背景画像読み込み (Phase 2)
  // ============================================================
  function loadBgImages() {
    if (!window.__bgUris) return;
    var uris = window.__bgUris;
    bgImageUris = uris;
    Object.keys(uris).forEach(function (key) {
      var img = new Image();
      img.onload = function () {
        bgImages[key] = img;
        bgImagesLoaded++;
        bgDirty = true;
        log('info', 'BG image loaded: ' + key);
      };
      img.onerror = function () {
        log('warn', 'BG image load failed: ' + key);
      };
      img.src = uris[key];
    });
  }

  // ============================================================
  // 背景描画 (Phase 2)
  // ============================================================
  function drawBackground() {
    if (!bgCtx || !bgCanvas) return;
    if (!bgDirty) return;

    bgCtx.clearRect(0, 0, canvasWidth, canvasHeight);

    // zIndex 順にソート
    var sorted = bgElements.slice().sort(function (a, b) { return a.zIndex - b.zIndex; });

    for (var i = 0; i < sorted.length; i++) {
      var el = sorted[i];
      drawElement(el);
    }

    // 時間帯フィルター
    if (bgTimeBasedLighting && bgFilter.overlayAlpha > 0) {
      bgCtx.fillStyle = bgFilter.overlayColor;
      bgCtx.globalAlpha = bgFilter.overlayAlpha;
      bgCtx.fillRect(0, 0, canvasWidth, canvasHeight);
      bgCtx.globalAlpha = 1.0;
    }

    bgDirty = false;
  }

  function getDrawHint(type) {
    // デフォルトの描画ヒント（window.__bgPayload から取得できなかった場合用）
    var hints = {
      floor:        { fillColor: '#C8B8A8' },
      wall:         { fillColor: '#E8E0D8' },
      window:       { fillColor: '#B8D8F0', strokeColor: '#8A7A6A', borderRadius: 2 },
      desk:         { fillColor: '#A09888', strokeColor: '#887868', borderRadius: 1 },
      pc:           { fillColor: '#606068', strokeColor: '#404048', borderRadius: 1 },
      documents:    { fillColor: '#F0F0E8', strokeColor: '#A0A098' },
      coffee_cup:   { fillColor: '#E8E8E8', strokeColor: '#888888', borderRadius: 2 },
      plant:        { fillColor: '#4A8A3A' },
      water_cooler: { fillColor: '#B0C8E8', strokeColor: '#8090B0', borderRadius: 2 },
      clock:        { fillColor: '#F8F8F0', strokeColor: '#888888', borderRadius: 8 },
      light:        { fillColor: '#FFFFCC' },
    };
    return hints[type] || { fillColor: '#CCCCCC' };
  }

  function drawElement(el) {
    if (!bgCtx) return;
    var hint = getDrawHint(el.type);
    var x = el.position.x;
    var y = el.position.y;
    var w = el.width;
    var h = el.height;

    // 塗りつぶし
    if (hint.fillColor) {
      bgCtx.fillStyle = hint.fillColor;
      if (hint.borderRadius && hint.borderRadius > 0) {
        roundRect(bgCtx, x, y, w, h, hint.borderRadius);
        bgCtx.fill();
      } else {
        bgCtx.fillRect(x, y, w, h);
      }
    }

    // 枠線
    if (hint.strokeColor) {
      bgCtx.strokeStyle = hint.strokeColor;
      bgCtx.lineWidth = 1;
      if (hint.borderRadius && hint.borderRadius > 0) {
        roundRect(bgCtx, x, y, w, h, hint.borderRadius);
        bgCtx.stroke();
      } else {
        bgCtx.strokeRect(x, y, w, h);
      }
    }

    // PC画面の描画（状態に応じて色変更）
    if (el.type === 'pc') {
      drawPcScreen(el);
    }

    // 背景画像（window, plant など）
    if (bgImages[el.id]) {
      bgCtx.drawImage(bgImages[el.id], x, y, w, h);
    }
  }

  function drawPcScreen(el) {
    if (!bgCtx) return;
    var screenX = el.position.x + 2;
    var screenY = el.position.y + 2;
    var screenW = el.width - 4;
    var screenH = el.height - 6;

    // 状態に応じた画面色
    var screenColor = '#404048';
    switch (pcScreenState) {
      case 'working': screenColor = '#66AAFF'; break;
      case 'error':   screenColor = '#EE4444'; break;
      case 'idle':    screenColor = '#88BBEE'; break;
      default:        screenColor = '#404048';
    }

    // working 状態: パルス光
    if (pcScreenState === 'working') {
      var pulse = 0.7 + 0.3 * Math.sin(pcGlowPhase);
      screenColor = lerpColor('#404048', screenColor, pulse);
    }

    bgCtx.fillStyle = screenColor;
    bgCtx.fillRect(screenX, screenY, screenW, screenH);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function lerpColor(c1, c2, t) {
    var r1 = parseInt(c1.slice(1,3), 16), g1 = parseInt(c1.slice(3,5), 16), b1 = parseInt(c1.slice(5,7), 16);
    var r2 = parseInt(c2.slice(1,3), 16), g2 = parseInt(c2.slice(3,5), 16), b2 = parseInt(c2.slice(5,7), 16);
    var r = Math.round(r1 + (r2 - r1) * t);
    var g = Math.round(g1 + (g2 - g1) * t);
    var b = Math.round(b1 + (b2 - b1) * t);
    return '#' + [r,g,b].map(function (c) { return c.toString(16).padStart(2,'0'); }).join('');
  }

  // ============================================================
  // ゾーン移動 (Phase 2)
  // ============================================================
  function updateMovement(deltaMs) {
    if (!charIsMoving) return;

    charMoveElapsed += deltaMs;
    var t = charMoveDuration > 0 ? Math.min(1, charMoveElapsed / charMoveDuration) : 1;

    // イージング: easeInOutQuad
    var ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

    charPosX = charMoveStartX + (charTargetX - charMoveStartX) * ease;
    charPosY = charMoveStartY + (charTargetY - charMoveStartY) * ease;

    if (t >= 1) {
      charPosX = charTargetX;
      charPosY = charTargetY;
      charIsMoving = false;
      log('info', 'Movement complete');
    }
  }

  function startMoveTo(targetX, targetY, duration) {
    charMoveStartX = charPosX;
    charMoveStartY = charPosY;
    charTargetX = targetX;
    charTargetY = targetY;
    charMoveDuration = duration > 0 ? duration : 500;
    charMoveElapsed = 0;
    charIsMoving = true;
    log('info', 'Moving to (' + targetX.toFixed(0) + ',' + targetY.toFixed(0) + ') over ' + charMoveDuration + 'ms');
  }

  // ============================================================
  // キャラクター描画
  // ============================================================
  function drawCurrentFrame() {
    if (!charCtx || !charCanvas) return;

    charCtx.clearRect(0, 0, canvasWidth, canvasHeight);

    if (useSpritesheet && spritesheetImage) {
      drawSpritesheetFrame();
    }
  }

  function drawSpritesheetFrame() {
    if (!charCtx) return;
    var stateOffset = STATE_FRAME_OFFSET[currentAnim] || 0;
    var srcX = (stateOffset + frameIndex) * FRAME_W;
    var srcY = 0;

    var destX = Math.round(charPosX);
    var destY = Math.round(charPosY);

    charCtx.imageSmoothingEnabled = false;
    charCtx.drawImage(spritesheetImage, srcX, srcY, FRAME_W, FRAME_H, destX, destY, FRAME_W, FRAME_H);
  }

  // ============================================================
  // アニメーションループ
  // ============================================================
  var lastTimestamp = 0;

  function animationLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    var delta = timestamp - lastTimestamp;
    lastTimestamp = timestamp;

    // T036: アイドル状態が一定時間続いたら低 fps に移行
    if (currentAnim === 'idle' && !charIsMoving && idleStartTime > 0) {
      var idleDuration = timestamp - idleStartTime;
      if (idleDuration > IDLE_REDUCE_DELAY && !isLowFpsMode) {
        enterLowFpsMode();
        return;
      }
    } else if (isLowFpsMode) {
      // 何らかの理由で低 fps モード中にアクティブになった場合
      exitLowFpsMode();
    }

    // PC画面パルス更新
    pcGlowPhase += delta * 0.005;

    // ゾーン移動更新
    updateMovement(delta);

    // 背景描画（ダーティフラグ時のみ）
    drawBackground();

    if (reducedMotion) {
      frameIndex = 0;
      drawCurrentFrame();
      animationId = null;
      return;
    }

    if (!lastFrameTime) lastFrameTime = timestamp;
    var elapsed = timestamp - lastFrameTime;
    var effectiveDuration = frameDuration / animationSpeed;

    if (elapsed >= effectiveDuration) {
      var maxFrames = STATE_FRAME_COUNT[currentAnim] || 2;
      frameIndex = (frameIndex + 1) % maxFrames;
      lastFrameTime = timestamp;
    }

    drawCurrentFrame();
    animationId = requestAnimationFrame(animationLoop);
  }

  function startAnimationLoop() {
    if (animationId) return;
    lastTimestamp = 0;
    lastFrameTime = 0;
    animationId = requestAnimationFrame(animationLoop);
  }

  function stopAnimationLoop() {
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
    exitLowFpsMode();
  }

  // ============================================================
  // アイドル時 fps 低減 (T036)
  // ============================================================
  function enterLowFpsMode() {
    if (isLowFpsMode) return;
    isLowFpsMode = true;
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
    log('info', 'Entering low-FPS mode (~15fps)');
    lowFpsTick();
  }

  function lowFpsTick() {
    if (!isLowFpsMode) return;

    // 背景のみ再描画（ダーティフラグ時）
    drawBackground();
    // idle 状態でフレームを進めない（frameIndex を 0 に固定）
    frameIndex = 0;
    drawCurrentFrame();

    // アイドル継続チェック — 非 idle になったら通常モードに戻る
    if (currentAnim !== 'idle' || charIsMoving) {
      exitLowFpsMode();
      return;
    }

    lowFpsTimerId = setTimeout(lowFpsTick, IDLE_FRAME_INTERVAL);
  }

  function exitLowFpsMode() {
    if (lowFpsTimerId) {
      clearTimeout(lowFpsTimerId);
      lowFpsTimerId = null;
    }
    if (isLowFpsMode) {
      isLowFpsMode = false;
      log('info', 'Exiting low-FPS mode');
      // 通常の rAF ループを再開
      lastTimestamp = 0;
      lastFrameTime = 0;
      animationId = requestAnimationFrame(animationLoop);
    }
  }

  // ============================================================
  // アニメーション状態変更
  // ============================================================
  function setAnimation(state, immediate) {
    if (!state) return;
    if (!STATE_FRAME_OFFSET.hasOwnProperty(state)) {
      log('warn', 'Unknown animation state: ' + state);
      return;
    }

    if (autoReturnTimer) {
      clearTimeout(autoReturnTimer);
      autoReturnTimer = null;
    }

    var prevState = currentAnim;
    currentAnim = state;
    frameIndex = 0;
    lastFrameTime = 0;

    log('info', 'Animation: ' + prevState + ' → ' + state);

    // T036: 状態変更時に低 fps モードを解除し、アイドルタイマーをリセット
    exitLowFpsMode();
    if (state === 'idle') {
      idleStartTime = performance.now();
    } else {
      idleStartTime = 0;
    }

    // ゾーン移動（Phase 2）
    handleZoneMove(state, prevState);

    // 単発アニメーションの自動復帰
    var oneshot = ONESHOT_CONFIG[state];
    if (oneshot) {
      var returnTarget = state === 'react_click' ? prevAnim : oneshot.returnTo;
      if (returnTarget) {
        var duration = oneshot.duration / animationSpeed;
        autoReturnTimer = setTimeout(function () {
          log('info', 'Auto-return: ' + state + ' → ' + returnTarget);
          currentAnim = returnTarget;
          frameIndex = 0;
          lastFrameTime = 0;
          handleZoneMove(returnTarget, state);
          autoReturnTimer = null;
        }, duration);
      }
    }

    if (state === 'react_click') {
      prevAnim = prevState;
    }

    // PC画面状態をアニメーションに同期
    updatePcScreenState(state);

    if (!animationId && !reducedMotion) {
      startAnimationLoop();
    } else {
      drawCurrentFrame();
    }
  }

  window.setAnimation = setAnimation;

  // ============================================================
  // ゾーン移動ハンドラ (Phase 2)
  // ============================================================
  function handleZoneMove(newState, oldState) {
    // T036: 移動開始時に低 fps モードを解除
    exitLowFpsMode();
    idleStartTime = 0;

    // state → ゾーン座標のマッピング
    var stateZones = {
      idle:          { x: 100, y: 48 },  // デスク
      working:       { x: 100, y: 48 },
      error:         { x: 100, y: 48 },
      celebrating:   { x: 100, y: 48 },
      overtime:      { x: 100, y: 48 },
      coffee_break:  { x: 180, y: 58 },  // 給湯室
      commuting_in:  { x: 5,   y: 58 },  // 入口
      commuting_out: { x: 220, y: 58 },  // 出口
      react_click:   null,               // 現在位置維持
    };

    var target = stateZones[newState];
    if (!target) return;

    // 移動時間の計算
    var dist = Math.sqrt(Math.pow(target.x - charPosX, 2) + Math.pow(target.y - charPosY, 2));
    var duration = Math.max(300, dist * 8); // 〜1200ms

    // commuting_in/out はゆっくり
    if (newState === 'commuting_in' || newState === 'commuting_out') {
      duration = Math.max(duration, 1200);
    }

    startMoveTo(target.x, target.y, duration);
  }

  // ============================================================
  // PC画面状態更新 (Phase 2)
  // ============================================================
  function updatePcScreenState(animState) {
    switch (animState) {
      case 'working':
      case 'commuting_in':
        pcScreenState = 'working';
        break;
      case 'error':
        pcScreenState = 'error';
        break;
      case 'idle':
        pcScreenState = 'idle';
        break;
      default:
        pcScreenState = 'off';
    }
    bgDirty = true;
  }

  // ============================================================
  // 背景設定更新 (Phase 2)
  // ============================================================
  function setOfficeBackground(payload) {
    if (!payload) return;
    if (payload.elements) bgElements = payload.elements;
    if (payload.colors) bgColors = payload.colors;
    if (payload.pcScreenColors) bgPcScreenColors = payload.pcScreenColors;
    if (payload.filter) bgFilter = payload.filter;
    if (payload.timeBasedLighting !== undefined) bgTimeBasedLighting = payload.timeBasedLighting;
    if (payload.bgImageUris) {
      bgImageUris = payload.bgImageUris;
      loadBgImages();
    }
    bgDirty = true;
    log('info', 'Office background updated');
    drawBackground();
  }

  function setTimeBasedLighting(enabled) {
    bgTimeBasedLighting = enabled;
    bgDirty = true;
    log('info', 'Time-based lighting: ' + (enabled ? 'ON' : 'OFF'));
  }

  function setPcScreenState(state) {
    pcScreenState = state;
    bgDirty = true;
  }

  // ============================================================
  // メッセージハンドラ
  // ============================================================
  /** @param {MessageEvent['data'] | { command: string, data?: any }} message */
  function handleMessage(message) {
    var command = message.command;
    var data = message.data;

    switch (command) {
      case 'setAnimationState':
        if (data && data.state) setAnimation(data.state, data.immediate !== false);
        break;

      case 'setCharacterName':
        if (data && data.name) log('info', 'Character name: ' + data.name);
        break;

      case 'setStateText':
        if (data && data.text !== undefined && stateTextEl) stateTextEl.textContent = data.text;
        break;

      case 'setVisibility':
        if (data && data.visible !== undefined) {
          if (appEl) appEl.style.display = data.visible ? 'flex' : 'none';
          if (data.visible) { if (!animationId && !reducedMotion) startAnimationLoop(); }
          else { stopAnimationLoop(); if (autoReturnTimer) { clearTimeout(autoReturnTimer); autoReturnTimer = null; } }
        }
        break;

      case 'setAnimationSpeed':
        if (data && typeof data.speed === 'number') {
          animationSpeed = Math.max(0.5, Math.min(2.0, data.speed));
          log('info', 'Animation speed: ' + animationSpeed);
          if (autoReturnTimer) {
            clearTimeout(autoReturnTimer);
            autoReturnTimer = null;
            var oneshot = ONESHOT_CONFIG[currentAnim];
            if (oneshot && oneshot.duration) {
              var returnTarget = currentAnim === 'react_click' ? prevAnim : oneshot.returnTo;
              if (returnTarget) {
                autoReturnTimer = setTimeout(function () {
                  currentAnim = returnTarget;
                  frameIndex = 0;
                  lastFrameTime = 0;
                  handleZoneMove(returnTarget, currentAnim);
                  autoReturnTimer = null;
                }, oneshot.duration / animationSpeed);
              }
            }
          }
        }
        break;

      case 'setPanelSize':
        if (data && data.size && data.dimensions) {
          var newW = data.dimensions.width;
          var newH = data.dimensions.height;
          canvasWidth = newW;
          canvasHeight = newH;
          if (charCanvas) { charCanvas.width = newW; charCanvas.height = newH; }
          if (bgCanvas) { bgCanvas.width = newW; bgCanvas.height = newH; }
          if (appEl) {
            appEl.className = appEl.className.replace(/\bsize-\w+\b/g, '');
            appEl.classList.add('size-' + data.size);
          }
          bgDirty = true;
          log('info', 'Panel size: ' + data.size + ' (' + newW + 'x' + newH + ')');
          drawBackground();
          drawCurrentFrame();
        }
        break;

      case 'setDebugLogging':
        if (data && typeof data.enabled === 'boolean') debugLogging = data.enabled;
        break;

      case 'setReducedMotion':
        if (data && typeof data.enabled === 'boolean') {
          reducedMotion = data.enabled;
          log('info', 'Reduced motion: ' + (reducedMotion ? 'ON' : 'OFF'));
          if (reducedMotion) { stopAnimationLoop(); frameIndex = 0; drawCurrentFrame(); }
          else { startAnimationLoop(); }
        }
        break;

      // === Phase 2 メッセージ ===
      case 'setOfficeBackground':
        if (data) setOfficeBackground(data);
        break;

      case 'setTimeBasedLighting':
        if (data && typeof data.enabled === 'boolean') setTimeBasedLighting(data.enabled);
        break;

      case 'setPcScreenState':
        if (data && data.state) setPcScreenState(data.state);
        break;

      case 'setOfficeTheme':
        // テーマ切り替え（将来拡張用）
        if (data && data.theme) log('info', 'Office theme: ' + data.theme);
        break;

      case 'dispose':
        stopAnimationLoop();
        if (autoReturnTimer) { clearTimeout(autoReturnTimer); autoReturnTimer = null; }
        break;

      default:
        log('warn', 'Unknown command: ' + command);
    }
  }

  // ============================================================
  // 初期化
  // ============================================================
  function init() {
    if (!charCanvas || !charCtx) {
      console.error('[社畜AI Canvas] Character canvas not found');
      return;
    }

    charCanvas.width = canvasWidth;
    charCanvas.height = canvasHeight;

    if (bgCanvas) {
      bgCanvas.width = canvasWidth;
      bgCanvas.height = canvasHeight;
    }

    loadSpritesheet();
    loadBgImages();

    window.addEventListener('message', function (event) { handleMessage(event.data); });
    window.handleMessage = handleMessage;

    log('info', 'Canvas engine initialized (Phase 2)');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
