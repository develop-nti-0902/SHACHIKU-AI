/**
 * zoneManager.ts — Phase 2: ゾーン定義・移動管理
 *
 * 社員が位置するオフィス内のエリア（ゾーン）を定義し、
 * AnimationState に応じたゾーン割り当てと座標管理を行う。
 *
 * FR-603 対応
 */

import { AnimationState } from './animator';

// === Type Definitions ===

/** ゾーン識別子 */
export type ZoneId = 'desk' | 'break_area' | 'entrance' | 'exit';

/** ゾーン定義 */
export interface Zone {
  id: ZoneId;
  label: string;
  position: { x: number; y: number };
  width: number;
  height: number;
}

/** ゾーン間移動パス定義 */
export interface ZonePath {
  from: ZoneId;
  to: ZoneId;
  distance: number;    // px
  duration: number;    // ms
}

// === Zone Definitions ===

/** デフォルトゾーン定義（キャンバス 240x160 基準） */
export const DEFAULT_ZONES: Zone[] = [
  { id: 'entrance',   label: '入口',   position: { x: 0,  y: 60 },  width: 30,  height: 64 },
  { id: 'desk',       label: 'デスク', position: { x: 80, y: 50 },  width: 80,  height: 70 },
  { id: 'break_area', label: '給湯室', position: { x: 170, y: 60 }, width: 60,  height: 60 },
  { id: 'exit',       label: '出口',   position: { x: 210, y: 60 }, width: 30,  height: 64 },
];

/** ゾーン間移動パス */
export const ZONE_PATHS: ZonePath[] = [
  { from: 'entrance',   to: 'desk',       distance: 80,  duration: 1500 },
  { from: 'desk',       to: 'break_area', distance: 90,  duration: 1000 },
  { from: 'break_area', to: 'desk',       distance: 90,  duration: 1000 },
  { from: 'desk',       to: 'exit',       distance: 130, duration: 1500 },
];

/** AnimationState からターゲット ZoneId へのマッピング */
export const STATE_TO_ZONE_MAP: Partial<Record<AnimationState, ZoneId>> = {
  idle:          'desk',
  working:       'desk',
  error:         'desk',
  celebrating:   'desk',
  overtime:      'desk',
  coffee_break:  'break_area',
  commuting_in:  'entrance',   // 開始位置。到着後 desk
  commuting_out: 'exit',       // 終了位置。出発は desk
  react_click:   undefined,    // 現在位置を維持
};

// === ZoneManager Class ===

/**
 * ゾーン定義と移動管理を行うクラス。
 * ZoneId と座標の相互変換、ゾーン間移動パラメータの提供を行う。
 */
export class ZoneManager {
  private _zones: Zone[];
  private _scaleX = 1;
  private _scaleY = 1;

  constructor(zones: Zone[] = DEFAULT_ZONES) {
    this._zones = zones;
  }

  /** 全ゾーン定義を取得する */
  get zones(): Zone[] {
    return this._zones;
  }

  /** 特定ゾーンの定義を取得する */
  getZone(id: ZoneId): Zone | undefined {
    return this._zones.find(z => z.id === id);
  }

  /** ゾーンの基準座標（中心）を取得する */
  getZoneCenter(id: ZoneId): { x: number; y: number } | undefined {
    const zone = this.getZone(id);
    if (!zone) return undefined;
    return {
      x: (zone.position.x + zone.width / 2) * this._scaleX,
      y: (zone.position.y + zone.height / 2) * this._scaleY,
    };
  }

  /** 状態からターゲットゾーンを解決する */
  getZoneForState(state: AnimationState): ZoneId | undefined {
    return STATE_TO_ZONE_MAP[state];
  }

  /** 2 つのゾーン間の移動パスを取得する */
  getPath(from: ZoneId, to: ZoneId): ZonePath | undefined {
    return ZONE_PATHS.find(p => p.from === from && p.to === to);
  }

  /** スケールを更新する（パネルサイズ変更時） */
  setScale(canvasWidth: number, baseWidth: number = 240): void {
    this._scaleX = canvasWidth / baseWidth;
    this._scaleY = this._scaleX; // アスペクト比維持
  }

  /** 現在の X スケール */
  get scaleX(): number { return this._scaleX; }

  /** 現在の Y スケール */
  get scaleY(): number { return this._scaleY; }

  /**
   * アニメーション状態に応じて社員の目標座標を計算する。
   * @returns 目標座標と移動時間（なければ undefined）
   */
  resolveTarget(
    state: AnimationState,
    currentZoneId?: ZoneId
  ): { targetX: number; targetY: number; duration?: number } | undefined {
    const targetZoneId = this.getZoneForState(state);
    if (!targetZoneId) return undefined;

    const targetPos = this.getZoneCenter(targetZoneId);
    if (!targetPos) return undefined;

    // 移動時間の計算（ゾーン間移動の場合のみ）
    let duration: number | undefined;
    if (currentZoneId && currentZoneId !== targetZoneId) {
      const path = this.getPath(currentZoneId, targetZoneId);
      if (path) {
        duration = path.duration;
      }
    }

    return {
      targetX: targetPos.x,
      targetY: targetPos.y,
      duration,
    };
  }
}
