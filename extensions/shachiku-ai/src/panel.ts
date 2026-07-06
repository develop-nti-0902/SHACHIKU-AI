import * as vscode from 'vscode';
import { OfficeBackground, detectTimeOfDay } from './officeBackground';

/**
 * PanelManager — WebView パネルのライフサイクル管理
 *
 * Phase 1 の拡張:
 * - 4 つの新規メッセージ送信メソッド（setAnimationSpeed, setPanelSize, setDebugLogging, setReducedMotion）
 * - onDidChangeConfiguration を購読し、設定変更を WebView に反映
 * - パネルサイズ変更時に canvas サイズを更新
 * - レート制限（FR-305: 1 秒間に 10 回以上のトグル防止）
 * - ready メッセージ受信時に全設定値を一度に送信する syncAllSettings()
 */
export class PanelManager implements vscode.Disposable {
  private _panel: vscode.WebviewPanel | undefined;
  private _disposables: vscode.Disposable[] = [];
  private _context: vscode.ExtensionContext;
  private _reducedMotion: boolean;

  // Phase 2
  private _officeBackground: OfficeBackground;

  // レート制限（FR-305: 1 秒間に 10 回以上のトグル防止）
  private _toggleTimestamps: number[] = [];
  private static readonly MAX_TOGGLES_PER_SECOND = 10;
  private static readonly TOGGLE_WINDOW_MS = 1000;

  // T041: WebView 状態保持用 — パネル再作成時に復元
  private _lastAnimationState: string = 'idle';
  private _lastStateText: string = '';
  private _lastCharacterName: string = '社員';
  private _lastVisibility: boolean = true;
  private _firstShow: boolean = true;

  constructor(context: vscode.ExtensionContext, reducedMotion: boolean = false) {
    this._context = context;
    this._reducedMotion = reducedMotion;

    // Phase 2: OfficeBackground の初期化
    this._officeBackground = new OfficeBackground({
      timeOfDay: detectTimeOfDay(),
      timeBasedLighting: vscode.workspace.getConfiguration('shachiku-ai').get<boolean>('timeBasedLighting', true),
      theme: vscode.workspace.getConfiguration('shachiku-ai').get<'default' | 'night' | 'retro'>('officeTheme', 'default'),
    });

    // 設定変更の監視
    const configDisposable = vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('shachiku-ai')) {
        this._onConfigurationChanged(e);
      }
    });
    this._disposables.push(configDisposable);
  }

  // ================================================================
  // 表示制御
  // ================================================================

  show(): void {
    if (this._panel) {
      this._panel.reveal(vscode.ViewColumn.Beside);
      return;
    }

    this._panel = vscode.window.createWebviewPanel(
      'shachiku-ai.officeView',
      '社畜AI オフィス',
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(this._context.extensionUri, 'media')
        ]
      }
    );

    // Set panel content
    this._panel.webview.html = this._getHtmlContent();

    // Handle dispose: cleanup
    this._panel.onDidDispose(() => {
      // Notify WebView to cleanup
      try {
        this._panel?.webview.postMessage({ command: 'dispose' });
      } catch {
        // WebView may already be disposed
      }
      this._panel = undefined;
    }, null, this._disposables);

    // Handle view state changes: pause/resume animation when panel visibility changes
    this._panel.onDidChangeViewState((e) => {
      const isVisible = e.webviewPanel.visible;
      console.log('[社畜AI] Panel visibility:', isVisible);
      try {
        this._sendMessage('setVisibility', { visible: isVisible });
      } catch {
        // WebView may not be ready
      }
    }, null, this._disposables);

    // Listen for messages from the WebView
    this._panel.webview.onDidReceiveMessage((message) => {
      console.log('[社畜AI] Message from WebView:', message.command);
      if (message.command === 'ready') {
        console.log('[社畜AI] WebView ready');
        this._syncAllSettings();
      } else if (message.command === 'characterClicked') {
        this._sendMessage('setAnimationState', { state: 'react_click' });
      }
    }, null, this._disposables);
  }

  hide(): void {
    if (this._panel) {
      this._panel.dispose();
      this._panel = undefined;
    }
  }

  toggle(): void {
    // レート制限チェック
    const now = Date.now();
    this._toggleTimestamps.push(now);

    // 1 秒以上前のタイムスタンプを削除
    this._toggleTimestamps = this._toggleTimestamps.filter(
      ts => now - ts < PanelManager.TOGGLE_WINDOW_MS
    );

    if (this._toggleTimestamps.length > PanelManager.MAX_TOGGLES_PER_SECOND) {
      console.warn('[社畜AI] Rate limit exceeded: too many toggle calls in 1 second. Blocking.');
      return;
    }

    if (this._panel) {
      this.hide();
    } else {
      this.show();
    }
  }

  // ================================================================
  // メッセージ送信メソッド
  // ================================================================

  postMessage(command: string, data?: unknown): void {
    // T041: 状態を保存してパネル再作成時に復元
    this._trackState(command, data);
    this._sendMessage(command, data);
  }

  /**
   * 状態変化を追跡し、パネル再作成時の復元に備える（T041）
   */
  private _trackState(command: string, data?: unknown): void {
    const payload = data as Record<string, unknown> | undefined;
    switch (command) {
      case 'setAnimationState':
        if (payload?.state) {
          this._lastAnimationState = payload.state as string;
        }
        break;
      case 'setStateText':
        if (payload?.text) {
          this._lastStateText = payload.text as string;
        }
        break;
      case 'setVisibility':
        if (payload?.visible !== undefined) {
          this._lastVisibility = payload.visible as boolean;
        }
        break;
      case 'setCharacterName':
        if (payload?.name) {
          this._lastCharacterName = payload.name as string;
        }
        break;
    }
  }

  private _sendMessage(command: string, data?: unknown): void {
    if (this._panel) {
      this._panel.webview.postMessage({ command, data });
    }
  }

  /**
   * 全設定値を一度に WebView に送信する
   * ready メッセージ受信時に呼び出される
   */
  private _syncAllSettings(): void {
    const config = vscode.workspace.getConfiguration('shachiku-ai');

    // Phase 2: オフィス背景データの送信
    this._sendOfficeBackground();

    // キャラクター名（保存済みの名前を優先）
    const configName = config.get<string>('characterName', '社員');
    const name = this._lastCharacterName !== '社員' ? this._lastCharacterName : configName;
    this._sendMessage('setCharacterName', { name });

    // アニメーション速度
    const speed = config.get<number>('animationSpeed', 1.0);
    this._sendMessage('setAnimationSpeed', { speed });

    // パネルサイズ
    const size = config.get<string>('panelSize', 'small') as 'small' | 'medium' | 'large';
    const dimensions = this._getPanelDimensions(size);
    this._sendMessage('setPanelSize', { size, dimensions });

    // デバッグログ
    const debugLogging = config.get<boolean>('debugLogging', false);
    this._sendMessage('setDebugLogging', { enabled: debugLogging });

    // Reduced motion
    this._sendMessage('setReducedMotion', { enabled: this._reducedMotion });

    // Phase 2: 時間帯演出設定
    const timeBasedLighting = config.get<boolean>('timeBasedLighting', true);
    this._sendMessage('setTimeBasedLighting', { enabled: timeBasedLighting });

    // Phase 2: オフィステーマ設定
    const theme = config.get<string>('officeTheme', 'default');
    this._sendMessage('setOfficeTheme', { theme });

    // 可視性（保存済みの状態を復元）
    this._sendMessage('setVisibility', { visible: this._lastVisibility });

    // T041: 保存済みアニメーション状態の復元
    // 初回表示時は commuting_in、再表示時は保存状態を使用
    const animState = this._firstShow ? 'commuting_in' : this._lastAnimationState;
    this._sendMessage('setAnimationState', { state: animState });
    this._firstShow = false;

    // 状態テキスト
    if (this._lastStateText) {
      this._sendMessage('setStateText', { text: this._lastStateText });
    } else {
      this._sendMessage('setStateText', { text: '出勤しました' });
    }
  }

  /**
   * Phase 2: オフィス背景データを WebView に送信する
   */
  private _sendOfficeBackground(): void {
    const webview = this._panel?.webview;
    if (!webview) return;

    // bg/ 配下の画像アセット URI を解決
    const bgImageUris: Record<string, string> = {};
    const bgAssets = ['window', 'plant'];
    for (const asset of bgAssets) {
      const uri = webview.asWebviewUri(
        vscode.Uri.joinPath(this._context.extensionUri, 'media', 'bg', `${asset}.png`)
      );
      bgImageUris[asset] = uri.toString();
    }

    this._officeBackground.config.bgImageUris = bgImageUris;
    const payload = this._officeBackground.buildPayload();
    this._sendMessage('setOfficeBackground', payload);
  }

  private _getPanelDimensions(size: string): { width: number; height: number } {
    switch (size) {
      case 'medium': return { width: 320, height: 213 };
      case 'large':  return { width: 480, height: 320 };
      default:       return { width: 240, height: 160 };
    }
  }

  // ================================================================
  // 設定変更ハンドラ
  // ================================================================

  private _onConfigurationChanged(e: vscode.ConfigurationChangeEvent): void {
    if (!this._panel) return;

    const config = vscode.workspace.getConfiguration('shachiku-ai');

    if (e.affectsConfiguration('shachiku-ai.animationSpeed')) {
      const speed = config.get<number>('animationSpeed', 1.0);
      this._sendMessage('setAnimationSpeed', { speed });
      console.log('[社畜AI] Config changed: animationSpeed =', speed);
    }

    if (e.affectsConfiguration('shachiku-ai.panelSize')) {
      const size = config.get<string>('panelSize', 'small') as 'small' | 'medium' | 'large';
      const dimensions = this._getPanelDimensions(size);
      this._sendMessage('setPanelSize', { size, dimensions });
      console.log('[社畜AI] Config changed: panelSize =', size);
    }

    if (e.affectsConfiguration('shachiku-ai.characterName')) {
      const name = config.get<string>('characterName', '社員');
      this._sendMessage('setCharacterName', { name });
      console.log('[社畜AI] Config changed: characterName =', name);
    }

    if (e.affectsConfiguration('shachiku-ai.debugLogging')) {
      const enabled = config.get<boolean>('debugLogging', false);
      this._sendMessage('setDebugLogging', { enabled });
      console.log('[社畜AI] Config changed: debugLogging =', enabled);
    }

    if (e.affectsConfiguration('shachiku-ai.panelVisible')) {
      const visible = config.get<boolean>('panelVisible', true);
      console.log('[社畜AI] Config changed: panelVisible =', visible);
      // panelVisible は次回起動時に反映（現在のパネル状態は即時変更しない）
    }

    // Phase 2: timeBasedLighting
    if (e.affectsConfiguration('shachiku-ai.timeBasedLighting')) {
      const enabled = config.get<boolean>('timeBasedLighting', true);
      this._officeBackground.setTimeBasedLighting(enabled);
      this._sendMessage('setTimeBasedLighting', { enabled });
      // 背景再送信
      this._sendOfficeBackground();
      console.log('[社畜AI] Config changed: timeBasedLighting =', enabled);
    }

    // Phase 2: officeTheme
    if (e.affectsConfiguration('shachiku-ai.officeTheme')) {
      const theme = config.get<string>('officeTheme', 'default');
      this._officeBackground.config.theme = theme as 'default' | 'night' | 'retro';
      this._sendMessage('setOfficeTheme', { theme });
      this._sendOfficeBackground();
      console.log('[社畜AI] Config changed: officeTheme =', theme);
    }
  }

  // ================================================================
  // HTML コンテンツ生成
  // ================================================================

  private _getHtmlContent(): string {
    const webview = this._panel?.webview;
    if (!webview) {
      return '<html><body></body></html>';
    }

    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._context.extensionUri, 'media', 'style.css')
    );
    const canvasUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._context.extensionUri, 'media', 'canvas.js')
    );
    const spritesheetUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._context.extensionUri, 'media', 'sprites', 'shachiku-employee-spritesheet.png')
    );

    // Phase 2: bg/ 配下の画像 URI を解決
    const bgWindowUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._context.extensionUri, 'media', 'bg', 'window.png')
    );
    const bgPlantUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._context.extensionUri, 'media', 'bg', 'plant.png')
    );

    return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy"
        content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src ${webview.cspSource} 'unsafe-inline'; img-src ${webview.cspSource} data:;">
  <link rel="stylesheet" href="${styleUri}">
  <title>社畜AI オフィス</title>
</head>
<body>
  <div id="app" class="size-small">
    <div id="canvas-container">
      <canvas id="background-canvas" width="240" height="160"></canvas>
      <canvas id="character-canvas" width="240" height="160"></canvas>
    </div>
    <div id="state-text">起動中…</div>
  </div>
  <script>
    window.__spritesheetUri = "${spritesheetUri}";
    window.__bgUris = {
      window: "${bgWindowUri}",
      plant: "${bgPlantUri}"
    };
  </script>
  <script>
    (function () {
      var api = acquireVsCodeApi();
      document.addEventListener('DOMContentLoaded', function () {
        api.postMessage({ command: 'ready' });
      });
      document.getElementById('character-canvas').addEventListener('click', function (e) {
        var rect = this.getBoundingClientRect();
        api.postMessage({ command: 'characterClicked', data: { button: 'left', position: { x: e.clientX - rect.left, y: e.clientY - rect.top } } });
      });
    })();
  </script>
  <script src="${canvasUri}"></script>
</body>
</html>`;
  }

  // ================================================================
  // クリーンアップ
  // ================================================================

  dispose(): void {
    this.hide();
    this._disposables.forEach(d => d.dispose());
    this._disposables = [];
  }
}
