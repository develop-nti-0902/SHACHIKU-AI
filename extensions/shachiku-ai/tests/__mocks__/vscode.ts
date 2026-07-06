/**
 * __mocks__/vscode.ts — vitest 用の vscode モック
 *
 * InferenceEngine, panel 等の単体テストで使用する最小限のモック
 */

// Event emitter utility
class EventEmitter<T> {
  private _listeners: Array<(e: T) => void> = [];

  event(listener: (e: T) => void): { dispose: () => void } {
    this._listeners.push(listener);
    return {
      dispose: () => {
        const idx = this._listeners.indexOf(listener);
        if (idx >= 0) this._listeners.splice(idx, 1);
      },
    };
  }

  fire(e: T): void {
    for (const listener of this._listeners) {
      try { listener(e); } catch { /* ignore */ }
    }
  }
}

// Mock InlineCompletionTriggerKind
export const InlineCompletionTriggerKind = {
  Automatic: 0 as const,
  Invoke: 1 as const,
};

// Mock types
export interface InlineCompletionContext {
  triggerKind: number;
}

export interface InlineCompletionItem {
  insertText: string;
}

export interface Position {
  line: number;
  character: number;
}

export interface TextDocument {
  uri: { toString(): string };
  getText(): string;
}

export interface CancellationToken {
  isCancellationRequested: boolean;
}

// Mock LanguageModelChatMessage
export class LanguageModelChatMessage {
  static User(content: string) {
    return { role: 'user', content };
  }
}

// Mock ThemeIcon
export class ThemeIcon {
  constructor(public id: string) {}
}

// Mock Uri
export const Uri = {
  joinPath(base: unknown, ...pathSegments: string[]) {
    return { path: pathSegments.join('/') };
  },
};

// Mock workspace
const _onDidChangeTextDocument = new EventEmitter<{
  document: { uri: { toString(): string } };
  contentChanges: Array<{ text: string; rangeLength: number }>;
}>();

const _onDidChangeConfiguration = new EventEmitter<{ affectsConfiguration: (section: string) => boolean }>();

export const workspace = {
  onDidChangeTextDocument: _onDidChangeTextDocument.event.bind(_onDidChangeTextDocument),
  onDidChangeConfiguration: _onDidChangeConfiguration.event.bind(_onDidChangeConfiguration),
  getConfiguration(_section?: string) {
    return {
      get<T>(_key: string, defaultValue: T): T {
        return defaultValue;
      },
      inspect<T>(_key: string): { globalValue?: T; workspaceValue?: T; workspaceFolderValue?: T } | undefined {
        return undefined;
      },
      update(_key: string, _value: unknown, _target?: unknown): Thenable<void> {
        return Promise.resolve();
      },
    };
  },

  // For triggering test events
  _fireTextDocumentChange(e: {
    document: { uri: { toString(): string } };
    contentChanges: Array<{ text: string; rangeLength: number }>;
  }) {
    _onDidChangeTextDocument.fire(e);
  },
};

// Mock tasks
const _onDidStartTask = new EventEmitter<{ execution: { task: { name: string; source: string } } }>();
const _onDidEndTask = new EventEmitter<{ execution: { task: { name: string } } }>();

// Task Process events (T028)
const _onDidStartTaskProcess = new EventEmitter<{ execution: { task: { name: string; detail?: string } }; exitCode?: number }>();
const _onDidEndTaskProcess = new EventEmitter<{ execution: { task: { name: string; detail?: string } }; exitCode?: number }>();

export const tasks = {
  onDidStartTask: _onDidStartTask.event.bind(_onDidStartTask),
  onDidEndTask: _onDidEndTask.event.bind(_onDidEndTask),
  onDidStartTaskProcess: _onDidStartTaskProcess.event.bind(_onDidStartTaskProcess),
  onDidEndTaskProcess: _onDidEndTaskProcess.event.bind(_onDidEndTaskProcess),
};

// Mock lm
const _onDidChangeChatModels = new EventEmitter<void>();

export const lm = {
  selectChatModels(_selector: { vendor?: string }): Promise<Array<{ id: string; vendor: string; name: string; maxInputTokens: number; family: string }>> {
    return Promise.resolve([]);
  },
  onDidChangeChatModels: _onDidChangeChatModels.event.bind(_onDidChangeChatModels),
};

// Mock languages
export const languages = {
  registerInlineCompletionItemProvider(
    _selector: unknown,
    _provider: {
      provideInlineCompletionItems(
        document: TextDocument,
        position: Position,
        context: InlineCompletionContext,
        token: CancellationToken
      ): InlineCompletionItem[] | undefined;
    }
  ): { dispose(): void } {
    return { dispose() {} };
  },
};

// Mock chat
export const chat = {
  createChatParticipant(
    _id: string,
    _handler: (request: unknown, context: unknown, stream: unknown, token: unknown) => Promise<void>
  ): { dispose(): void; iconPath?: unknown } {
    return { dispose() {} };
  },
};

// Mock window
export const window = {
  createWebviewPanel(
    _viewType: string,
    _title: string,
    _showOptions: unknown,
    _options?: unknown
  ): unknown {
    return undefined;
  },
};

// Mock commands
export const commands = {
  registerCommand(_command: string, _callback: (...args: unknown[]) => unknown): { dispose(): void } {
    return { dispose() {} };
  },
};

// Mock env
export const env = {};

// Mock ExtensionContext
export interface ExtensionContext {
  subscriptions: Array<{ dispose(): void }>;
  globalState: {
    get<T>(key: string, defaultValue?: T): T | undefined;
    update(key: string, value: unknown): Thenable<void>;
  };
  extensionUri: unknown;
}

// Mock Disposable
export interface Disposable {
  dispose(): void;
}

// Mock Event
export interface Event<T> {
  (listener: (e: T) => void): Disposable;
}

// Mock ViewColumn
export const ViewColumn = {
  Beside: -2,
};

// Mock ConfigurationTarget
export const ConfigurationTarget = {
  Global: 1,
};

// For tests that need lm.selectChatModels to return models
export function _setMockChatModels(models: Array<{ id: string; vendor: string; name: string; maxInputTokens: number; family: string }>): void {
  (lm as any).selectChatModels = () => Promise.resolve(models);
}
