import * as vscode from 'vscode';
import { PanelManager } from './panel';
import { StatusProvider } from './statusProvider';

let panelManager: PanelManager | undefined;
let statusProvider: StatusProvider | undefined;

export function activate(context: vscode.ExtensionContext): void {
  console.log('[社畜AI] Activating extension...');

  // Check for reduced motion preference (accessibility)
  const reducedMotion = checkReducedMotion();
  if (reducedMotion) {
    console.log('[社畜AI] Reduced motion mode enabled (accessibility)');
  }

  // Initialize the WebView panel manager
  panelManager = new PanelManager(context, reducedMotion);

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

  // Show panel on startup if configured
  const visible = vscode.workspace.getConfiguration('shachiku-ai').get<boolean>('panelVisible', true);
  if (visible) {
    panelManager.show();
  }

  // Initialize status provider (Copilot state detection research)
  statusProvider = new StatusProvider();
  statusProvider.initialize().catch(err => {
    console.error('[社畜AI] StatusProvider initialization error:', err);
  });

  context.subscriptions.push({ dispose: () => deactivate() });

  console.log('[社畜AI] Extension activated successfully');
}

export function deactivate(): void {
  console.log('[社畜AI] Deactivating extension...');

  // Dispose status provider
  if (statusProvider) {
    statusProvider.dispose();
    statusProvider = undefined;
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
