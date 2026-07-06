/**
 * officeBackground.ts — Phase 2: オフィス背景定義
 *
 * 統合 Canvas の背景レイヤーのデータ定義と色パレット管理。
 * 実際の描画ロジックは media/canvas.js (WebView 側) に実装する。
 * 本クラスは Extension Host 上で動作し、WebView に設定データを提供する。
 *
 * FR-601, FR-602, FR-604, FR-606 対応
 */

// === Type Definitions ===

/** 背景要素の種別 */
export type ElementType =
  | 'floor'
  | 'wall'
  | 'window'
  | 'desk'
  | 'pc'
  | 'documents'
  | 'coffee_cup'
  | 'plant'
  | 'water_cooler'
  | 'clock'
  | 'light';

/** PC 画面の表示状態 */
export type PcScreenState = 'off' | 'idle' | 'working' | 'error';

/** 背景構成要素 */
export interface OfficeElement {
  id: string;
  type: ElementType;
  position: { x: number; y: number };
  width: number;
  height: number;
  zIndex: number;
}

/** 時間帯 */
export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

/** オフィステーマ */
export type OfficeTheme = 'default' | 'night' | 'retro';

/** 時間帯ごとの色調フィルター設定 */
export interface TimeOfDayFilter {
  overlayColor: string;
  overlayAlpha: number;
  label: string;
}

/** OfficeBackground シリアライズ可能な設定 */
export interface OfficeBackgroundConfig {
  timeOfDay: TimeOfDay;
  timeBasedLighting: boolean;
  theme: OfficeTheme;
  canvasWidth: number;
  canvasHeight: number;
  bgImageUris: Record<string, string>;
}

/** 色パレット定義 */
export interface ColorPalette {
  wall: string;
  floor: string;
  desk: string;
  pcScreenOff: string;
  pcScreenWorking: string;
  pcScreenError: string;
}

/** PC 画面状態ごとの色定義 */
export interface PcScreenColors {
  off: string;
  idle: string;
  working: string;
  error: string;
}

/** 要素描画ヒント — canvas.js がプログラム描画に使用する */
export interface ElementDrawHint {
  type: ElementType;
  /** 塗りつぶし色 (CSS色指定) */
  fillColor?: string;
  /** 枠線色 */
  strokeColor?: string;
  /** 角丸半径 */
  borderRadius?: number;
  /** サブ要素の描画指示 */
  subElements?: { offsetX: number; offsetY: number; width: number; height: number; color: string }[];
}

/** WebView へ送信する背景定義メッセージデータ */
export interface OfficeBackgroundPayload {
  elements: OfficeElement[];
  colors: ColorPalette;
  pcScreenColors: PcScreenColors;
  timeOfDay: TimeOfDay;
  timeBasedLighting: boolean;
  theme: OfficeTheme;
  filter: TimeOfDayFilter;
  bgImageUris: Record<string, string>;
  drawHints: ElementDrawHint[];
}

// === Constants ===

/** 時間帯フィルター定義 */
export const TIME_OF_DAY_FILTERS: Record<TimeOfDay, TimeOfDayFilter> = {
  morning:  { overlayColor: '#FFF5E6', overlayAlpha: 0.2, label: '朝' },
  afternoon: { overlayColor: '#FFFFFF', overlayAlpha: 0.0, label: '昼' },
  evening:  { overlayColor: '#FFE0B2', overlayAlpha: 0.3, label: '夕方' },
  night:    { overlayColor: '#1A237E', overlayAlpha: 0.4, label: '夜' },
};

/** デフォルト色パレット（昼基準） */
export const DEFAULT_COLORS: ColorPalette = {
  wall: '#E8E0D8',
  floor: '#C8B8A8',
  desk: '#A09888',
  pcScreenOff: '#404048',
  pcScreenWorking: '#88BBEE',
  pcScreenError: '#EE4444',
};

/** PC 画面状態ごとの色 (PcScreenState → 色) */
export const PC_SCREEN_COLORS: PcScreenColors = {
  off: '#404048',
  idle: '#88BBEE',
  working: '#66AAFF',
  error: '#EE4444',
};

/** 要素描画ヒント定義 */
export const ELEMENT_DRAW_HINTS: ElementDrawHint[] = [
  { type: 'floor', fillColor: '#C8B8A8' },
  { type: 'wall', fillColor: '#E8E0D8' },
  { type: 'window', fillColor: '#B8D8F0', strokeColor: '#8A7A6A', borderRadius: 2 },
  { type: 'desk', fillColor: '#A09888', strokeColor: '#887868', borderRadius: 1 },
  {
    type: 'pc', fillColor: '#606068', strokeColor: '#404048', borderRadius: 1,
    subElements: [
      { offsetX: 2, offsetY: 2, width: 26, height: 18, color: '#404048' }, // screen
    ],
  },
  { type: 'documents', fillColor: '#F0F0E8', strokeColor: '#A0A098', borderRadius: 0 },
  { type: 'coffee_cup', fillColor: '#E8E8E8', strokeColor: '#888888', borderRadius: 2 },
  { type: 'plant', fillColor: '#4A8A3A' },
  { type: 'water_cooler', fillColor: '#B0C8E8', strokeColor: '#8090B0', borderRadius: 2 },
  { type: 'clock', fillColor: '#F8F8F0', strokeColor: '#888888', borderRadius: 8 },
  { type: 'light', fillColor: '#FFFFCC' },
];

/** デフォルト背景要素定義 */
export const DEFAULT_ELEMENTS: OfficeElement[] = [
  { id: 'floor',        type: 'floor',        position: { x: 0, y: 100 }, width: 240, height: 60,  zIndex: 0 },
  { id: 'wall',         type: 'wall',         position: { x: 0, y: 0 },   width: 240, height: 100, zIndex: 1 },
  { id: 'window',       type: 'window',       position: { x: 20, y: 20 },  width: 48,  height: 48,  zIndex: 2 },
  { id: 'entrance',     type: 'wall',         position: { x: 0, y: 60 },  width: 16,  height: 50,  zIndex: 2 },
  { id: 'exit',         type: 'wall',         position: { x: 224, y: 60 }, width: 16,  height: 50,  zIndex: 2 },
  { id: 'desk',         type: 'desk',         position: { x: 60, y: 80 },  width: 80,  height: 30,  zIndex: 3 },
  { id: 'water_cooler', type: 'water_cooler', position: { x: 175, y: 70 }, width: 20,  height: 40,  zIndex: 3 },
  { id: 'plant',        type: 'plant',        position: { x: 210, y: 75 }, width: 20,  height: 35,  zIndex: 3 },
  { id: 'pc',           type: 'pc',           position: { x: 70, y: 55 },  width: 30,  height: 28,  zIndex: 4 },
  { id: 'documents',    type: 'documents',    position: { x: 110, y: 82 }, width: 16,  height: 20,  zIndex: 4 },
  { id: 'coffee_cup',   type: 'coffee_cup',   position: { x: 130, y: 88 }, width: 8,   height: 10,  zIndex: 5 },
  { id: 'clock',        type: 'clock',        position: { x: 115, y: 12 }, width: 16,  height: 16,  zIndex: 5 },
];

// === Utilities ===

/**
 * 現在時刻から TimeOfDay を判定する。
 * 拡張機能起動時にのみ呼び出し、長時間の連続稼働中は再計算しない。
 */
export function detectTimeOfDay(now: Date = new Date()): TimeOfDay {
  const h = now.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 19) return 'evening';
  return 'night';
}

/**
 * 背景の全設定データを WebView 送信用にシリアライズする。
 * canvas.js はこのペイロードを受け取って描画を実行する。
 */
export function buildBackgroundPayload(
  config: OfficeBackgroundConfig
): OfficeBackgroundPayload {
  const filter = config.timeBasedLighting
    ? TIME_OF_DAY_FILTERS[config.timeOfDay]
    : { overlayColor: '#FFFFFF', overlayAlpha: 0.0, label: 'none' };

  return {
    elements: DEFAULT_ELEMENTS,
    colors: DEFAULT_COLORS,
    pcScreenColors: PC_SCREEN_COLORS,
    timeOfDay: config.timeOfDay,
    timeBasedLighting: config.timeBasedLighting,
    theme: config.theme,
    filter,
    bgImageUris: config.bgImageUris,
    drawHints: ELEMENT_DRAW_HINTS,
  };
}

// === OfficeBackground Class ===

/**
 * オフィス背景の設定を管理するクラス。
 * 背景要素の定義・時間帯フィルター設定を保持し、WebView に送信する
 * ペイロードを生成する。実際の Canvas 描画は media/canvas.js が行う。
 */
export class OfficeBackground {
  public config: OfficeBackgroundConfig;
  private _dirty = true;

  constructor(config: Partial<OfficeBackgroundConfig> = {}) {
    this.config = {
      timeOfDay: detectTimeOfDay(),
      timeBasedLighting: true,
      theme: 'default',
      canvasWidth: 240,
      canvasHeight: 160,
      bgImageUris: {},
      ...config,
    };
  }

  /** ダーティフラグ（背景に変更があったか） */
  get dirty(): boolean { return this._dirty; }
  set dirty(v: boolean) { this._dirty = v; }

  /** 時間帯を更新し、ダーティフラグを立てる */
  setTimeOfDay(tod: TimeOfDay): void {
    if (this.config.timeOfDay !== tod) {
      this.config.timeOfDay = tod;
      this._dirty = true;
    }
  }

  /** 時間帯演出の ON/OFF を設定する */
  setTimeBasedLighting(enabled: boolean): void {
    if (this.config.timeBasedLighting !== enabled) {
      this.config.timeBasedLighting = enabled;
      this._dirty = true;
    }
  }

  /** WebView 送信用ペイロードを生成する */
  buildPayload(): OfficeBackgroundPayload {
    return buildBackgroundPayload(this.config);
  }

  /** キャンバスサイズを更新する */
  resize(width: number, height: number): void {
    this.config.canvasWidth = width;
    this.config.canvasHeight = height;
    this._dirty = true;
  }
}
