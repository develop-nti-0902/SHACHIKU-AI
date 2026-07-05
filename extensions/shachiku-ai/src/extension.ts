import * as vscode from 'vscode';
import { PanelManager } from './panel';
import { StatusProvider } from './statusProvider';

let panelManager: PanelManager | undefined;
let statusProvider: StatusProvider | undefined;

export function activate(context: vscode.ExtensionContext): void {
  console.log('[社畜AI] Activating extension...');

  // Initialize the WebView panel manager
  panelManager = new PanelManager(context);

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
