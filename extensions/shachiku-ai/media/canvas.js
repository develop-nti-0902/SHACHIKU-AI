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

  // ============================================================
  // アニメーションデータ
  // ============================================================
  const CHARACTER_FRAMES = {
    // ---- idle: 待機（微動） ----
    idle: [
      { // 通常立ち
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000022222222220000000',
          '000000277777777720000000',
          '000000211111111220000000',
          '000000211111111220000000',
          '000000211111111220000000',
          '000000211111111220000000',
          '000000002222222000000000',
          '000000003333333300000000',
          '000000033333333330000000',
          '000000033333333330000000',
          '000000330606060033000000',
          '000000300000000033000000',
          '000000033333333330000000',
          '000000003333333300000000',
          '000000000444444000000000',
          '000000000444444000000000',
          '000000000400004000000000',
          '000000000500005000000000',
          '000000000500005000000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
      { // 微動（少し左に傾く）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000000003333333330000000',
          '000000330606060033000000',
          '000000300000000033000000',
          '000000003333333330000000',
          '000000000333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000040000400000000',
          '000000000050000500000000',
          '000000000050000500000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
    ],

    // ---- commuting_in: 左から中央に歩いて移動 ----
    commuting_in: [
      { // 歩き1（右足前）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000000003333333330000000',
          '000000330606060033000000',
          '000000300000000033000000',
          '000000003333333330000000',
          '000000000333333300000000',
          '000000000004444440000000',
          '000000000004444400000000',
          '000000000040000400000000',
          '000000000050000050000000',
          '000000000500000050000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
      { // 歩き2（左足前）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000000003333333330000000',
          '000000330606060033000000',
          '000000300000000033000000',
          '000000003333333330000000',
          '000000000333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000500000050000000',
          '000000000050000050000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
    ],

    // ---- working: タイピングモーション ----
    working: [
      { // タイピング1（腕上げ）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000000003333333330000000',
          '000003330606060033300000',
          '000003300000000033300000',
          '000000033333333330000000',
          '000000003333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000500000500000000',
          '000000000500000500000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
      { // タイピング2（腕下げ）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000000003333333330000000',
          '000000330606060033000000',
          '000000300000000033000000',
          '000000003333333330000000',
          '000000000333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000500000500000000',
          '000000000500000500000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
    ],

    // ---- coffee_break: コーヒーを飲む ----
    coffee_break: [
      { // カップに手を伸ばす
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000003003333333330000000',
          '000003003333333330000000',
          '000003306066060033000000',
          '000003300600060033000000',
          '000000033333333330000000',
          '000000003333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000500000500000000',
          '000000000500000500000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
      { // 飲む動作
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000003303333333330000000',
          '000003306066060033000000',
          '000003300660060033000000',
          '000000033333333330000000',
          '000000003333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000500000500000000',
          '000000000500000500000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
    ],

    // ---- error: 机に突っ伏す ----
    error: [
      { // 頭を抱える
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000000222222200000000',
          '000000002777777720000000',
          '000000002111111120000000',
          '000000002111111120000000',
          '000000002111111120000000',
          '000000002111111120000000',
          '000000000022222200000000',
          '000000008833333388000000',
          '000000088333333388000000',
          '000000083333333338000000',
          '000000830606060033800000',
          '000000800000000033800000',
          '000000083333333338000000',
          '000000008333333380000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000500000500000000',
          '000000000500000500000000',
          '000000000000000000000000',
        ],
        offsetY: 2,
      },
      { // 机に突っ伏す（うつむき）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000000222222200000000',
          '000000002777777720000000',
          '000000002111111120000000',
          '000000002111111120000000',
          '000000002111111120000000',
          '000000002111111120000000',
          '000000000022222200000000',
          '000000008833333388000000',
          '000000088333333388000000',
          '000000083333333338000000',
          '000000830606060033800000',
          '000000800000000033800000',
          '000000083333333338000000',
          '000000008333333380000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000050000500000000',
          '000000000005000500000000',
          '000000000000000000000000',
        ],
        offsetY: 3,
      },
    ],

    // ---- celebrating: ガッツポーズ ----
    celebrating: [
      { // 腕上げ1
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '003000003333333330000030',
          '003000003333333330000030',
          '003003306066060033000030',
          '000003000000000033000300',
          '000000333333333303300000',
          '000000033333333000000000',
          '990000000444444000009900',
          '099000000444444000009900',
          '000000004000004000000000',
          '000000005000005000000000',
          '000000005000005000000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
      { // ガッツポーズ（両手上）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '003000003333333330000030',
          '003000003333333330000030',
          '003003306066060033000030',
          '000003000000000033000300',
          '000000033333333303300000',
          '000000003333333330000000',
          '099000000444444000009900',
          '099000000444444000009900',
          '000000004000004000000000',
          '000000005000005000000000',
          '000000005000005000000000',
          '000000000000000000000000',
        ],
        offsetY: -2,
      },
    ],

    // ---- overtime: 疲れた表情＋ため息 ----
    overtime: [
      { // 疲れ1（肩落とし）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000000003333333330000000',
          '000003330606060033000000',
          '000003300000000033000000',
          '000000033333333330000000',
          '000000003333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400400400000000',
          '000000000500000500000000',
          '000000000050005000000000',
          '000000000000000000000000',
        ],
        offsetY: 1,
      },
      { // ため息
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000000003333333330000000',
          '000000330606060033000000',
          '000000300000000033000000',
          '000000003333333330000000',
          '000000000333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000500000500000000',
          '000000000050005000000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
    ],

    // ---- commuting_out: 右に歩いて去る ----
    commuting_out: [
      { // 歩き1（右足前・荷物持ち）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000660003333333330066000',
          '000660330606060033066000',
          '000000300000000033000000',
          '000000033333333330000000',
          '000000003333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000500000050000000',
          '000000000050000500000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
      { // 歩き2（左足前・荷物持ち）
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000660003333333330066000',
          '000660330606060033066000',
          '000000300000000033000000',
          '000000033333333330000000',
          '000000003333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000050000500000000',
          '000000000500000050000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
    ],

    // ---- react_click: 振り返りリアクション ----
    react_click: [
      { // 振り返り
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000003003333333330000000',
          '000003306066060033000000',
          '000003300000000033000000',
          '000000033333333330000000',
          '000000003333333300000000',
          '000000000044444400000000',
          '000000000044444400000000',
          '000000000400000400000000',
          '000000000500000500000000',
          '000000000500000500000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
      { // 手を振る
        dots: [
          '000000000000000000000000',
          '000000000000000000000000',
          '000000002222222220000000',
          '000000027777777772000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000021111111112000000',
          '000000000222222200000000',
          '000000000333333300000000',
          '000000003333333330000000',
          '000000003333333330000000',
          '033303306066060033033300',
          '003003000000000033003000',
          '000003333333333330000000',
          '000000333333333300000000',
          '000000000444444000000000',
          '000000000444444000000000',
          '000000004000004000000000',
          '000000005000005000000000',
          '000000005000005000000000',
          '000000000000000000000000',
        ],
        offsetY: 0,
      },
    ],
  };

  // ============================================================
  // アニメーションエンジン
  // ============================================================
  const ANIMATION_DEFAULTS = {
    idle:            { loop: true,  frameCount: 2, nextState: null,          duration: 0 },
    commuting_in:    { loop: false, frameCount: 2, nextState: 'idle',        duration: 1500 },
    working:         { loop: true,  frameCount: 2, nextState: null,          duration: 0 },
    coffee_break:    { loop: true,  frameCount: 2, nextState: null,          duration: 0 },
    error:           { loop: false, frameCount: 2, nextState: 'idle',        duration: 2000 },
    celebrating:     { loop: false, frameCount: 2, nextState: 'idle',        duration: 1200 },
    overtime:        { loop: true,  frameCount: 2, nextState: null,          duration: 0 },
    commuting_out:   { loop: false, frameCount: 2, nextState: 'idle',        duration: 1500 },
    react_click:     { loop: false, frameCount: 2, nextState: null,          duration: 800 },
  };

  // ============================================================
  // 状態管理
  // ============================================================
  const state = {
    currentAnim: 'idle',
    frameIndex: 0,
    lastFrameTime: 0,
    prevAnim: 'idle',         // react_click からの復帰用
    position: { x: BASE_X, y: BASE_Y },
    targetPosition: { x: BASE_X, y: BASE_Y },
    isMoving: false,
    facingRight: true,
    isAnimating: false,
    animationTimer: 0,
    animStartTime: 0,
  };

  // ============================================================
  // Canvas セットアップ
  // ============================================================
  const canvas = document.getElementById('character-canvas');
  if (!canvas) {
    console.error('[社畜AI] Canvas element not found');
    return;
  }

  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  // ============================================================
  // 描画関数
  // ============================================================
  function drawBackground() {
    // 机
    ctx.fillStyle = '#8B6F47';
    ctx.fillRect(70, 55, 100, 6);
    ctx.fillStyle = '#7A5E3A';
    ctx.fillRect(70, 61, 100, 2);

    // モニター
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(100, 18, 40, 30);
    ctx.fillStyle = '#1a3a6a';
    ctx.fillRect(103, 21, 34, 24);
    // モニターの光
    ctx.fillStyle = 'rgba(100, 180, 255, 0.1)';
    ctx.fillRect(103, 21, 34, 24);
    // モニター台
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(115, 48, 10, 7);

    // 窓
    ctx.fillStyle = '#a8d8ea';
    ctx.fillRect(12, 10, 50, 45);
    ctx.fillStyle = '#8ab8d0';
    ctx.fillRect(14, 12, 46, 41);
    // 窓枠
    ctx.fillStyle = '#6a6a6a';
    ctx.fillRect(12, 10, 50, 2);
    ctx.fillRect(12, 10, 2, 45);
    ctx.fillRect(60, 10, 2, 45);
    ctx.fillRect(12, 30, 50, 2);
    ctx.fillRect(35, 10, 2, 45);

    // 床線
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, 95, CANVAS_W, 1);
    ctx.fillRect(0, 110, CANVAS_W, 1);
  }

  function drawCharacter(animName, frameIdx, x, y) {
    const frames = CHARACTER_FRAMES[animName];
    if (!frames || !frames[frameIdx]) return;

    const frame = frames[frameIdx];
    const dots = frame.dots;

    // キャラクター描画
    for (let row = 0; row < dots.length; row++) {
      const line = dots[row];
      for (let col = 0; col < line.length; col++) {
        const colorIdx = parseInt(line[col], 10);
        if (colorIdx === 0) continue;

        const color = COLORS[colorIdx] || 'transparent';
        ctx.fillStyle = color;
        ctx.fillRect(
          x + col * SCALE,
          y + (row + (frame.offsetY || 0)) * SCALE,
          SCALE,
          SCALE
        );
      }
    }

    // キャラクター名表示
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'center';
    const charName = window.__characterName || '社員';
    ctx.fillText(charName, x + (CHAR_W * SCALE) / 2, y - 4);
  }

  function drawStateEmoji(animName) {
    const emojis = {
      idle: '💤',
      commuting_in: '🚶',
      working: '💻',
      coffee_break: '☕',
      error: '😰',
      celebrating: '🎉',
      overtime: '😩',
      commuting_out: '👋',
      react_click: '😳',
    };

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(emojis[animName] || '💤', CANVAS_W - 8, 18);
  }

  function drawStateText(text) {
    const el = document.getElementById('state-text');
    if (el && text) {
      el.textContent = text;
    }
  }

  // ============================================================
  // 状態テキストマッピング
  // ============================================================
  const STATE_TEXTS = {
    idle: '待機中',
    commuting_in: '出勤しました',
    working: 'コーディング中…',
    coffee_break: 'ひと休み…',
    error: 'エラー対応中…',
    celebrating: 'タスク完了！',
    overtime: '残業中…',
    commuting_out: 'お疲れ様でした',
    react_click: 'はい！',
  };

  // ============================================================
  // アニメーション制御
  // ============================================================
  function setAnimation(animName) {
    if (!CHARACTER_FRAMES[animName]) {
      console.warn('[社畜AI] Unknown animation:', animName);
      return;
    }

    // react_click の場合は直前の状態を保存
    if (animName === 'react_click') {
      state.prevAnim = state.currentAnim;
    }

    state.currentAnim = animName;
    state.frameIndex = 0;
    state.animStartTime = performance.now();

    const meta = ANIMATION_DEFAULTS[animName];

    // 移動アニメーションの位置設定
    if (animName === 'commuting_in') {
      state.position.x = -60;
      state.targetPosition.x = BASE_X;
      state.facingRight = true;
    } else if (animName === 'commuting_out') {
      state.position.x = BASE_X;
      state.targetPosition.x = CANVAS_W + 20;
      state.facingRight = true;
    }

    // 状態テキスト更新
    drawStateText(STATE_TEXTS[animName] || '');
  }

  // ============================================================
  // メインアニメーションループ
  // ============================================================
  let animationFrameId = null;
  let isRunning = false;

  function gameLoop(timestamp) {
    if (!isRunning) return;

    const anim = state.currentAnim;
    const meta = ANIMATION_DEFAULTS[anim];
    const frames = CHARACTER_FRAMES[anim];

    if (!meta || !frames || frames.length === 0) {
      animationFrameId = requestAnimationFrame(gameLoop);
      return;
    }

    // Canvas クリア
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 背景描画
    drawBackground();

    // 移動処理 (commuting_in / commuting_out)
    if (state.position.x !== state.targetPosition.x) {
      const delta = anim === 'commuting_in' ? 2 : 2.5;
      if (Math.abs(state.position.x - state.targetPosition.x) < delta) {
        state.position.x = state.targetPosition.x;
      } else {
        state.position.x += (state.targetPosition.x > state.position.x ? 1 : -1) * delta;
      }
    }

    // フレーム更新
    const elapsed = timestamp - (state.lastFrameTime || timestamp);
    if (elapsed >= FRAME_DURATION) {
      state.frameIndex = (state.frameIndex + 1) % frames.length;
      state.lastFrameTime = timestamp;
    }

    // 単発アニメーションの終了処理
    if (!meta.loop) {
      const animElapsed = timestamp - state.animStartTime;
      if (animElapsed >= meta.duration) {
        if (anim === 'react_click') {
          // 元の状態に復帰
          setAnimation(state.prevAnim);
        } else if (meta.nextState) {
          setAnimation(meta.nextState);
        }
        animationFrameId = requestAnimationFrame(gameLoop);
        return;
      }
    }

    // キャラクター描画
    drawCharacter(anim, state.frameIndex, state.position.x, state.position.y);

    // 状態絵文字
    drawStateEmoji(anim);

    animationFrameId = requestAnimationFrame(gameLoop);
  }

  // ============================================================
  // 公開 API
  // ============================================================
  function start() {
    if (isRunning) return;
    isRunning = true;
    state.lastFrameTime = performance.now();
    state.animStartTime = performance.now();
    animationFrameId = requestAnimationFrame(gameLoop);
  }

  function stop() {
    isRunning = false;
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
  }

  // Window の setAnimation を上書き (index.html のスタブを置換)
  window.setAnimation = function (animName) {
    if (animName && CHARACTER_FRAMES[animName]) {
      setAnimation(animName);
    }
  };

  // キャラクター名設定
  window.setCharacterName = function (name) {
    window.__characterName = name;
  };

  // 表示状態の制御 (panel.ts onDidChangeViewState からの通知)
  window.setVisibility = function (visible) {
    if (visible === false) {
      // パネル非表示時はアニメーション停止
      stop();
    } else {
      // パネル再表示時はアニメーション再開
      start();
    }
  };

  // ============================================================
  // message リスナー (dispose 通知の受信)
  // ============================================================
  window.addEventListener('message', function disposeListener(event) {
    const message = event.data;
    if (message.command === 'dispose') {
      console.log('[社畜AI] Canvas: dispose requested');
      stop();
      // 全リスナー解除
      window.removeEventListener('message', disposeListener);
      window.__cleanup = null;
      window.setAnimation = null;
      window.setCharacterName = null;
      window.setVisibility = null;
      console.log('[社畜AI] Canvas: cleanup complete');
    }
  });

  // 初期化
  start();

  console.log('[社畜AI] Canvas animation engine initialized');

  // クリーンアップ用 (extension からの dispose 通知用)
  window.__cleanup = function () {
    stop();
  };
})();
