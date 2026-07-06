import * as vscode from 'vscode';

/**
 * CopilotStatus — GitHub Copilot の推定動作状態
 * Phase 1: ハイブリッド推論エンジンによる間接的推定
 */
export type CopilotStatus = 'idle' | 'working' | 'complete' | 'error';

/**
 * MonitorKind — アクティブなモニターの種別
 * Phase 2: status_bar と chat_participant を追加
 */
export type MonitorKind =
  | 'copilot_access'
  | 'editor_activity'
  | 'inline_completion'
  | 'task_state'
  | 'chat_participant'
  | 'status_bar';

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
 * T029: MonitorSignal — 個別モニターからの状態シグナル
 * data-model.md MonitorSignal エンティティ準拠
 */
export interface MonitorSignal {
  monitorKind: MonitorKind;
  status: CopilotStatus;
  confidence: number; // 0.0〜1.0（モニター固有の信頼度）
  timestamp: number;
}

/**
 * T029: SignalHistory — シグナル履歴管理（リングバッファ）
 * 直近 50 件のシグナルを保持
 */
export class SignalHistory {
  private _signals: MonitorSignal[] = [];
  private static readonly MAX_SIGNALS = 50;

  /** シグナルを追加する（古いものは自動削除） */
  push(signal: MonitorSignal): void {
    this._signals.push(signal);
    if (this._signals.length > SignalHistory.MAX_SIGNALS) {
      this._signals = this._signals.slice(-SignalHistory.MAX_SIGNALS);
    }
  }

  /** 全履歴を取得 */
  getAll(): MonitorSignal[] {
    return [...this._signals];
  }

  /** 特定モニターの最新シグナルを取得 */
  getLatestFor(monitorKind: MonitorKind): MonitorSignal | undefined {
    for (let i = this._signals.length - 1; i >= 0; i--) {
      if (this._signals[i].monitorKind === monitorKind) {
        return this._signals[i];
      }
    }
    return undefined;
  }

  /** 履歴をクリア */
  clear(): void {
    this._signals = [];
  }

  /** 現在の件数 */
  get length(): number {
    return this._signals.length;
  }
}

/**
 * T031: モニター死活監視用エントリ
 */
export interface MonitorHealthEntry {
  kind: MonitorKind;
  lastSignalTime: number;
  failureCount: number;
  enabled: boolean;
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

  // 各モニターのベース信頼度（FR-706）
  private static readonly MONITOR_CONFIDENCE: Record<MonitorKind, number> = {
    status_bar: 0.9,
    task_state: 0.85,
    chat_participant: 0.7,
    editor_activity: 0.6,
    copilot_access: 0.5,
    inline_completion: 0.5,
  };

  // 定数
  private static readonly CONFIDENCE_THRESHOLD = 0.6;
  private static readonly MAX_BUFFER_ENTRIES = 200;
  private static readonly BUFFER_WINDOW_MS = 30_000; // 30 seconds
  private static readonly IDLE_TIMEOUT_MS = 600_000; // 10 minutes
  private static readonly WORKING_COFFEE_BREAK_MS = 30_000; // 30 seconds
  private static readonly WORKING_OVERTIME_MS = 120_000; // 2 minutes
  private static readonly ESTIMATE_INTERVAL_MS = 2_000; // 2 seconds periodic estimation
  private static readonly MONITOR_FAIL_THRESHOLD = 5; // max consecutive failures before fallback

  // Copilot 利用可否（T038: フォールバック制御用）
  private _copilotAvailable: boolean = false;

  // タイムアウト管理用
  private _coffeeBreakInserted: boolean = false;
  private _overtimeInserted: boolean = false;
  private _idleTimerStart: number = Date.now();
  private _workingTimerStart: number = 0;

  // 定期推定タイマー
  private _estimationTimer: ReturnType<typeof setInterval> | null = null;

  // 初期状態通知済みフラグ
  private _initialStateNotified: boolean = false;

  // === Phase 2: マルチシグナル統合 ===
  private _signalHistory: SignalHistory;
  private _monitorHealth: Map<MonitorKind, MonitorHealthEntry>;
  private _chatRequestCount: number = 0;
  private _chatInterceptedCount: number = 0;

  constructor() {
    this._state = {
      estimatedStatus: 'idle',
      confidence: 1.0,
      lastActivityTime: Date.now(),
      lastTransitionTime: Date.now(),
      activeMonitors: [],
    };
    this._signalHistory = new SignalHistory();
    this._monitorHealth = new Map();
    // Phase 2: 全モニターのヘルスエントリを事前初期化
    const allMonitorKinds: MonitorKind[] = [
      'copilot_access', 'status_bar', 'task_state', 'chat_participant', 'editor_activity', 'inline_completion',
    ];
    for (const kind of allMonitorKinds) {
      this._monitorHealth.set(kind, {
        kind,
        lastSignalTime: Date.now(),
        failureCount: 0,
        enabled: true,
      });
    }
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
    this._initStatusBarMonitor();

    // 定期推定タイマーを開始（2秒ごとに状態を再評価）
    this._estimationTimer = setInterval(() => {
      this.estimate();
    }, InferenceEngine.ESTIMATE_INTERVAL_MS);

    console.log('[InferenceEngine] Initialized. Active monitors:', this._state.activeMonitors);

    // 初期状態を通知（全モニター初期化・コールバック登録後に一度発火）
    // 初期状態は idle (confidence 1.0) で確定
    this._state.estimatedStatus = 'idle';
    this._state.confidence = 1.0;
    this._state.lastTransitionTime = Date.now();
    this._initialStateNotified = false;
    this._notifyState();
  }

  /**
   * 現在の内部状態を返す
   */
  getState(): InferenceState {
    return { ...this._state };
  }

  /**
   * Copilot が利用可能かどうかを返す（T038: フォールバック制御用）
   */
  isCopilotAvailable(): boolean {
    return this._copilotAvailable;
  }

  // ================================================================
  // T029: シグナル管理
  // ================================================================

  /**
   * モニターからのシグナルを記録する
   */
  pushSignal(signal: MonitorSignal): void {
    this._signalHistory.push(signal);
    this._updateMonitorHealth(signal.monitorKind, true);
    this._log('info', `Signal: ${signal.monitorKind} → ${signal.status} (${signal.confidence})`);
  }

  /** シグナル履歴を取得 */
  getSignalHistory(): MonitorSignal[] {
    return this._signalHistory.getAll();
  }

  // ================================================================
  // T031: モニター死活監視
  // ================================================================

  /**
   * 全モニターのヘルス状態を返す
   */
  getMonitorHealth(): Map<MonitorKind, MonitorHealthEntry> {
    return new Map(this._monitorHealth);
  }

  /**
   * 現在有効な（フォールバックされていない）モニター一覧
   */
  getActiveMonitorKinds(): MonitorKind[] {
    const active: MonitorKind[] = [];
    this._monitorHealth.forEach((entry) => {
      if (entry.enabled) {
        active.push(entry.kind);
      }
    });
    return active;
  }

  /**
   * モニターヘルスを更新する
   */
  private _updateMonitorHealth(kind: MonitorKind, success: boolean): void {
    const entry = this._monitorHealth.get(kind);
    if (entry) {
      entry.lastSignalTime = Date.now();
      if (success) {
        entry.failureCount = 0;
      } else {
        entry.failureCount++;
        if (entry.failureCount >= InferenceEngine.MONITOR_FAIL_THRESHOLD) {
          entry.enabled = false;
          this._log('warn', `Monitor ${kind} disabled after ${entry.failureCount} failures`);
          this._updateActiveMonitors();
        }
      }
    } else {
      this._monitorHealth.set(kind, {
        kind,
        lastSignalTime: Date.now(),
        failureCount: success ? 0 : 1,
        enabled: true,
      });
    }
    this._updateActiveMonitors();
  }

  private _updateActiveMonitors(): void {
    const active: MonitorKind[] = [];
    this._monitorHealth.forEach((entry) => {
      if (entry.enabled) active.push(entry.kind);
    });
    this._state.activeMonitors = active;
  }

  // ================================================================
  // T030: マルチシグナル加重平均統合
  // ================================================================

  /**
   * 全モニターのシグナルを加重平均して最終状態を決定する（FR-706）
   *
   * MONITOR_CONFIDENCE 基準:
   *   - status_bar: 0.9（最優先、APIが利用可能な場合）
   *   - task_state: 0.85（確定的検知）
   *   - chat_participant: 0.7（@mention 経由）
   *   - editor_activity: 0.6（従来のヒューリスティック）
   *
   * 各モニターは独立して状態を推定し、信頼度加重平均で最終状態を決定。
   * 1 つのモニターが利用不可でも他のモニターで継続。
   */
  integrateSignals(overrideSignal?: MonitorSignal): InferenceState {
    // 現在のアクティブモニターからシグナルを収集
    const signals: MonitorSignal[] = [];

    // オーバーライドシグナル（外部からの強制）があれば優先
    if (overrideSignal) {
      signals.push(overrideSignal);
    }

    // 履歴から各モニターの最新シグナルを取得
    const monitorKinds: MonitorKind[] = [
      'status_bar', 'task_state', 'chat_participant', 'editor_activity',
    ];

    for (const kind of monitorKinds) {
      if (overrideSignal?.monitorKind === kind) continue; // 重複防止
      const entry = this._monitorHealth.get(kind);
      if (entry && entry.enabled) {
        const latest = this._signalHistory.getLatestFor(kind);
        if (latest) {
          signals.push(latest);
        }
      }
    }

    if (signals.length === 0) {
      // シグナルがない → 編集バッファ推定にフォールバック
      this.estimate();
      return this._state;
    }

    // 状態ごとの加重スコアを計算
    const statuses: CopilotStatus[] = ['idle', 'working', 'complete', 'error'];
    const scores: Record<string, number> = { idle: 0, working: 0, complete: 0, error: 0 };
    let totalWeight = 0;

    for (const signal of signals) {
      const weight = signal.confidence;
      scores[signal.status] = (scores[signal.status] || 0) + weight;
      totalWeight += weight;
    }

    // 最もスコアの高い状態を選択
    let maxScore = 0;
    let selectedStatus: CopilotStatus = 'idle';
    for (const s of statuses) {
      if (scores[s] > maxScore) {
        maxScore = scores[s];
        selectedStatus = s;
      }
    }

    // 加重平均信頼度
    const avgConfidence = totalWeight > 0
      ? Math.min(1, scores[selectedStatus] / totalWeight)
      : 0;

    // 状態遷移
    this._transitionTo(selectedStatus, avgConfidence);
    return this._state;
  }

  // ================================================================
  // T032: ChatParticipant 傍受メトリクス
  // ================================================================

  /** Chat リクエスト総数 */
  get chatRequestCount(): number { return this._chatRequestCount; }

  /** 傍受成功数 */
  get chatInterceptedCount(): number { return this._chatInterceptedCount; }

  /** 傍受成功率 */
  get chatInterceptionRate(): number {
    if (this._chatRequestCount === 0) return 0;
    return this._chatInterceptedCount / this._chatRequestCount;
  }

  /** Chat リクエストを記録する */
  recordChatRequest(intercepted: boolean): void {
    this._chatRequestCount++;
    if (intercepted) {
      this._chatInterceptedCount++;
    }
    this._log('info', `Chat request #${this._chatRequestCount} intercepted: ${intercepted} (rate: ${(this.chatInterceptionRate * 100).toFixed(1)}%)`);
  }

  /**
   * 全モニターの入力を統合し、Copilot 状態を推定する
   * 信頼度が閾値（0.6）以上の場合、onStateChange コールバックを発火する
   *
   * 状態推定ルール（research.md Topic 3 参照）:
   * - 30 秒以上編集なし → idle
   * - 突然 200 文字以上の変更 → working (0.7-0.9)
   * - 断続的な小変更 → working (0.4-0.6)
   * - 100 文字/秒以上の継続的変更が 5 秒以上 → working (0.8-0.9)
   * - 変更急停止（正常） → complete (0.5-0.6)
   * - 10 分以上編集なし → idle (0.9)
   */
  estimate(): void {
    this._pruneEditBuffer();
    const now = Date.now();
    const buffer = this._editBuffer;

    if (buffer.length === 0) {
      // 編集アクティビティなし → idle チェック
      const idleDuration = now - this._state.lastActivityTime;
      if (idleDuration > InferenceEngine.IDLE_TIMEOUT_MS) {
        // 10 分以上 idle → commuting_out (T025)
        this._transitionTo('idle', 0.9); // idle 継続を通知
      } else if (this._state.estimatedStatus !== 'idle') {
        // バッファが空で、現在 idle でなければ idle に遷移
        this._transitionTo('idle', 0.7);
      }
      // バッファが空でも、未通知の初期状態があれば通知
      if (!this._initialStateNotified) {
        this._notifyState();
      }
      return;
    }

    // 直近 5 秒間の編集アクティビティを分析
    const recent5s = buffer.filter(e => now - e.timestamp < 5000);
    const recent30s = buffer.filter(e => now - e.timestamp < 30000);

    const totalChars5s = recent5s.reduce((sum, e) => sum + e.totalChars, 0);
    const totalChars30s = recent30s.reduce((sum, e) => sum + e.totalChars, 0);
    const changeCount30s = recent30s.length;
    const burstRate = recent5s.length > 0 ? totalChars5s / 5 : 0; // chars/sec

    // 状態推定ロジック
    let estimatedStatus: CopilotStatus = 'idle';
    let confidence = 0.5;

    if (burstRate >= 100) {
      // 100 chars/sec 以上の継続的変更 → ほぼ確定で Copilot 生成
      estimatedStatus = 'working';
      confidence = 0.85;
      this._workingTimerStart = this._workingTimerStart || now;
    } else if (totalChars5s >= 200) {
      // 突然 200 文字以上の変更 → Copilot 補完/生成の典型的パターン
      estimatedStatus = 'working';
      confidence = 0.75;
      this._workingTimerStart = this._workingTimerStart || now;
    } else if (totalChars30s > 50 && changeCount30s >= 3) {
      // 断続的な小変更
      estimatedStatus = 'working';
      confidence = 0.5;
      this._workingTimerStart = this._workingTimerStart || now;
    } else if (totalChars30s === 0 && this._state.estimatedStatus !== 'idle') {
      // 編集急停止 → 完了推定
      const timeSinceLastActivity = now - this._state.lastActivityTime;
      if (timeSinceLastActivity > 3000) {
        estimatedStatus = 'complete';
        confidence = 0.55;
        this._workingTimerStart = 0;
        this._coffeeBreakInserted = false;
        this._overtimeInserted = false;
      }
    }

    // 継続時間に基づくタイムアウト処理 (T025)
    if (estimatedStatus === 'working' && this._workingTimerStart > 0) {
      const workingDuration = now - this._workingTimerStart;
      if (workingDuration > InferenceEngine.WORKING_OVERTIME_MS && !this._overtimeInserted) {
        // 2 分以上継続 → overtime
        this._onStateChangeCallbacks.forEach(cb => {
          try {
            cb({ ...this._state, estimatedStatus: 'idle' });
          } catch { /* ignore */ }
        });
        // Notify panel to show overtime through the callback
        this._log('info', `Overtime timeout: working for ${(workingDuration / 1000).toFixed(0)}s`);
        this._overtimeInserted = true;
      } else if (workingDuration > InferenceEngine.WORKING_COFFEE_BREAK_MS && !this._coffeeBreakInserted && !this._overtimeInserted) {
        // 30 秒以上継続 → coffee_break
        this._log('info', `Coffee break timeout: working for ${(workingDuration / 1000).toFixed(0)}s`);
        this._coffeeBreakInserted = true;
      }
    }

    // 状態遷移（confidence >= 0.6 の場合のみ通知）
    if (estimatedStatus !== this._state.estimatedStatus) {
      this._transitionTo(estimatedStatus, confidence);
    } else if (estimatedStatus === 'idle' && this._state.estimatedStatus === 'idle') {
      // idle 継続のタイムアウト通知 (T025)
      const idleDuration = now - this._idleTimerStart;
      if (idleDuration > InferenceEngine.IDLE_TIMEOUT_MS) {
        // 10 分以上 idle → commuting_out
        this._idleTimerStart = now; // リセット（連続発火防止）
      }
    }

    // idle 状態ならタイマーをリセット
    if (estimatedStatus !== 'working') {
      this._workingTimerStart = 0;
      this._coffeeBreakInserted = false;
      this._overtimeInserted = false;
    }

    if (estimatedStatus === 'idle') {
      this._idleTimerStart = Math.min(this._idleTimerStart, now);
    } else {
      this._idleTimerStart = now;
    }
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

    // 定期推定タイマーを停止
    if (this._estimationTimer) {
      clearInterval(this._estimationTimer);
      this._estimationTimer = null;
    }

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
      this._notifyState();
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
        this._copilotAvailable = true;
        this._state.activeMonitors.push('copilot_access');
        this._log('info', `CopilotAccessChecker: ${models.length} model(s) available`);
      } else {
        this._copilotAvailable = false;
        this._log('info', 'CopilotAccessChecker: No Copilot models available (will fallback)');
      }
    } catch (err) {
      this._copilotAvailable = false;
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
      const startDisp = vscode.tasks.onDidStartTaskProcess((e) => {
        this._state.lastActivityTime = Date.now();

        // T028: タスク種別判定 (FR-704, FR-705)
        const taskName = (e.execution.task.name || '').toLowerCase();
        const taskDetail = (e.execution.task.detail || '').toLowerCase();

        let taskType: 'build' | 'test' | 'other' = 'other';
        if (taskName.includes('build') || taskName.includes('compile') || taskDetail.includes('build')) {
          taskType = 'build';
        } else if (taskName.includes('test') || taskDetail.includes('test')) {
          taskType = 'test';
        }

        const statusText = taskType === 'build' ? 'ビルド中…' : taskType === 'test' ? 'テスト実行中…' : 'タスク実行中…';

        // シグナルとして記録
        this.pushSignal({
          monitorKind: 'task_state',
          status: 'working',
          confidence: InferenceEngine.MONITOR_CONFIDENCE['task_state'],
          timestamp: Date.now(),
        });

        this._log('info', `Task started: ${e.execution.task.name} (${taskType}) — ${statusText}`);
      });

      const endDisp = vscode.tasks.onDidEndTaskProcess((e) => {
        this._state.lastActivityTime = Date.now();

        // T028: 終了状態の判定
        const exitCode = e.exitCode;
        const isSuccess = exitCode === 0;

        const status = isSuccess ? 'complete' : 'error';
        const confidence = isSuccess ? InferenceEngine.MONITOR_CONFIDENCE['task_state'] : 0.9;

        this.pushSignal({
          monitorKind: 'task_state',
          status,
          confidence,
          timestamp: Date.now(),
        });

        this._log('info', `Task ended: ${e.execution.task.name} — ${isSuccess ? 'success' : 'failed'} (exit code: ${exitCode})`);
      });

      this._disposables.push(startDisp, endDisp);
      this._state.activeMonitors.push('task_state');
      this._log('info', 'TaskStateMonitor registered (Phase 2 enhanced)');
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
  // T025: StatusBarMonitor — Copilot Chat モデル可用性の監視
  // ================================================================

  /**
   * VS Code LanguageModel API を利用して Copilot モデルの可用性を監視する。
   * モデルが利用可能 → 'working' (confidence 0.9)、利用不可 → 'idle' (confidence 0.9)。
   * selectChatModels() に加え、onDidChangeChatModels イベントで変動を検知。
   *
   * Note: 真の「ステータスバー表示状態」を直接取得する public API は存在しない。
   * 本実装では Copilot Chat モデル可用性をプロキシとして利用する。
   */
  private _initStatusBarMonitor(): void {
    try {
      const checkAvailability = async (): Promise<void> => {
        const models = await vscode.lm.selectChatModels({ vendor: 'copilot' });
        const available = models.length > 0;

        this.pushSignal({
          monitorKind: 'status_bar',
          status: available ? 'working' : 'idle',
          confidence: InferenceEngine.MONITOR_CONFIDENCE['status_bar'],
          timestamp: Date.now(),
        });

        this._log('info', `StatusBarMonitor: Copilot ${available ? 'available' : 'unavailable'} (${models.length} model(s))`);
      };

      // 初期チェック
      void checkAvailability();

      // モデル変更時の再チェック
      const changeDisp = vscode.lm.onDidChangeChatModels(() => {
        void checkAvailability();
      });

      this._disposables.push(changeDisp);
      this._state.activeMonitors.push('status_bar');
      this._log('info', 'StatusBarMonitor registered (Phase 2)');
    } catch (err) {
      this._log('error', `StatusBarMonitor init failed: ${String(err)}`);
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

  /**
   * 現在の状態を全コールバックに通知する
   * `_initialStateNotified` フラグで初回のみ強制通知、以降は confidence >= 0.6 の場合のみ通知
   */
  private _notifyState(): void {
    if (!this._initialStateNotified) {
      // 初回は強制的に全コールバックに通知
      this._initialStateNotified = true;
      this._log('info', `Initial state notification: ${this._state.estimatedStatus} (confidence: ${this._state.confidence.toFixed(2)})`);
      for (const cb of this._onStateChangeCallbacks) {
        try {
          cb(this.getState());
        } catch (err) {
          this._log('error', `onStateChange callback error: ${String(err)}`);
        }
      }
    } else if (this._state.confidence >= InferenceEngine.CONFIDENCE_THRESHOLD) {
      // 通常時は confidence 閾値以上の場合のみ通知
      for (const cb of this._onStateChangeCallbacks) {
        try {
          cb(this.getState());
        } catch (err) {
          this._log('error', `onStateChange callback error: ${String(err)}`);
        }
      }
    }
  }
}
