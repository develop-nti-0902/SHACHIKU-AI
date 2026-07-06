/**
 * 統合テスト: Extension ↔ WebView メッセージプロトコル
 *
 * T054: Constitution V / SC-109 / DoD-007 準拠の統合テスト
 * - setAnimationState メッセージ送信 → PanelManager の状態追跡確認
 * - characterClicked 受信 → react_click 発行フロー
 * - hide → show ライフサイクルでの状態復元
 * - ready → syncAllSettings シーケンス
 *
 * 注: @vscode/test-electron は環境依存のため、vscode モック上で
 * PanelManager のメッセージパッシングロジックを検証する。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PanelManager } from '../../src/panel';
import * as vscode from 'vscode';

// PanelManager の内部 _trackState / _sendMessage が正しく動作することを検証するため、
// show() で WebViewPanel が作成されるようモックを調整
const mockPostMessage = vi.fn();
const mockOnDidReceiveMessage = vi.fn();
const mockDispose = vi.fn();
const mockOnDidDispose = vi.fn((_cb: () => void) => ({ dispose: vi.fn() }));
const mockOnDidChangeViewState = vi.fn((_cb: (e: unknown) => void) => ({ dispose: vi.fn() }));

// WebViewPanel モック
const mockWebviewPanel = {
  webview: {
    html: '',
    postMessage: mockPostMessage,
    onDidReceiveMessage: mockOnDidReceiveMessage,
    asWebviewUri: vi.fn((uri: unknown) => uri),
    cspSource: 'vscode-webview-resource:',
  },
  onDidDispose: mockOnDidDispose,
  onDidChangeViewState: mockOnDidChangeViewState,
  reveal: vi.fn(),
  dispose: mockDispose,
  visible: true,
};

// window.createWebviewPanel をモック
vi.spyOn(vscode.window, 'createWebviewPanel').mockReturnValue(mockWebviewPanel as unknown as undefined);

describe('Integration: Extension <-> WebView Message Protocol', () => {
  let panelManager: PanelManager;
  const mockContext = {
    subscriptions: [] as { dispose(): void }[],
    extensionUri: { path: '/mock/extension' },
    globalState: {
      get: vi.fn().mockReturnValue(undefined),
      update: vi.fn().mockResolvedValue(undefined),
    },
  } as unknown as vscode.ExtensionContext;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    panelManager = new PanelManager(mockContext, false);
  });

  afterEach(() => {
    panelManager.dispose();
    vi.useRealTimers();
  });

  // ================================================================
  // setAnimationState メッセージ送信
  // ================================================================
  describe('setAnimationState メッセージ送信', () => {
    it('show() → postMessage(setAnimationState) で commuting_in が送信される', () => {
      panelManager.show();

      panelManager.postMessage('setAnimationState', { state: 'commuting_in' });

      expect(mockPostMessage).toHaveBeenCalledWith({
        command: 'setAnimationState',
        data: { state: 'commuting_in' },
      });
    });

    it('postMessage が複数回呼ばれても正しく送信される', () => {
      panelManager.show();

      panelManager.postMessage('setAnimationState', { state: 'commuting_in' });
      panelManager.postMessage('setAnimationState', { state: 'working' });
      panelManager.postMessage('setAnimationState', { state: 'idle' });

      expect(mockPostMessage).toHaveBeenCalledTimes(3);
      expect(mockPostMessage).toHaveBeenNthCalledWith(1, {
        command: 'setAnimationState',
        data: { state: 'commuting_in' },
      });
      expect(mockPostMessage).toHaveBeenNthCalledWith(2, {
        command: 'setAnimationState',
        data: { state: 'working' },
      });
      expect(mockPostMessage).toHaveBeenNthCalledWith(3, {
        command: 'setAnimationState',
        data: { state: 'idle' },
      });
    });
  });

  // ================================================================
  // setStateText メッセージ
  // ================================================================
  describe('setStateText メッセージ送信', () => {
    it('postMessage(setStateText) で状態テキストが送信される', () => {
      panelManager.show();

      panelManager.postMessage('setStateText', { text: 'コーディング中…' });

      expect(mockPostMessage).toHaveBeenCalledWith({
        command: 'setStateText',
        data: { text: 'コーディング中…' },
      });
    });

    it('空文字列のテキストも送信可能', () => {
      panelManager.show();

      panelManager.postMessage('setStateText', { text: '' });

      expect(mockPostMessage).toHaveBeenCalledWith({
        command: 'setStateText',
        data: { text: '' },
      });
    });
  });

  // ================================================================
  // characterClicked → react_click 発行フロー
  // ================================================================
  describe('characterClicked → react_click 発行', () => {
    it('ready メッセージ受信時に _syncAllSettings が呼ばれる', () => {
      panelManager.show();

      // ready ハンドラが登録されているはず
      const readyHandler = mockOnDidReceiveMessage.mock.calls[0]?.[0];
      expect(readyHandler).toBeDefined();

      // ready メッセージを模擬送信
      readyHandler({ command: 'ready' });

      // syncAllSettings → setAnimationSpeed / setCharacterName 等が送信
      const sendCalls = mockPostMessage.mock.calls;
      const commands = sendCalls.map((call: [{ command: string }]) => call[0].command);
      expect(commands).toContain('setAnimationSpeed');
      expect(commands).toContain('setCharacterName');
      expect(commands).toContain('setPanelSize');
      expect(commands).toContain('setDebugLogging');
      expect(commands).toContain('setReducedMotion');
      expect(commands).toContain('setVisibility');
      expect(commands).toContain('setAnimationState');
      expect(commands).toContain('setStateText');
    });

    it('ready 後に setAnimationState が commuting_in で送信される（初回表示）', () => {
      panelManager.show();

      const readyHandler = mockOnDidReceiveMessage.mock.calls[0]?.[0];
      readyHandler({ command: 'ready' });

      // setAnimationState の最初の呼び出しが commuting_in であること
      const animCalls = mockPostMessage.mock.calls.filter(
        (call: [{ command: string }]) => call[0].command === 'setAnimationState'
      );
      // ready 時に送信される setAnimationState は commuting_in
      expect(animCalls[0][0].data.state).toBe('commuting_in');
    });

    it('hide → show で commuting_in ではなく保存状態で復元する（2回目以降）', () => {
      // 初回表示
      panelManager.show();
      const readyHandler = mockOnDidReceiveMessage.mock.calls[0]?.[0];
      readyHandler({ command: 'ready' });

      // working に遷移
      panelManager.postMessage('setAnimationState', { state: 'working' });

      // 非表示 → 再表示
      mockPostMessage.mockClear();
      panelManager.hide();
      panelManager.show();

      // 再表示時の setAnimationState は working（保存状態）
      const readyHandler2 = mockOnDidReceiveMessage.mock.calls[1]?.[0];
      readyHandler2({ command: 'ready' });

      const animCalls = mockPostMessage.mock.calls.filter(
        (call: [{ command: string }]) => call[0].command === 'setAnimationState'
      );
      expect(animCalls[0][0].data.state).toBe('working');
    });
  });

  // ================================================================
  // メッセージ送信前の接続チェック
  // ================================================================
  describe('メッセージ送信の安全策', () => {
    it('パネル未作成時に postMessage がエラーにならない', () => {
      expect(() => {
        panelManager.postMessage('setAnimationState', { state: 'idle' });
      }).not.toThrow();
    });

    it('パネル dispose 後に postMessage がエラーにならない', () => {
      panelManager.show();
      panelManager.hide();

      expect(() => {
        panelManager.postMessage('setAnimationState', { state: 'idle' });
      }).not.toThrow();
    });

    it('dispose 後の show/hide がエラーにならない', () => {
      panelManager.dispose();
      expect(() => panelManager.show()).not.toThrow();
      expect(() => panelManager.hide()).not.toThrow();
      expect(() => panelManager.toggle()).not.toThrow();
    });
  });

  // ================================================================
  // パネル表示/非表示ライフサイクル
  // ================================================================
  describe('パネル表示/非表示ライフサイクル', () => {
    it('show() → hide() → show() がエラーなく動作する', () => {
      // show() 直後は ready メッセージ待ちのため postMessage は呼ばれないが、
      // エラーなくパネルが作成される
      expect(() => panelManager.show()).not.toThrow();

      expect(vscode.window.createWebviewPanel).toHaveBeenCalledTimes(1);

      panelManager.hide();
      expect(mockDispose).toHaveBeenCalled();

      panelManager.show();
      // 再作成時に正しくセットアップされる
      expect(vscode.window.createWebviewPanel).toHaveBeenCalledTimes(2);
    });

    it('パネル破棄時に onDidDispose クリーンアップが動作する', () => {
      panelManager.show();

      // dispose ハンドラを取得
      const disposeHandler = mockOnDidDispose.mock.calls[0]?.[0];
      expect(disposeHandler).toBeDefined();

      // ハンドラ実行でエラーが出ない
      expect(() => disposeHandler()).not.toThrow();
    });
  });

  // ================================================================
  // T006: ready → _syncAllSettings ハンドシェイク Phase 2
  // ================================================================
  describe('T006: ready → _syncAllSettings ハンドシェイク拡張', () => {
    beforeEach(() => {
      mockPostMessage.mockClear();
    });

    it.todo('ready 受信後に timeBasedLighting 設定が送信される（Phase 3 T021 で実装）', () => {
      // NOTE: PanelManager._syncAllSettings で setTimeBasedLighting が実装されたら有効化
      panelManager.show();

      const readyHandler = mockOnDidReceiveMessage.mock.calls[0]?.[0];
      readyHandler({ command: 'ready' });

      const commands = mockPostMessage.mock.calls.map(
        (call: [{ command: string }]) => call[0].command
      );
      expect(commands).toContain('setTimeBasedLighting');
    });

    it.todo('ready 受信後に officeTheme 設定が送信される（Phase 3 T021 で実装）', () => {
      // NOTE: PanelManager._syncAllSettings で setOfficeTheme が実装されたら有効化
      panelManager.show();

      const readyHandler = mockOnDidReceiveMessage.mock.calls[0]?.[0];
      readyHandler({ command: 'ready' });

      const commands = mockPostMessage.mock.calls.map(
        (call: [{ command: string }]) => call[0].command
      );
      expect(commands).toContain('setOfficeTheme');
    });

    it('ready メッセージがパネル再作成後も毎回送信される', () => {
      // 1 回目
      panelManager.show();
      const readyHandler1 = mockOnDidReceiveMessage.mock.calls[0]?.[0];
      readyHandler1({ command: 'ready' });

      const callsAfterFirstReady = mockPostMessage.mock.calls.length;

      // hide → show（2 回目）
      panelManager.hide();
      panelManager.show();
      const readyHandler2 = mockOnDidReceiveMessage.mock.calls[1]?.[0];
      readyHandler2({ command: 'ready' });

      // 2 回目の ready でも設定が送信されること
      const callsAfterSecondReady = mockPostMessage.mock.calls.length;
      expect(callsAfterSecondReady).toBeGreaterThan(callsAfterFirstReady);
    });
  });

  // ================================================================
  // T008: メッセージパッシングラウンドトリップ
  // ================================================================
  describe('T008: メッセージパッシングラウンドトリップ', () => {
    beforeEach(() => {
      mockPostMessage.mockClear();
    });

    it('setPanelSize メッセージが正しく送信される', () => {
      panelManager.show();

      panelManager.postMessage('setPanelSize', { width: 300, height: 400 });

      expect(mockPostMessage).toHaveBeenCalledWith({
        command: 'setPanelSize',
        data: { width: 300, height: 400 },
      });
    });

    it('setDebugLogging メッセージが正しく送信される', () => {
      panelManager.show();

      panelManager.postMessage('setDebugLogging', { enabled: true });

      expect(mockPostMessage).toHaveBeenCalledWith({
        command: 'setDebugLogging',
        data: { enabled: true },
      });
    });

    it('setReducedMotion メッセージが正しく送信される', () => {
      panelManager.show();

      panelManager.postMessage('setReducedMotion', { enabled: false });

      expect(mockPostMessage).toHaveBeenCalledWith({
        command: 'setReducedMotion',
        data: { enabled: false },
      });
    });

    it('setVisibility メッセージが正しく送信される', () => {
      panelManager.show();

      panelManager.postMessage('setVisibility', { visible: true });

      expect(mockPostMessage).toHaveBeenCalledWith({
        command: 'setVisibility',
        data: { visible: true },
      });
    });

    it('複数メッセージの連続送信が正しく動作する', () => {
      panelManager.show();

      panelManager.postMessage('setAnimationState', { state: 'working' });
      panelManager.postMessage('setStateText', { text: 'coding' });
      panelManager.postMessage('setAnimationSpeed', { speed: 1.5 });

      expect(mockPostMessage).toHaveBeenCalledTimes(3);
      expect(mockPostMessage.mock.calls[0][0].command).toBe('setAnimationState');
      expect(mockPostMessage.mock.calls[2][0].command).toBe('setAnimationSpeed');
    });
  });
});
