/**
 * 社畜AI — Canvas 2D キャラクター描画 & アニメーションエンジン
 *
 * Phase 1: Spritesheet 描画モード（プライマリ）+ プログラム描画フォールバック
 * Phase 2: プログラム描画コード削除予定
 */

(function () {
  'use strict';

  // ============================================================
  // 定数
  // ============================================================
  const CANVAS_W_DEFAULT = 240;
  const CANVAS_H_DEFAULT = 160;
  const FRAME_W = 48;   // Spritesheet 1フレームの幅
  const FRAME_H = 64;   // Spritesheet 1フレームの高さ
  const DEFAULT_FRAME_DURATION = 150; // 1フレームあたりのミリ秒

  // ============================================================
  // 状態→フレームインデックス マッピング
  // Spritesheet は 横1列 18フレーム:
  // idle(0,1), commuting_in(2,3), working(4,5), coffee_break(6,7),
  // error(8,9), celebrating(10,11), overtime(12,13), commuting_out(14,15), react_click(16,17)
  // ============================================================
  const STATE_FRAME_OFFSET = {
    idle: 0,
    commuting_in: 2,
    working: 4,
    coffee_break: 6,
    error: 8,
    celebrating: 10,
    overtime: 12,
    commuting_out: 14,
    react_click: 16,
  };

  // 各状態のフレーム数（全状態 2フレーム）
  const STATE_FRAME_COUNT = {
    idle: 2,
    commuting_in: 2,
    working: 2,
    coffee_break: 2,
    error: 2,
    celebrating: 2,
    overtime: 2,
    commuting_out: 2,
    react_click: 2,
  };

  // 単発アニメーションの持続時間 (ms) と復帰先
  const ONESHOT_CONFIG = {
    commuting_in:  { duration: 1500, returnTo: 'idle' },
    error:         { duration: 2000, returnTo: 'idle' },
    celebrating:   { duration: 1200, returnTo: 'idle' },
    commuting_out: { duration: 1500, returnTo: 'idle' },
    react_click:   { duration: 800,  returnTo: null }, // null = 直前状態に復帰
  };

  // アニメーション定義
  const ANIMATION_CONFIG = {
    idle:           { loop: true },
    commuting_in:   { loop: false },
    working:        { loop: true },
    coffee_break:   { loop: true },
    error:          { loop: false },
    celebrating:    { loop: false },
    overtime:       { loop: true },
    commuting_out:  { loop: false },
    react_click:    { loop: false },
  };

  // ============================================================
  // DOM 参照
  // ============================================================
  const canvas = document.getElementById('character-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const stateTextEl = document.getElementById('state-text');
  const appEl = document.getElementById('app');

  // ============================================================
  // 状態管理
  // ============================================================
  var currentAnim = 'idle';
  var frameIndex = 0;
  var lastFrameTime = 0;
  var prevAnim = 'idle';       // react_click からの復帰用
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
  // デバッグログ
  // ============================================================
  var debugLogging = false;
  var logBuffer = [];
  var MAX_LOG_ENTRIES = 50;

  function log(level, msg) {
    if (!debugLogging && level === 'info') return;
    var entry = { time: new Date().toISOString(), level: level, msg: msg };
    logBuffer.push(entry);
    if (logBuffer.length > MAX_LOG_ENTRIES) {
      logBuffer = logBuffer.slice(-MAX_LOG_ENTRIES);
    }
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
      // 初回描画
      if (!animationId && !reducedMotion) {
        startAnimationLoop();
      } else {
        drawCurrentFrame();
      }
    };
    img.onerror = function () {
      log('warn', 'Spritesheet load failed, using programmatic drawing');
      useSpritesheet = false;
      if (!animationId && !reducedMotion) {
        startAnimationLoop();
      }
    };
    // Try to load spritesheet from media/sprites/
    img.src = 'sprites/shachiku-employee-spritesheet.png';
  }

  // ============================================================
  // 描画
  // ============================================================
  function drawCurrentFrame() {
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    if (useSpritesheet && spritesheetImage) {
      drawSpritesheetFrame();
    } else {
      drawProgrammaticFrame();
    }
  }

  function drawSpritesheetFrame() {
    var stateOffset = STATE_FRAME_OFFSET[currentAnim] || 0;
    var srcX = (stateOffset + frameIndex) * FRAME_W;
    var srcY = 0;

    // キャンバス中央に配置
    var destX = Math.floor((canvasWidth - FRAME_W) / 2);
    var destY = Math.floor((canvasHeight - FRAME_H) / 2);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spritesheetImage, srcX, srcY, FRAME_W, FRAME_H, destX, destY, FRAME_W, FRAME_H);
  }

  function drawProgrammaticFrame() {
    // Phase 0 のプログラム描画をフォールバックとして使用
    // Phase 2 で削除予定
    if (typeof drawProgrammaticCharacter === 'function') {
      drawProgrammaticCharacter();
    }
  }

  // ============================================================
  // アニメーションループ
  // ============================================================
  function animationLoop(timestamp) {
    if (reducedMotion) {
      // reduced motion 有効時はアニメーション停止、最初のフレームのみ表示
      frameIndex = 0;
      drawCurrentFrame();
      animationId = null;
      return;
    }

    if (!lastFrameTime) {
      lastFrameTime = timestamp;
    }

    var elapsed = timestamp - lastFrameTime;
    var effectiveDuration = frameDuration / animationSpeed;

    if (elapsed >= effectiveDuration) {
      // フレーム切り替え
      var maxFrames = STATE_FRAME_COUNT[currentAnim] || 2;
      frameIndex = (frameIndex + 1) % maxFrames;
      lastFrameTime = timestamp;
    }

    drawCurrentFrame();
    animationId = requestAnimationFrame(animationLoop);
  }

  function startAnimationLoop() {
    if (animationId) return;
    lastFrameTime = 0;
    animationId = requestAnimationFrame(animationLoop);
  }

  function stopAnimationLoop() {
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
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

    // 自動復帰タイマーのクリア
    if (autoReturnTimer) {
      clearTimeout(autoReturnTimer);
      autoReturnTimer = null;
    }

    var prevState = currentAnim;
    currentAnim = state;
    frameIndex = 0;
    lastFrameTime = 0;

    log('info', 'Animation: ' + prevState + ' → ' + state);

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
          autoReturnTimer = null;
        }, duration);
      }
    }

    // react_click の場合、復帰用に直前状態を保存
    if (state === 'react_click') {
      prevAnim = prevState;
    }

    // アニメーションループの再開
    if (!animationId && !reducedMotion) {
      startAnimationLoop();
    } else {
      drawCurrentFrame();
    }
  }

  // グローバルに公開（index.html から呼び出し）
  window.setAnimation = setAnimation;

  // ============================================================
  // メッセージハンドラ
  // ============================================================
  function handleMessage(message) {
    var command = message.command;
    var data = message.data;

    switch (command) {
      case 'setAnimationState':
        if (data && data.state) {
          setAnimation(data.state, data.immediate !== false);
        }
        break;

      case 'setCharacterName':
        if (data && data.name) {
          log('info', 'Character name: ' + data.name);
          // キャラクター名は現在表示に使っていない（将来の拡張用）
        }
        break;

      case 'setStateText':
        if (data && data.text !== undefined) {
          if (stateTextEl) {
            stateTextEl.textContent = data.text;
          }
        }
        break;

      case 'setVisibility':
        if (data && data.visible !== undefined) {
          if (appEl) {
            appEl.style.display = data.visible ? 'flex' : 'none';
          }
          if (data.visible) {
            // 再表示時にアニメーション再開
            if (!animationId && !reducedMotion) {
              startAnimationLoop();
            }
          } else {
            // 非表示時にアニメーション停止
            stopAnimationLoop();
            if (autoReturnTimer) {
              clearTimeout(autoReturnTimer);
              autoReturnTimer = null;
            }
          }
        }
        break;

      case 'setAnimationSpeed':
        if (data && typeof data.speed === 'number') {
          animationSpeed = Math.max(0.5, Math.min(2.0, data.speed));
          log('info', 'Animation speed: ' + animationSpeed);
          // 再生中の単発アニメーションタイマーを更新
          if (autoReturnTimer) {
            clearTimeout(autoReturnTimer);
            autoReturnTimer = null;
            var oneshot = ONESHOT_CONFIG[currentAnim];
            if (oneshot && oneshot.duration) {
              var returnTarget = currentAnim === 'react_click' ? prevAnim : oneshot.returnTo;
              if (returnTarget) {
                var newDuration = oneshot.duration / animationSpeed;
                autoReturnTimer = setTimeout(function () {
                  currentAnim = returnTarget;
                  frameIndex = 0;
                  lastFrameTime = 0;
                  autoReturnTimer = null;
                }, newDuration);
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
          if (canvas) {
            canvas.width = newW;
            canvas.height = newH;
          }
          // CSS クラスの切り替え
          if (appEl) {
            appEl.className = appEl.className.replace(/\bsize-\w+\b/g, '');
            appEl.classList.add('size-' + data.size);
          }
          log('info', 'Panel size: ' + data.size + ' (' + newW + 'x' + newH + ')');
          drawCurrentFrame();
        }
        break;

      case 'setDebugLogging':
        if (data && typeof data.enabled === 'boolean') {
          debugLogging = data.enabled;
          log('info', 'Debug logging: ' + (debugLogging ? 'ON' : 'OFF'));
        }
        break;

      case 'setReducedMotion':
        if (data && typeof data.enabled === 'boolean') {
          reducedMotion = data.enabled;
          log('info', 'Reduced motion: ' + (reducedMotion ? 'ON' : 'OFF'));
          if (reducedMotion) {
            stopAnimationLoop();
            frameIndex = 0;
            drawCurrentFrame();
          } else {
            startAnimationLoop();
          }
        }
        break;

      case 'dispose':
        stopAnimationLoop();
        if (autoReturnTimer) {
          clearTimeout(autoReturnTimer);
          autoReturnTimer = null;
        }
        break;

      default:
        log('warn', 'Unknown command: ' + command);
    }
  }

  // ============================================================
  // 初期化
  // ============================================================
  function init() {
    if (!canvas || !ctx) {
      console.error('[社畜AI Canvas] Canvas not found');
      return;
    }

    // キャンバスサイズの初期設定
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Spritesheet の読み込み
    loadSpritesheet();

    // メッセージリスナー（index.html のリスナーと連携）
    window.addEventListener('message', function (event) {
      handleMessage(event.data);
    });

    log('info', 'Canvas engine initialized');
  }

  // DOM の準備ができたら初期化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
