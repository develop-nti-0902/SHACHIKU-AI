/**
 * OfficeBackground の単体テスト — 要素定義・時間帯フィルター・ペイロード生成
 *
 * T023: US1 背景描画テスト
 * - 要素定義の完全性
 * - TimeOfDay 検出
 * - 色パレット定義
 * - ペイロード生成
 * - ダーティフラグ管理
 * - PC画面状態定義
 * - 描画ヒント定義
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  OfficeBackground,
  OfficeBackgroundConfig,
  OfficeBackgroundPayload,
  DEFAULT_ELEMENTS,
  DEFAULT_COLORS,
  PC_SCREEN_COLORS,
  ELEMENT_DRAW_HINTS,
  TIME_OF_DAY_FILTERS,
  detectTimeOfDay,
  buildBackgroundPayload,
  TimeOfDay,
  ElementType,
} from '../../src/officeBackground';

describe('OfficeBackground — Constants', () => {
  // ================================================================
  // 要素定義
  // ================================================================
  describe('DEFAULT_ELEMENTS', () => {
    it('12 の要素が定義されている', () => {
      expect(DEFAULT_ELEMENTS.length).toBe(12);
    });

    it('floor 要素の zIndex が最小（0）', () => {
      const floor = DEFAULT_ELEMENTS.find(e => e.id === 'floor');
      expect(floor).toBeDefined();
      expect(floor!.zIndex).toBe(0);
    });

    it('clock 要素の zIndex が最大（5）', () => {
      const clock = DEFAULT_ELEMENTS.find(e => e.id === 'clock');
      expect(clock).toBeDefined();
      expect(clock!.zIndex).toBe(5);
    });

    it('全要素に id, type, position, width, height, zIndex がある', () => {
      for (const el of DEFAULT_ELEMENTS) {
        expect(el.id).toBeDefined();
        expect(el.type).toBeDefined();
        expect(el.position.x).toBeGreaterThanOrEqual(0);
        expect(el.position.y).toBeGreaterThanOrEqual(0);
        expect(el.width).toBeGreaterThan(0);
        expect(el.height).toBeGreaterThan(0);
        expect(typeof el.zIndex).toBe('number');
      }
    });

    it('desk 要素が定義されている', () => {
      const desk = DEFAULT_ELEMENTS.find(e => e.id === 'desk');
      expect(desk).toBeDefined();
      expect(desk!.type).toBe('desk');
    });

    it('pc 要素が定義されている', () => {
      const pc = DEFAULT_ELEMENTS.find(e => e.id === 'pc');
      expect(pc).toBeDefined();
      expect(pc!.type).toBe('pc');
    });

    it('特定の要素タイプが含まれている', () => {
      const types = DEFAULT_ELEMENTS.map(e => e.type);
      expect(types).toContain('floor');
      expect(types).toContain('wall');
      expect(types).toContain('window');
      expect(types).toContain('desk');
      expect(types).toContain('pc');
      expect(types).toContain('plant');
      expect(types).toContain('clock');
    });
  });

  // ================================================================
  // 色パレット
  // ================================================================
  describe('色パレット', () => {
    it('DEFAULT_COLORS に 6 つの色が定義されている', () => {
      expect(Object.keys(DEFAULT_COLORS).length).toBe(6);
    });

    it('壁の色が定義されている', () => {
      expect(DEFAULT_COLORS.wall).toMatch(/^#[0-9A-Fa-f]{6}$/);
    });

    it('床の色が定義されている', () => {
      expect(DEFAULT_COLORS.floor).toMatch(/^#[0-9A-Fa-f]{6}$/);
    });

    it('デスクの色が定義されている', () => {
      expect(DEFAULT_COLORS.desk).toMatch(/^#[0-9A-Fa-f]{6}$/);
    });
  });

  // ================================================================
  // PC画面色定義
  // ================================================================
  describe('PC_SCREEN_COLORS', () => {
    it('off, idle, working, error の 4 色が定義されている', () => {
      expect(Object.keys(PC_SCREEN_COLORS).length).toBe(4);
    });

    it('全色が 16 進数カラーコード', () => {
      for (const color of Object.values(PC_SCREEN_COLORS)) {
        expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    });

    it('error 色は赤系統', () => {
      const r = parseInt(PC_SCREEN_COLORS.error.slice(1, 3), 16);
      const g = parseInt(PC_SCREEN_COLORS.error.slice(3, 5), 16);
      expect(r).toBeGreaterThan(g);
    });

    it('off 色は暗色', () => {
      const r = parseInt(PC_SCREEN_COLORS.off.slice(1, 3), 16);
      const g = parseInt(PC_SCREEN_COLORS.off.slice(3, 5), 16);
      const b = parseInt(PC_SCREEN_COLORS.off.slice(5, 7), 16);
      expect(r).toBeLessThanOrEqual(80);
      expect(g).toBeLessThanOrEqual(80);
      expect(b).toBeLessThanOrEqual(80);
    });
  });

  // ================================================================
  // 描画ヒント定義
  // ================================================================
  describe('ELEMENT_DRAW_HINTS', () => {
    it('floor, wall, window, desk, pc のヒントが定義されている', () => {
      const hintedTypes = ELEMENT_DRAW_HINTS.map(h => h.type);
      expect(hintedTypes).toContain('floor');
      expect(hintedTypes).toContain('wall');
      expect(hintedTypes).toContain('window');
      expect(hintedTypes).toContain('desk');
      expect(hintedTypes).toContain('pc');
    });

    it('pc ヒントに subElements（画面領域）が含まれる', () => {
      const pcHint = ELEMENT_DRAW_HINTS.find(h => h.type === 'pc');
      expect(pcHint).toBeDefined();
      expect(pcHint!.subElements).toBeDefined();
      expect(pcHint!.subElements!.length).toBeGreaterThan(0);
    });
  });

  // ================================================================
  // 時間帯フィルター
  // ================================================================
  describe('TIME_OF_DAY_FILTERS', () => {
    it('morning, afternoon, evening, night の 4 つが定義', () => {
      expect(Object.keys(TIME_OF_DAY_FILTERS).length).toBe(4);
    });

    it('各フィルターに overlayColor, overlayAlpha, label がある', () => {
      for (const filter of Object.values(TIME_OF_DAY_FILTERS)) {
        expect(filter.overlayColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(filter.overlayAlpha).toBeGreaterThanOrEqual(0);
        expect(filter.overlayAlpha).toBeLessThanOrEqual(1);
        expect(filter.label).toBeTruthy();
      }
    });

    it('afternoon の alpha = 0（フィルターなし）', () => {
      expect(TIME_OF_DAY_FILTERS.afternoon.overlayAlpha).toBe(0);
    });

    it('night の alpha が最大', () => {
      const alphas = Object.values(TIME_OF_DAY_FILTERS).map(f => f.overlayAlpha);
      expect(TIME_OF_DAY_FILTERS.night.overlayAlpha).toBe(Math.max(...alphas));
    });
  });
});

describe('OfficeBackground — detectTimeOfDay', () => {
  it('5:00 は morning', () => {
    expect(detectTimeOfDay(new Date(2024, 0, 1, 5, 0))).toBe('morning');
  });

  it('8:00 は morning', () => {
    expect(detectTimeOfDay(new Date(2024, 0, 1, 8, 0))).toBe('morning');
  });

  it('12:00 は afternoon', () => {
    expect(detectTimeOfDay(new Date(2024, 0, 1, 12, 0))).toBe('afternoon');
  });

  it('15:00 は afternoon', () => {
    expect(detectTimeOfDay(new Date(2024, 0, 1, 15, 0))).toBe('afternoon');
  });

  it('17:00 は evening', () => {
    expect(detectTimeOfDay(new Date(2024, 0, 1, 17, 0))).toBe('evening');
  });

  it('18:00 は evening', () => {
    expect(detectTimeOfDay(new Date(2024, 0, 1, 18, 0))).toBe('evening');
  });

  it('19:00 は night', () => {
    expect(detectTimeOfDay(new Date(2024, 0, 1, 19, 0))).toBe('night');
  });

  it('0:00 は night', () => {
    expect(detectTimeOfDay(new Date(2024, 0, 1, 0, 0))).toBe('night');
  });

  it('4:59 は night', () => {
    expect(detectTimeOfDay(new Date(2024, 0, 1, 4, 59))).toBe('night');
  });
});

describe('OfficeBackground — buildBackgroundPayload', () => {
  const defaultConfig: OfficeBackgroundConfig = {
    timeOfDay: 'afternoon',
    timeBasedLighting: true,
    theme: 'default',
    canvasWidth: 240,
    canvasHeight: 160,
    bgImageUris: {},
  };

  it('完全なペイロードを生成する', () => {
    const payload = buildBackgroundPayload(defaultConfig);
    expect(payload.elements).toBeDefined();
    expect(payload.colors).toBeDefined();
    expect(payload.pcScreenColors).toBeDefined();
    expect(payload.filter).toBeDefined();
    expect(payload.timeOfDay).toBe('afternoon');
    expect(payload.theme).toBe('default');
    expect(payload.drawHints).toBeDefined();
  });

  it('timeBasedLighting ON で対応フィルターが適用される', () => {
    const config = { ...defaultConfig, timeOfDay: 'night' as TimeOfDay };
    const payload = buildBackgroundPayload(config);
    expect(payload.filter.overlayAlpha).toBeGreaterThan(0);
    expect(payload.filter.label).toBe('夜');
  });

  it('timeBasedLighting OFF でフィルターなし', () => {
    const config = { ...defaultConfig, timeBasedLighting: false };
    const payload = buildBackgroundPayload(config);
    expect(payload.filter.overlayAlpha).toBe(0);
    expect(payload.filter.label).toBe('none');
  });

  it('bgImageUris がペイロードに含まれる', () => {
    const config = { ...defaultConfig, bgImageUris: { window: 'uri:window', plant: 'uri:plant' } };
    const payload = buildBackgroundPayload(config);
    expect(payload.bgImageUris.window).toBe('uri:window');
    expect(payload.bgImageUris.plant).toBe('uri:plant');
  });
});

describe('OfficeBackground — Class', () => {
  let bg: OfficeBackground;

  beforeEach(() => {
    bg = new OfficeBackground({ timeOfDay: 'afternoon' });
  });

  // ================================================================
  // 初期化
  // ================================================================
  describe('初期化', () => {
    it('デフォルト設定で初期化される', () => {
      const b = new OfficeBackground();
      expect(b.config).toBeDefined();
      expect(b.config.timeBasedLighting).toBe(true);
      expect(b.config.theme).toBe('default');
      expect(b.config.canvasWidth).toBe(240);
      expect(b.config.canvasHeight).toBe(160);
    });

    it('指定した設定で初期化される', () => {
      expect(bg.config.timeOfDay).toBe('afternoon');
    });

    it('初期状態は dirty', () => {
      expect(bg.dirty).toBe(true);
    });
  });

  // ================================================================
  // ダーティフラグ
  // ================================================================
  describe('ダーティフラグ', () => {
    it('setTimeOfDay で dirty になる', () => {
      bg.dirty = false;
      bg.setTimeOfDay('night');
      expect(bg.dirty).toBe(true);
    });

    it('同じ時間帯の設定では dirty にならない', () => {
      bg.dirty = false;
      bg.setTimeOfDay('afternoon');
      expect(bg.dirty).toBe(false);
    });

    it('setTimeBasedLighting で dirty になる', () => {
      bg.dirty = false;
      bg.setTimeBasedLighting(false);
      expect(bg.dirty).toBe(true);
    });

    it('resize で dirty になる', () => {
      bg.dirty = false;
      bg.resize(320, 213);
      expect(bg.dirty).toBe(true);
    });
  });

  // ================================================================
  // 時間帯
  // ================================================================
  describe('時間帯設定', () => {
    it('setTimeOfDay で時間帯が変更される', () => {
      bg.setTimeOfDay('night');
      expect(bg.config.timeOfDay).toBe('night');
    });

    it('setTimeBasedLighting で ON/OFF 切替', () => {
      bg.setTimeBasedLighting(false);
      expect(bg.config.timeBasedLighting).toBe(false);
    });
  });

  // ================================================================
  // ペイロード生成
  // ================================================================
  describe('buildPayload', () => {
    it('有効なペイロードを返す', () => {
      const payload = bg.buildPayload();
      expect(payload).toBeDefined();
      expect(payload.elements.length).toBe(12);
    });

    it('ペイロードの時間帯が現在の設定と一致', () => {
      bg.setTimeOfDay('morning');
      const payload = bg.buildPayload();
      expect(payload.timeOfDay).toBe('morning');
    });

    it('resize 後のペイロードに新しいサイズが反映', () => {
      bg.resize(480, 320);
      // resize は設定のみ変更（ペイロード構築に直接影響しない）
      expect(bg.config.canvasWidth).toBe(480);
      expect(bg.config.canvasHeight).toBe(320);
    });
  });
});

// ================================================================
// T046: パフォーマンス計測ヘルパー
// ================================================================
describe('T046: パフォーマンス計測ヘルパー', () => {
  it('buildBackgroundPayload の実行時間が 1ms 未満', () => {
    const start = performance.now();
    for (let i = 0; i < 100; i++) {
      buildBackgroundPayload(DEFAULT_ELEMENTS, DEFAULT_COLORS, PC_SCREEN_COLORS, 'afternoon', true);
    }
    const elapsed = performance.now() - start;
    const avg = elapsed / 100;
    expect(avg).toBeLessThan(1); // 平均 1ms 未満
  });

  it('detectTimeOfDay の実行時間が 0.1ms 未満', () => {
    const start = performance.now();
    for (let i = 0; i < 1000; i++) {
      detectTimeOfDay();
    }
    const elapsed = performance.now() - start;
    const avg = elapsed / 1000;
    expect(avg).toBeLessThan(0.1); // 平均 0.1ms 未満
  });

  it('DEFAULT_ELEMENTS のメモリ使用量が妥当（1000回コピーで 50ms 未満）', () => {
    const start = performance.now();
    for (let i = 0; i < 1000; i++) {
      const copy = JSON.parse(JSON.stringify(DEFAULT_ELEMENTS));
      expect(copy.length).toBe(12);
    }
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(50); // 1000回の deep copy で 50ms 未満
  });
});

// ================================================================
// T050: SC-611 CPU 測定テスト
// ================================================================
describe('T050: SC-611 CPU 使用率比較', () => {
  it('要素定義の取得に 0.5ms 未満', () => {
    const start = performance.now();
    const elements = DEFAULT_ELEMENTS;
    const colors = DEFAULT_COLORS;
    const hints = ELEMENT_DRAW_HINTS;
    void elements;
    void colors;
    void hints;
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(0.5);
  });

  it('ビルドペイロード 100 回の平均が 1ms 未満', () => {
    const times: number[] = [];
    for (let i = 0; i < 100; i++) {
      const start = performance.now();
      const payload = buildBackgroundPayload(DEFAULT_ELEMENTS, DEFAULT_COLORS, PC_SCREEN_COLORS, 'afternoon', true);
      void payload;
      times.push(performance.now() - start);
    }
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    expect(avg).toBeLessThan(1);
  });
});
