import * as vscode from 'vscode';
import { PanelManager } from './panel';
import { InferenceEngine } from './inferenceEngine';
import { generateName } from './nameGenerator';

let panelManager: PanelManager | undefined;
let inferenceEngine: InferenceEngine | undefined;

// タイムアウト管理（T025）
let workingStartTime: number = 0;
let idleStartTime: number = Date.now();
let coffeeBreakInserted: boolean = false;
let overtimeInserted: boolean = false;
const COFFEE_BREAK_TIMEOUT = 30_000;  // 30 秒
const OVERTIME_TIMEOUT = 120_000;     // 2 分
const COMMUTING_OUT_TIMEOUT = 600_000; // 10 分
let timeoutCheckInterval: ReturnType<typeof setInterval> | null = null;

export function activate(context: vscode.ExtensionContext): void {
  console.log('[社畜AI] Activating extension...');

  // Check for reduced motion preference (accessibility)
  const reducedMotion = checkReducedMotion();
  if (reducedMotion) {
    console.log('[社畜AI] Reduced motion mode enabled (accessibility)');
  }

  // Initialize name on first run (FR-303)
  initializeCharacterName(context);

  // Initialize the inference engine
  inferenceEngine = new InferenceEngine();
  inferenceEngine.initialize().catch(err => {
    console.error('[社畜AI] InferenceEngine initialization error:', err);
  });

  // Initialize the WebView panel manager
  panelManager = new PanelManager(context, reducedMotion);

  // Connect InferenceEngine → PanelManager
  inferenceEngine.onStateChange((state) => {
    const animState = mapCopilotStatusToAnimation(state.estimatedStatus);
    panelManager?.postMessage('setAnimationState', { state: animState });

    // 状態テキストの更新 (FR-108)
    const statusText = getStatusText(state.estimatedStatus, state.confidence);
    panelManager?.postMessage('setStateText', { text: statusText, confidence: state.confidence });

    // タイムアウト管理の更新
    if (state.estimatedStatus === 'working') {
      if (workingStartTime === 0) {
        workingStartTime = Date.now();
        coffeeBreakInserted = false;
        overtimeInserted = false;
      }
    } else {
      workingStartTime = 0;
      coffeeBreakInserted = false;
      overtimeInserted = false;
    }

    if (state.estimatedStatus === 'idle') {
      idleStartTime = Date.now();
    }
  });

  // タイムアウト監視（T025: 30s→coffee_break, 120s→overtime, 10min→commuting_out）
  timeoutCheckInterval = setInterval(() => {
    const now = Date.now();

    // working 継続 → coffee_break / overtime
    if (workingStartTime > 0 && panelManager) {
      const workingDuration = now - workingStartTime;
      if (workingDuration > OVERTIME_TIMEOUT && !overtimeInserted) {
        panelManager.postMessage('setAnimationState', { state: 'overtime' });
        panelManager.postMessage('setStateText', { text: '残業中…' });
        overtimeInserted = true;
        coffeeBreakInserted = true; // skip coffee_break
        console.log('[社畜AI] Overtime timeout (120s)');
      } else if (workingDuration > COFFEE_BREAK_TIMEOUT && !coffeeBreakInserted && !overtimeInserted) {
        panelManager.postMessage('setAnimationState', { state: 'coffee_break' });
        panelManager.postMessage('setStateText', { text: 'ひと休み…' });
        coffeeBreakInserted = true;
        console.log('[社畜AI] Coffee break timeout (30s)');
        // 1 サイクル後 working に復帰
        setTimeout(() => {
          if (workingStartTime > 0 && panelManager) {
            panelManager.postMessage('setAnimationState', { state: 'working' });
            panelManager.postMessage('setStateText', { text: 'コーディング中…' });
          }
        }, 3000);
      }
    }

    // idle 継続 → commuting_out
    if (workingStartTime === 0 && panelManager) {
      const idleDuration = now - idleStartTime;
      if (idleDuration > COMMUTING_OUT_TIMEOUT) {
        panelManager.postMessage('setAnimationState', { state: 'commuting_out' });
        panelManager.postMessage('setStateText', { text: 'お疲れ様でした' });
        idleStartTime = now; // 連続発火防止
        console.log('[社畜AI] Commuting out timeout (10min)');
      }
    }
  }, 5000); // 5 秒ごとにチェック

  // Register commands
  const showPanelCommand = vscode.commands.registerCommand('shachiku-ai.showPanel', () => {
    panelManager?.show();
  });

  const hidePanelCommand = vscode.commands.registerCommand('shachiku-ai.hidePanel', () => {
    panelManager?.hide();
  });

  const togglePanelCommand = vscode.commands.registerCommand('shachiku-ai.togglePanel', () => {
    panelManager?.toggle();
  });

  context.subscriptions.push(showPanelCommand, hidePanelCommand, togglePanelCommand);

  // T026: ChatParticipant Track 1 UX — Status bar icon
  const statusBarItem = vscode.window.createStatusBarItem(
    'shachiku-ai.status',
    vscode.StatusBarAlignment.Right,
    100 // priority: right side, near other icons
  );
  statusBarItem.name = '社畜AI';
  statusBarItem.text = '$(person) 社畜AI';
  statusBarItem.tooltip = new vscode.MarkdownString(
    '**社畜AI** — オフィスで働くキャラクター\n\n' +
    'チャットで `@shachiku-ai.monitor` と入力して呼び出せます。\n' +
    'クリックでパネルを表示/非表示'
  );
  statusBarItem.command = 'shachiku-ai.togglePanel';
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  // T026: @shachiku-ai.monitor 挿入コマンド
  const insertMentionCommand = vscode.commands.registerCommand('shachiku-ai.insertMention', () => {
    // Chat input に @shachiku-ai.monitor を挿入
    vscode.env.clipboard.writeText('@shachiku-ai.monitor').then(() => {
      vscode.commands.executeCommand('cursorLeft').then(() => {
        vscode.commands.executeCommand('editor.action.clipboardPasteAction');
      });
    });
  });
  context.subscriptions.push(insertMentionCommand);

  // T038: 初回起動時の @mention 案内通知
  const mentionNotified = context.globalState.get<boolean>('mentionNotified', false);
  if (!mentionNotified) {
    // 少し遅延してから通知（起動完了後）
    setTimeout(() => {
      vscode.window.showInformationMessage(
        '社畜AI: チャットで「@shachiku-ai.monitor」と入力すると状態が連動します！',
        '了解'
      ).then(() => {
        context.globalState.update('mentionNotified', true);
      });
    }, 5000);
  }

  // Show panel on startup if configured
  const visible = vscode.workspace.getConfiguration('shachiku-ai').get<boolean>('panelVisible', true);
  if (visible) {
    panelManager.show();
    // Send initial animation state: commuting_in → (auto-return to idle after 1500ms)
    setTimeout(() => {
      panelManager?.postMessage('setAnimationState', { state: 'commuting_in' });
      panelManager?.postMessage('setStateText', { text: '出勤しました' });
    }, 300);
  }

  context.subscriptions.push({ dispose: () => deactivate() });

  console.log('[社畜AI] Extension activated successfully');
}

export function deactivate(): void {
  console.log('[社畜AI] Deactivating extension...');

  // Clear timeout check interval
  if (timeoutCheckInterval) {
    clearInterval(timeoutCheckInterval);
    timeoutCheckInterval = null;
  }

  // Dispose inference engine
  if (inferenceEngine) {
    inferenceEngine.dispose();
    inferenceEngine = undefined;
  }

  // Dispose panel manager
  if (panelManager) {
    panelManager.dispose();
    panelManager = undefined;
  }

  console.log('[社畜AI] Extension deactivated');
}

/**
 * Check if VS Code's reduced motion accessibility setting is enabled.
 * Falls back to false if the API is not available.
 */
function checkReducedMotion(): boolean {
  try {
    // Try accessing reducedMotion API if available (VS Code 1.127+)
    const env = vscode.env as { reducedMotion?: boolean };
    if (typeof env.reducedMotion === 'boolean') {
      return env.reducedMotion;
    }
  } catch {
    // API not available, ignore
  }
  return false;
}

/**
 * Initialize character name on first run (FR-303)
 * Only sets the name if it has never been initialized before
 */
function initializeCharacterName(context: vscode.ExtensionContext): void {
  const nameInitialized = context.globalState.get<boolean>('nameInitialized', false);
  if (nameInitialized) {
    return; // Already initialized, don't overwrite user's custom name
  }

  const config = vscode.workspace.getConfiguration('shachiku-ai');
  const inspect = config.inspect<string>('characterName');

  // Only set default if no user value exists
  if (!inspect?.globalValue && !inspect?.workspaceValue && !inspect?.workspaceFolderValue) {
    const name = generateName();
    config.update('characterName', name, vscode.ConfigurationTarget.Global)
      .then(() => {
        console.log('[社畜AI] Default character name set:', name);
        context.globalState.update('nameInitialized', true);
      });
  } else {
    // Even if user hasn't manually set, mark as initialized
    context.globalState.update('nameInitialized', true);
  }
}

/**
 * Map InferenceEngine's CopilotStatus to AnimationState
 */
function mapCopilotStatusToAnimation(status: string): string {
  switch (status) {
    case 'working':  return 'working';
    case 'complete': return 'celebrating';
    case 'error':    return 'error';
    case 'idle':
    default:         return 'idle';
  }
}

/**
 * Get human-readable status text for the current CopilotStatus (FR-108)
 */
function getStatusText(status: string, confidence: number): string {
  const baseText = (() => {
    switch (status) {
      case 'idle':     return '待機中';
      case 'working':  return 'コーディング中…';
      case 'complete': return 'タスク完了！';
      case 'error':    return 'エラー対応中…';
      default:         return '待機中';
    }
  })();

  // Append confidence if debug logging enabled
  // (confidence display is handled in the WebView when debugLogging is on)
  void confidence;
  return baseText;
}
