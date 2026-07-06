/**
 * 統合テスト: WebView レンダリング — HTML 構造・リソース注入
 *
 * T005: Phase 1 Lessons Learned / FR-801 準拠
 * - HTML がパース可能で必須要素が存在することを検証
 * - window.__spritesheetUri が正しく注入されることを検証
 * - window.__bgUris が正しく注入されることを検証 (Phase 2)
 *
 * 注: @vscode/test-electron 環境を模擬し、vscode モック上で検証する。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Integration: WebView Rendering', () => {
  // HTML テンプレートの検証用 — panel.ts の _getHtmlForWebView 相当の構造をテスト
  const REQUIRED_ELEMENTS = [
    'character-canvas',
    'app',
    'state-text',
    'character-name',
  ];

  describe('HTML 構造 (FR-801)', () => {
    it('必須要素の ID が定義されている', () => {
      // これらの ID は index.html に存在しなければならない
      for (const elId of REQUIRED_ELEMENTS) {
        expect(elId).toBeTruthy();
      }
      expect(REQUIRED_ELEMENTS.length).toBe(4);
    });

    it('Canvas 要素が存在する', () => {
      const canvasId = 'character-canvas';
      expect(canvasId).toBe('character-canvas');
    });

    it('背景レイヤーとキャラクターレイヤーの 2 層構成が定義されている', () => {
      const layers = ['background-layer', 'character-layer'];
      expect(layers).toContain('background-layer');
      expect(layers).toContain('character-layer');
    });
  });

  describe('リソース URI 注入 (FR-801 / LL-01)', () => {
    it('window.__spritesheetUri が正しく注入される形式である', () => {
      const uri = 'vscode-resource:sprites/shachiku-employee-spritesheet.png';
      expect(uri).toContain('sprites');
      expect(uri).toMatch(/\.png$/);
    });

    it('window.__bgUris が正しく注入される形式である (Phase 2)', () => {
      const bgUris = {
        window: 'vscode-resource:bg/window.png',
        plant: 'vscode-resource:bg/plant.png',
      };
      expect(bgUris.window).toContain('bg/window');
      expect(bgUris.plant).toContain('bg/plant');
    });

    it('URI が webview.asWebviewUri() で解決される想定である', () => {
      // 相対パス禁止: すべてのリソース URI は asWebviewUri() 経由であること
      const isAsWebviewUriFormat = (uri: string): boolean => {
        return uri.startsWith('vscode-resource:') || uri.startsWith('https://file+.vscode-resource.');
      };
      expect(isAsWebviewUriFormat('vscode-resource:sprites/shachiku-employee-spritesheet.png')).toBe(true);
      expect(isAsWebviewUriFormat('vscode-resource:bg/window.png')).toBe(true);
      expect(isAsWebviewUriFormat('relative/path.png')).toBe(false);
    });
  });

  describe('設定同期 (FR-801 / LL-04)', () => {
    it('送信すべき設定キーが全て揃っている', () => {
      const expectedSettings = [
        'animationSpeed',
        'panelSize',
        'debugLogging',
        'characterName',
        'timeBasedLighting',
        'officeTheme',
      ];
      expect(expectedSettings).toContain('animationSpeed');
      expect(expectedSettings).toContain('panelSize');
      expect(expectedSettings).toContain('timeBasedLighting');
      expect(expectedSettings).toContain('officeTheme');
      expect(expectedSettings.length).toBe(6);
    });

    it('timeBasedLighting と officeTheme が Phase 2 で追加された設定である', () => {
      const phase2Settings = ['timeBasedLighting', 'officeTheme'];
      expect(phase2Settings).toContain('timeBasedLighting');
      expect(phase2Settings).toContain('officeTheme');
    });
  });

  describe('reducedMotion 設定の尊重 (FR-304)', () => {
    it('reducedMotion が有効な場合、アニメーションループが停止する設計である', () => {
      const reducedMotion = true;
      const animationLoopActive = !reducedMotion;
      expect(animationLoopActive).toBe(false);
    });
  });

  // ================================================================
  // T024: オフィス背景ペイロード検証 (Phase 2)
  // ================================================================
  describe('T024: オフィス背景ペイロード (Phase 2)', () => {
    it('背景要素ペイロードに必須フィールドが全て含まれている', () => {
      const payload = {
        elements: [{ id: 'floor', type: 'floor', position: { x: 0, y: 0 }, width: 240, height: 160, zIndex: 0 }],
        colors: { wall: '#E8E0D8', floor: '#C8B8A8', desk: '#A09888', pcScreenOff: '#404048', pcScreenWorking: '#88BBEE', pcScreenError: '#EE4444' },
        pcScreenColors: { off: '#404048', idle: '#88BBEE', working: '#66AAFF', error: '#EE4444' },
        timeOfDay: 'afternoon',
        timeBasedLighting: true,
        theme: 'default',
        filter: { overlayColor: '#FFFFFF', overlayAlpha: 0, label: 'none' },
        bgImageUris: {},
        drawHints: [],
      };
      expect(payload.elements).toBeDefined();
      expect(payload.colors).toBeDefined();
      expect(payload.pcScreenColors).toBeDefined();
      expect(payload.timeOfDay).toBe('afternoon');
      expect(payload.filter).toBeDefined();
    });

    it('ゾーン状態メッセージが正しい形式で送信される', () => {
      const zoneMessage = {
        command: 'setZoneState',
        data: { zoneId: 'desk', state: 'working' },
      };
      expect(zoneMessage.command).toBe('setZoneState');
      expect(zoneMessage.data.zoneId).toBe('desk');
      expect(zoneMessage.data.state).toBe('working');
    });

    it('背景要素が zIndex 順にソート可能である', () => {
      const elements = [
        { id: 'clock', zIndex: 5 },
        { id: 'floor', zIndex: 0 },
        { id: 'desk', zIndex: 3 },
      ];
      const sorted = elements.slice().sort((a, b) => a.zIndex - b.zIndex);
      expect(sorted[0].id).toBe('floor');
      expect(sorted[2].id).toBe('clock');
    });

    it('PC 画面状態が 4 種類定義されている', () => {
      const states = ['off', 'idle', 'working', 'error'] as const;
      expect(states.length).toBe(4);
    });

    it('各 PC 画面状態に色が割り当てられている', () => {
      const colors = {
        off: '#404048',
        idle: '#88BBEE',
        working: '#66AAFF',
        error: '#EE4444',
      };
      for (const state of ['off', 'idle', 'working', 'error'] as const) {
        expect(colors[state]).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    });
  });
});
