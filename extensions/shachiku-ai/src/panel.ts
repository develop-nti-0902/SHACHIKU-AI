import * as vscode from 'vscode';

export class PanelManager implements vscode.Disposable {
  private _panel: vscode.WebviewPanel | undefined;
  private _disposables: vscode.Disposable[] = [];
  private _context: vscode.ExtensionContext;
  private _reducedMotion: boolean;

  constructor(context: vscode.ExtensionContext, reducedMotion: boolean = false) {
    this._context = context;
    this._reducedMotion = reducedMotion;
  }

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

    // Inform WebView about reduced motion preference
    if (this._reducedMotion) {
      this._panel.onDidChangeViewState(() => {
        // Will handle reduced motion in the WebView
      }, null, this._disposables);
    }

    // Listen for messages from the WebView
    this._panel.webview.onDidReceiveMessage((message) => {
      console.log('[社畜AI] Message from WebView:', message);
      if (message.command === 'ready') {
        console.log('[社畜AI] WebView ready');
        this._sendMessage('setCharacterName', { name: this._getCharacterName() });
        this._sendMessage('setAnimationState', { state: 'commuting_in' });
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
    if (this._panel) {
      this.hide();
    } else {
      this.show();
    }
  }

  postMessage(command: string, data?: unknown): void {
    this._sendMessage(command, data);
  }

  private _sendMessage(command: string, data?: unknown): void {
    if (this._panel) {
      this._panel.webview.postMessage({ command, data });
    }
  }

  private _getCharacterName(): string {
    return vscode.workspace.getConfiguration('shachiku-ai').get<string>('characterName', '社員');
  }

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

    return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy"
        content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src ${webview.cspSource} 'unsafe-inline'; img-src data: ${webview.cspSource};">
  <link rel="stylesheet" href="${styleUri}">
  <title>社畜AI オフィス</title>
</head>
<body>
  <div id="app">
    <canvas id="character-canvas" width="240" height="130"></canvas>
    <div id="state-text">起動中…</div>
  </div>
  <script src="${canvasUri}"></script>
</body>
</html>`;
  }

  dispose(): void {
    this.hide();
    this._disposables.forEach(d => d.dispose());
    this._disposables = [];
  }
}
