/**
 * ZoneManager の単体テスト — ゾーン定義・座標管理・状態→ゾーンマッピング
 *
 * T022: US1 ゾーン管理テスト
 * - ゾーン定義の完全性検証
 * - 座標計算（getZoneCenter）
 * - AnimationState → ZoneId マッピング
 * - ゾーン間移動パス
 * - スケール変更対応
 * - エッジケース
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ZoneManager, ZoneId, DEFAULT_ZONES, ZONE_PATHS, STATE_TO_ZONE_MAP,
} from '../../src/zoneManager';

describe('ZoneManager', () => {
  let manager: ZoneManager;

  beforeEach(() => {
    manager = new ZoneManager();
  });

  // ================================================================
  // ゾーン定義
  // ================================================================
  describe('ゾーン定義', () => {
    it('4 つのゾーンが定義されている', () => {
      expect(manager.zones.length).toBe(4);
    });

    it('全ゾーンに id, label, position, width, height がある', () => {
      for (const zone of manager.zones) {
        expect(zone.id).toBeDefined();
        expect(zone.label).toBeDefined();
        expect(zone.position).toBeDefined();
        expect(typeof zone.position.x).toBe('number');
        expect(typeof zone.position.y).toBe('number');
        expect(zone.width).toBeGreaterThan(0);
        expect(zone.height).toBeGreaterThan(0);
      }
    });

    it('必須ゾーンが全て存在する', () => {
      const ids = manager.zones.map(z => z.id);
      expect(ids).toContain('desk');
      expect(ids).toContain('break_area');
      expect(ids).toContain('entrance');
      expect(ids).toContain('exit');
    });

    it('desk ゾーンが最大幅を持つ', () => {
      const desk = manager.getZone('desk');
      expect(desk).toBeDefined();
      expect(desk!.width).toBeGreaterThan(50);
    });

    it('入口と出口は幅 30px 以下', () => {
      const entrance = manager.getZone('entrance');
      const exit = manager.getZone('exit');
      expect(entrance!.width).toBeLessThanOrEqual(30);
      expect(exit!.width).toBeLessThanOrEqual(30);
    });
  });

  // ================================================================
  // ゾーン取得
  // ================================================================
  describe('getZone', () => {
    it('既存のゾーン ID で Zone を返す', () => {
      const zone = manager.getZone('desk');
      expect(zone).toBeDefined();
      expect(zone!.id).toBe('desk');
    });

    it('存在しないゾーン ID で undefined を返す', () => {
      const zone = manager.getZone('roof' as ZoneId);
      expect(zone).toBeUndefined();
    });
  });

  // ================================================================
  // 座標計算
  // ================================================================
  describe('getZoneCenter', () => {
    it('desk ゾーンの中心座標を計算する', () => {
      const center = manager.getZoneCenter('desk');
      expect(center).toBeDefined();
      expect(center!.x).toBeGreaterThan(0);
      expect(center!.y).toBeGreaterThan(0);
    });

    it('位置 + 幅/2 が中心座標になる', () => {
      const zone = manager.getZone('desk');
      const center = manager.getZoneCenter('desk');
      expect(center!.x).toBe(zone!.position.x + zone!.width / 2);
      expect(center!.y).toBe(zone!.position.y + zone!.height / 2);
    });

    it('存在しないゾーンで undefined を返す', () => {
      expect(manager.getZoneCenter('roof' as ZoneId)).toBeUndefined();
    });
  });

  // ================================================================
  // AnimationState → ZoneId マッピング
  // ================================================================
  describe('getZoneForState', () => {
    it('idle は desk ゾーン', () => {
      expect(manager.getZoneForState('idle')).toBe('desk');
    });

    it('working は desk ゾーン', () => {
      expect(manager.getZoneForState('working')).toBe('desk');
    });

    it('error は desk ゾーン', () => {
      expect(manager.getZoneForState('error')).toBe('desk');
    });

    it('coffee_break は break_area ゾーン', () => {
      expect(manager.getZoneForState('coffee_break')).toBe('break_area');
    });

    it('commuting_in は entrance ゾーン', () => {
      expect(manager.getZoneForState('commuting_in')).toBe('entrance');
    });

    it('commuting_out は exit ゾーン', () => {
      expect(manager.getZoneForState('commuting_out')).toBe('exit');
    });

    it('react_click は undefined（現在位置維持）', () => {
      expect(manager.getZoneForState('react_click')).toBeUndefined();
    });
  });

  // ================================================================
  // ゾーン間移動パス
  // ================================================================
  describe('ゾーン間移動パス', () => {
    it('入口→デスクのパスが定義されている', () => {
      const path = manager.getPath('entrance', 'desk');
      expect(path).toBeDefined();
      expect(path!.distance).toBeGreaterThan(0);
      expect(path!.duration).toBeGreaterThan(0);
    });

    it('デスク→給湯室のパスが定義されている', () => {
      const path = manager.getPath('desk', 'break_area');
      expect(path).toBeDefined();
      expect(path!.distance).toBeGreaterThan(0);
    });

    it('存在しないパスは undefined', () => {
      const path = manager.getPath('entrance', 'exit');
      expect(path).toBeUndefined();
    });
  });

  // ================================================================
  // スケール変更
  // ================================================================
  describe('setScale', () => {
    it('デフォルトスケールは 1', () => {
      expect(manager.scaleX).toBe(1);
      expect(manager.scaleY).toBe(1);
    });

    it('320px 幅で scaleX = 320/240', () => {
      manager.setScale(320);
      expect(manager.scaleX).toBeCloseTo(320 / 240);
    });

    it('スケール変更後に center 座標が更新される', () => {
      manager.setScale(480);
      const center = manager.getZoneCenter('desk');
      const zone = manager.getZone('desk');
      expect(center!.x).toBe((zone!.position.x + zone!.width / 2) * (480 / 240));
    });
  });

  // ================================================================
  // resolveTarget
  // ================================================================
  describe('resolveTarget', () => {
    it('desk 状態で目標座標を計算する', () => {
      const target = manager.resolveTarget('idle');
      expect(target).toBeDefined();
      expect(target!.targetX).toBeGreaterThan(0);
      expect(target!.targetY).toBeGreaterThan(0);
    });

    it('react_click は undefined（現在位置維持）', () => {
      const target = manager.resolveTarget('react_click');
      expect(target).toBeUndefined();
    });

    it('currentZoneId がある場合、移動時間を含む', () => {
      const target = manager.resolveTarget('coffee_break', 'desk');
      expect(target).toBeDefined();
      expect(target!.duration).toBeGreaterThan(0);
    });

    it('同じゾーンへの移動は duration なし', () => {
      const target = manager.resolveTarget('idle', 'desk');
      expect(target).toBeDefined();
      expect(target!.duration).toBeUndefined();
    });

    it('存在しないゾーンは undefined', () => {
      const badManager = new ZoneManager([]);
      const target = badManager.resolveTarget('idle');
      expect(target).toBeUndefined();
    });
  });
});
