import * as vscode from 'vscode';

/**
 * CopilotStatus — GitHub Copilot の推定動作状態
 * Phase 1: ハイブリッド推論エンジンによる間接的推定
 */
export type CopilotStatus = 'idle' | 'working' | 'complete' | 'error';

/**
 * MonitorKind — アクティブなモニターの種別
 */
export type MonitorKind =
  | 'copilot_access'
  | 'editor_activity'
  | 'inline_completion'
  | 'task_state'
  | 'chat_participant';

/**
 * InferenceState — 推論エンジンの内部状態
 * data-model.md の InferenceState エンティティに準拠
 */
export interface InferenceState {
  estimatedStatus: CopilotStatus;
  confidence: number; // 0.0〜1.0
  lastActivityTime: number; // Date.now()
  lastTransitionTime: number; // Date.now()
  activeMonitors: MonitorKind[];
}

/**
 * EditBufferEntry — 編集バッファの1エントリ
 */
export interface EditBufferEntry {
  timestamp: number;
  uri: string;
  changeCount: number;
  totalChars: number;
}

/**
 * InferenceEngine — Copilot 状態検知のハイブリッド推論エンジン
 *
 * 責務:
 * - 複数モニター（CopilotAccess, EditorActivity, InlineCompletion, TaskState, ChatParticipant）の統合
 * - 編集バッファの管理（最大200エントリ / 直近30秒）
 * - 状態推定（idle/working/complete/error）と信頼度計算
 * - 信頼度閾値（0.6）以上の状態変化通知
 */
export class InferenceEngine implements vscode.Disposable {
  private _state: InferenceState;
  private _disposables: vscode.Disposable[] = [];
  private _editBuffer: EditBufferEntry[] = [];
  private _onStateChangeCallbacks: Array<(state: InferenceState) => void> = [];
  private _debugLogging: boolean = false;

  // 定数
  private static readonly CONFIDENCE_THRESHOLD = 0.6;
  private static readonly MAX_BUFFER_ENTRIES = 200;
  private static readonly BUFFER_WINDOW_MS = 30_000; // 30 seconds

  constructor() {
    this._state = {
      estimatedStatus: 'idle',
      confidence: 1.0,
      lastActivityTime: Date.now(),
      lastTransitionTime: Date.now(),
      activeMonitors: [],
    };
  }

  // ================================================================
  // 公開インターフェース
  // ================================================================

  /**
   * 全モニターを初期化し、監視を開始する
   */
  async initialize(): Promise<void> {
    console.log('[InferenceEngine] Initializing...');

    await this._initCopilotAccessChecker();
    this._initEditorActivityMonitor();
    this._initCompletionTriggerMonitor();
    this._initTaskStateMonitor();
    this._initChatParticipantMonitor();

    console.log('[InferenceEngine] Initialized. Active monitors:', this._state.activeMonitors);
  }

  /**
   * 現在の内部状態を返す
   */
  getState(): InferenceState {
    return { ...this._state };
  }

  /**
   * 全モニターの入力を統合し、Copilot 状態を推定する
   * 信頼度が閾値（0.6）以上の場合、onStateChange コールバックを発火する
   */
  estimate(): void {
    // サブクラス/モニター実装時にオーバーライドされる
    // Phase 2 (US1) で本実装
    this._pruneEditBuffer();
  }

  /**
   * 状態変化のコールバックを登録する
   */
  onStateChange(callback: (state: InferenceState) => void): vscode.Disposable {
    this._onStateChangeCallbacks.push(callback);
    return {
      dispose: () => {
        const idx = this._onStateChangeCallbacks.indexOf(callback);
        if (idx >= 0) {
          this._onStateChangeCallbacks.splice(idx, 1);
        }
      },
    };
  }

  /**
   * 内部状態をリセットする
   */
  reset(): void {
    this._editBuffer = [];
    this._transitionTo('idle', 1.0);
  }

  /**
   * デバッグログの有効/無効を設定
   */
  setDebugLogging(enabled: boolean): void {
    this._debugLogging = enabled;
    if (enabled) {
      this._log('info', 'Debug logging enabled');
    }
  }

  /**
   * 全リソースを解放する
   */
  dispose(): void {
    this._log('info', 'Disposing InferenceEngine...');
    this._disposables.forEach(d => d.dispose());
    this._disposables = [];
    this._editBuffer = [];
    this._onStateChangeCallbacks = [];
  }

  // ================================================================
  // 内部メソッド — 状態遷移
  // ================================================================

  /**
   * 状態遷移を実行し、confidence >= 0.6 の場合のみ通知
   */
  protected _transitionTo(newStatus: CopilotStatus, confidence: number): void {
    const previousStatus = this._state.estimatedStatus;

    this._state.estimatedStatus = newStatus;
    this._state.confidence = Math.max(0, Math.min(1, confidence));
    this._state.lastTransitionTime = Date.now();

    this._log('info', `Transition: ${previousStatus} → ${newStatus} (confidence: ${confidence.toFixed(2)})`);

    if (confidence >= InferenceEngine.CONFIDENCE_THRESHOLD) {
      for (const cb of this._onStateChangeCallbacks) {
        try {
          cb(this.getState());
        } catch (err) {
          this._log('error', `onStateChange callback error: ${String(err)}`);
        }
      }
    }
  }

  /**
   * 編集バッファを整理（古いエントリを削除）
   */
  protected _pruneEditBuffer(): void {
    const now = Date.now();
    const cutoff = now - InferenceEngine.BUFFER_WINDOW_MS;

    // 時間枠外のエントリを削除
    this._editBuffer = this._editBuffer.filter(e => e.timestamp >= cutoff);

    // 上限超過時は古いエントリから削除
    if (this._editBuffer.length > InferenceEngine.MAX_BUFFER_ENTRIES) {
      this._editBuffer = this._editBuffer.slice(-InferenceEngine.MAX_BUFFER_ENTRIES);
    }
  }

  /**
   * 編集バッファにエントリを追加
   */
  protected _addToBuffer(entry: EditBufferEntry): void {
    this._editBuffer.push(entry);
    this._pruneEditBuffer();
  }

  /**
   * 編集バッファの参照を取得（テスト用）
   */
  getEditBuffer(): ReadonlyArray<EditBufferEntry> {
    return this._editBuffer;
  }

  // ================================================================
  // モニター初期化（スケルトン — Phase 3 US1 で本実装）
  // ================================================================

  private async _initCopilotAccessChecker(): Promise<void> {
    try {
      const models = await vscode.lm.selectChatModels({ vendor: 'copilot' });
      if (models.length > 0) {
        this._state.activeMonitors.push('copilot_access');
        this._log('info', `CopilotAccessChecker: ${models.length} model(s) available`);
      } else {
        this._log('info', 'CopilotAccessChecker: No Copilot models available (will fallback)');
      }
    } catch (err) {
      this._log('error', `CopilotAccessChecker init failed: ${String(err)}`);
    }
  }

  private _initEditorActivityMonitor(): void {
    try {
      const disposable = vscode.workspace.onDidChangeTextDocument((e) => {
        let totalChars = 0;
        for (const change of e.contentChanges) {
          totalChars += Math.abs((change.text || '').length - change.rangeLength);
        }

        this._addToBuffer({
          timestamp: Date.now(),
          uri: e.document.uri.toString(),
          changeCount: e.contentChanges.length,
          totalChars,
        });

        this._state.lastActivityTime = Date.now();
        this.estimate();
      });

      this._disposables.push(disposable);
      this._state.activeMonitors.push('editor_activity');
      this._log('info', 'EditorActivityMonitor registered');
    } catch (err) {
      this._log('error', `EditorActivityMonitor init failed: ${String(err)}`);
    }
  }

  private _initCompletionTriggerMonitor(): void {
    try {
      const provider = vscode.languages.registerInlineCompletionItemProvider(
        { pattern: '**' },
        {
          provideInlineCompletionItems(
            _document: vscode.TextDocument,
            _position: vscode.Position,
            context: vscode.InlineCompletionContext,
            _token: vscode.CancellationToken
          ): vscode.InlineCompletionItem[] | undefined {
            // トリガー種別を記録（推論の補助指標として利用）
            const triggerKind = context.triggerKind === vscode.InlineCompletionTriggerKind.Automatic
              ? 'Automatic' : 'Invoke';
            // Note: 実際の補完は提供しない（監視のみ）
            void triggerKind;
            return undefined;
          },
        }
      );
      this._disposables.push(provider);
      this._state.activeMonitors.push('inline_completion');
      this._log('info', 'CompletionTriggerMonitor registered');
    } catch (err) {
      this._log('error', `CompletionTriggerMonitor init failed: ${String(err)}`);
    }
  }

  private _initTaskStateMonitor(): void {
    try {
      const startDisp = vscode.tasks.onDidStartTask((_e) => {
        this._state.lastActivityTime = Date.now();
      });
      const endDisp = vscode.tasks.onDidEndTask((_e) => {
        this._state.lastActivityTime = Date.now();
      });

      this._disposables.push(startDisp, endDisp);
      this._state.activeMonitors.push('task_state');
      this._log('info', 'TaskStateMonitor registered');
    } catch (err) {
      this._log('error', `TaskStateMonitor init failed: ${String(err)}`);
    }
  }

  private _initChatParticipantMonitor(): void {
    try {
      const participant = vscode.chat.createChatParticipant(
        'shachiku-ai.monitor',
        async (
          request: vscode.ChatRequest,
          _context: vscode.ChatContext,
          stream: vscode.ChatResponseStream,
          token: vscode.CancellationToken
        ) => {
          this._log('info', `Chat request received (prompt length: ${request.prompt.length})`);

          try {
            const [model] = await vscode.lm.selectChatModels({ vendor: 'copilot' });
            if (model) {
              const messages = [vscode.LanguageModelChatMessage.User(request.prompt)];
              const response = await model.sendRequest(messages, {}, token);

              let responseText = '';
              for await (const fragment of response.text) {
                responseText += fragment;
                stream.markdown(fragment);
              }
              this._log('info', `Chat response complete (length: ${responseText.length})`);
            } else {
              stream.markdown('Copilot モデルが利用できません。');
            }
          } catch (err) {
            this._log('error', `Chat request error: ${String(err)}`);
            stream.markdown('エラーが発生しました: ' + String(err));
          }
        }
      );
      participant.iconPath = new vscode.ThemeIcon('person');
      this._disposables.push(participant);
      this._state.activeMonitors.push('chat_participant');
      this._log('info', 'ChatParticipantMonitor registered');
    } catch (err) {
      this._log('error', `ChatParticipantMonitor init failed: ${String(err)}`);
    }
  }

  // ================================================================
  // ログ出力
  // ================================================================

  private _log(level: 'info' | 'warn' | 'error', message: string): void {
    // デバッグログが無効の場合、info は抑制
    if (!this._debugLogging && level === 'info') {
      return;
    }

    const prefix = `[InferenceEngine]`;
    switch (level) {
      case 'info':
        console.log(`${prefix} ${message}`);
        break;
      case 'warn':
        console.warn(`${prefix} ${message}`);
        break;
      case 'error':
        console.error(`${prefix} ${message}`);
        break;
    }
  }
}
