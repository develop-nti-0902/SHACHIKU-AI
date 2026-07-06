import * as vscode from 'vscode';

/**
 * StatusProvider: Phase 0 調査用 — Copilot 状態検知の各アプローチを実装・評価する
 *
 * ⚠️ Phase 1 (v0.2.0) 以降、このファイルは非推奨です。
 * 状態管理の責務は `InferenceEngine` (src/inferenceEngine.ts) に移行されました。
 * extension.ts の activate() では StatusProvider は初期化されません。
 * このファイルは後方互換のため保持されており、Phase 2 で完全削除予定です。
 *
 * このファイルは US1 (Copilot 状態検知の調査) の実装を含む。
 * 各アプローチは独立して動作し、結果をコンソールに出力する。
 *
 * ## 実装するアプローチ
 * - Approach 1: vscode.lm.selectChatModels (T008)
 * - Approach 2: vscode.chat.createChatParticipant (T009)
 * - Approach 3: workspace.onDidChangeTextDocument (T010)
 * - Approach 4: registerInlineCompletionItemProvider (T011)
 * - Approach 5: tasks.onDidStartTask / onDidEndTask (T012)
 * - Approach 6: vscode.lm.getAccessInformation (T013, optional)
 */
export class StatusProvider implements vscode.Disposable {
  private _disposables: vscode.Disposable[] = [];
  private _editBuffer: EditBufferEntry[] = [];

  async initialize(): Promise<void> {
    console.log('[Phase0] StatusProvider initializing...');

    await this._approach1_selectChatModels();
    this._approach2_chatParticipant();
    this._approach3_editorEvents();
    this._approach4_inlineCompletion();
    this._approach5_taskEvents();
    await this._approach6_getAccessInformation();

    console.log('[Phase0] All approaches initialized');
  }

  // ================================================================
  // Approach 1 (T008): vscode.lm.selectChatModels で Copilot 利用可否確認
  // ================================================================
  private async _approach1_selectChatModels(): Promise<void> {
    try {
      console.log('[Phase0] [Approach 1] Querying Copilot models via lm.selectChatModels...');
      const models = await vscode.lm.selectChatModels({ vendor: 'copilot' });
      console.log('[Phase0] [Approach 1] Copilot models available:', models.length > 0);
      for (const model of models) {
        console.log('[Phase0] [Approach 1] Model - id:', model.id, 'vendor:', model.vendor, 'name:', model.name, 'maxInput:', model.maxInputTokens, 'family:', model.family);
      }
    } catch (err) {
      console.log('[Phase0] [Approach 1] selectChatModels failed (expected if Copilot not available):', String(err));
    }
  }

  // ================================================================
  // Approach 2 (T009): ChatParticipant でリクエストライフサイクルを監視
  // ================================================================
  private _approach2_chatParticipant(): void {
    try {
      console.log('[Phase0] [Approach 2] Creating ChatParticipant shachiku-ai.monitor...');
      const participant = vscode.chat.createChatParticipant(
        'shachiku-ai.monitor',
        async (request: vscode.ChatRequest, _context: vscode.ChatContext, stream: vscode.ChatResponseStream, token: vscode.CancellationToken) => {
          const requestTime = new Date().toISOString();
          console.log('[Phase0] [Approach 2] Chat request RECEIVED at', requestTime, '- prompt length:', request.prompt.length);

          try {
            // Copilot モデルに問い合わせ
            const [model] = await vscode.lm.selectChatModels({ vendor: 'copilot' });
            if (model) {
              console.log('[Phase0] [Approach 2] Sending request to Copilot model:', model.id);
              const messages = [vscode.LanguageModelChatMessage.User(request.prompt)];
              const response = await model.sendRequest(messages, {}, token);
              console.log('[Phase0] [Approach 2] Response generation STARTED');

              let responseText = '';
              for await (const fragment of response.text) {
                responseText += fragment;
                stream.markdown(fragment);
              }
              console.log('[Phase0] [Approach 2] Response COMPLETE - length:', responseText.length);
            } else {
              console.log('[Phase0] [Approach 2] No Copilot model available');
              stream.markdown('Copilot モデルが利用できません。');
            }
          } catch (err) {
            console.log('[Phase0] [Approach 2] Chat request ERROR:', String(err));
            stream.markdown('エラーが発生しました: ' + String(err));
          }
        }
      );
      participant.iconPath = new vscode.ThemeIcon('person');
      this._disposables.push(participant);
      console.log('[Phase0] [Approach 2] ChatParticipant registered as shachiku-ai.monitor');
    } catch (err) {
      console.log('[Phase0] [Approach 2] createChatParticipant failed:', String(err));
    }
  }

  // ================================================================
  // Approach 3 (T010): エディタ変更イベントの監視（ヒューリスティック推論用）
  // ================================================================
  private _approach3_editorEvents(): void {
    try {
      console.log('[Phase0] [Approach 3] Registering onDidChangeTextDocument listener...');
      const disposable = vscode.workspace.onDidChangeTextDocument((e) => {
        const changeCount = e.contentChanges.length;
        let totalChars = 0;
        for (const change of e.contentChanges) {
          totalChars += Math.abs((change.text || '').length - change.rangeLength);
        }

        // バッファに記録
        this._editBuffer.push({
          timestamp: Date.now(),
          uri: e.document.uri.toString(),
          changeCount,
          totalChars,
        });

        // バッファが大きくなりすぎないように制限
        if (this._editBuffer.length > 100) {
          this._editBuffer = this._editBuffer.slice(-50);
        }

        // 1秒間隔でのバッファリング分析
        const now = Date.now();
        const recentEdits = this._editBuffer.filter(entry => now - entry.timestamp < 1000);
        const recentTotalChars = recentEdits.reduce((sum, entry) => sum + entry.totalChars, 0);

        // 大量の変更があった場合（Copilot 生成の可能性）
        if (recentTotalChars > 100) {
          console.log('[Phase0] [Approach 3] High-volume edit detected (possible Copilot activity):',
            recentTotalChars, 'chars in', recentEdits.length, 'changes');
        } else if (changeCount > 0) {
          // 通常のログ（デバッグ時のみコメント解除）
          // console.log('[Phase0] [Approach 3] Document changed:', e.document.uri.toString(),
          //   'changes:', changeCount, 'charsDelta:', totalChars);
        }
      });
      this._disposables.push(disposable);
      console.log('[Phase0] [Approach 3] onDidChangeTextDocument listener registered');
    } catch (err) {
      console.log('[Phase0] [Approach 3] Failed to register:', String(err));
    }
  }

  // ================================================================
  // Approach 4 (T011): InlineCompletionItemProvider で補完トリガーを監視
  // ================================================================
  private _approach4_inlineCompletion(): void {
    try {
      console.log('[Phase0] [Approach 4] Registering InlineCompletionItemProvider...');
      const provider = vscode.languages.registerInlineCompletionItemProvider(
        { pattern: '**' },
        {
          provideInlineCompletionItems(
            document: vscode.TextDocument,
            position: vscode.Position,
            context: vscode.InlineCompletionContext,
            _token: vscode.CancellationToken
          ): vscode.InlineCompletionItem[] | undefined {
            const triggerKind = context.triggerKind === vscode.InlineCompletionTriggerKind.Automatic ? 'Automatic' : 'Invoke';
            console.log('[Phase0] [Approach 4] Inline completion triggered - kind:', triggerKind,
              'file:', document.uri.toString().split('/').pop(),
              'line:', position.line + 1);

            // NOTE: 実際の補完は提供しない（調査目的の監視のみ）
            return undefined;
          }
        }
      );
      this._disposables.push(provider);
      console.log('[Phase0] [Approach 4] InlineCompletionItemProvider registered');
    } catch (err) {
      console.log('[Phase0] [Approach 4] Failed to register:', String(err));
    }
  }

  // ================================================================
  // Approach 5 (T012): VS Code タスクイベントの監視
  // ================================================================
  private _approach5_taskEvents(): void {
    try {
      console.log('[Phase0] [Approach 5] Registering task event listeners...');

      const startDisposable = vscode.tasks.onDidStartTask((e) => {
        console.log('[Phase0] [Approach 5] Task STARTED:',
          'execution:', e.execution.task.name,
          'source:', e.execution.task.source);
      });
      this._disposables.push(startDisposable);

      const endDisposable = vscode.tasks.onDidEndTask((e) => {
        console.log('[Phase0] [Approach 5] Task ENDED:',
          'execution:', e.execution.task.name);
      });
      this._disposables.push(endDisposable);

      // Process task events (if any task is already running)
      const processDisposable = vscode.tasks.onDidStartTaskProcess((e) => {
        console.log('[Phase0] [Approach 5] Task process STARTED:',
          'execution:', e.execution.task.name, 'processId:', e.processId);
      });
      this._disposables.push(processDisposable);

      const processEndDisposable = vscode.tasks.onDidEndTaskProcess((e) => {
        console.log('[Phase0] [Approach 5] Task process ENDED:',
          'execution:', e.execution.task.name, 'exitCode:', e.exitCode);
      });
      this._disposables.push(processEndDisposable);

      console.log('[Phase0] [Approach 5] Task event listeners registered');
    } catch (err) {
      console.log('[Phase0] [Approach 5] Failed to register:', String(err));
    }
  }

  // ================================================================
  // Approach 6 (T013, optional): vscode.lm.getAccessInformation
  // ================================================================
  private async _approach6_getAccessInformation(): Promise<void> {
    try {
      console.log('[Phase0] [Approach 6] Checking model access...');
      const models = await vscode.lm.selectChatModels({ vendor: 'copilot' });
      for (const model of models) {
        console.log('[Phase0] [Approach 6] Model:', model.id, 'is available for use');
        // Note: getAccessInformation is not available in stable @types/vscode 1.125.0
        // Will be re-evaluated in Phase 1 with proposed API support
      }
      console.log('[Phase0] [Approach 6] Model access check complete');
    } catch (err) {
      console.log('[Phase0] [Approach 6] Model access check not available:', String(err));
    }
  }

  dispose(): void {
    this._disposables.forEach(d => d.dispose());
    this._disposables = [];
    this._editBuffer = [];
  }
}

interface EditBufferEntry {
  timestamp: number;
  uri: string;
  changeCount: number;
  totalChars: number;
}
