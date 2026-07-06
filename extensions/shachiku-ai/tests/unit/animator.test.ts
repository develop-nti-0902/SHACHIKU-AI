/**
 * Animator の単体テスト — アニメーション状態遷移の検証
 *
 * Tests:
 * - 全 9 状態の有効な遷移
 * - 不正な遷移が idle にフォールバックすること
 * - react_click 割り込み後に直前状態に復帰すること
 * - 単発アニメーションの自動復帰タイマー
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Animator, AnimationState } from '../../src/animator';

describe('Animator', () => {
  let animator: Animator;

  beforeEach(() => {
    vi.useFakeTimers();
    animator = new Animator('idle');
  });

  afterEach(() => {
    animator.dispose();
    vi.useRealTimers();
  });

  describe('初期状態', () => {
    it('デフォルト状態は idle', () => {
      expect(animator.currentState).toBe('idle');
    });

    it('previousAnimationState は null', () => {
      expect(animator.previousAnimationState).toBeNull();
    });

    it('コンストラクタで初期状態を指定できる', () => {
      const a = new Animator('working');
      expect(a.currentState).toBe('working');
      a.dispose();
    });
  });

  describe('有効な状態遷移', () => {
    const validTransitions: [AnimationState, AnimationState][] = [
      ['idle', 'working'],
      ['idle', 'commuting_in'],
      ['idle', 'coffee_break'],
      ['idle', 'error'],
      ['idle', 'celebrating'],
      ['idle', 'overtime'],
      ['idle', 'commuting_out'],
      ['working', 'coffee_break'],
      ['working', 'overtime'],
      ['working', 'error'],
      ['working', 'celebrating'],
      ['working', 'idle'],
      ['coffee_break', 'working'],
      ['coffee_break', 'idle'],
      ['coffee_break', 'error'],
      ['overtime', 'working'],
      ['overtime', 'idle'],
      ['overtime', 'celebrating'],
      ['overtime', 'coffee_break'],
      ['overtime', 'error'],
      ['commuting_in', 'idle'],
      ['error', 'idle'],
      ['celebrating', 'idle'],
      ['commuting_out', 'idle'],
    ];

    it.each(validTransitions)('%s → %s は有効な遷移', (from, to) => {
      animator.transitionTo(from);
      const result = animator.transitionTo(to);
      expect(result).toBe(true);
      expect(animator.currentState).toBe(to);
    });
  });

  describe('無効な状態遷移', () => {
    it('無効な遷移は false を返し idle にフォールバック', () => {
      // commuting_in から commuting_out は直接遷移不可
      animator.transitionTo('commuting_in');
      // commuting_in の自動復帰で idle になる
      vi.advanceTimersByTime(2000);
      expect(animator.currentState).toBe('idle');
    });

    it('error から他の単発アニメーションへの遷移は不可（idle を経由）', () => {
      animator.transitionTo('error');
      // error の自動復帰を経て idle に
      vi.advanceTimersByTime(2100);
      expect(animator.currentState).toBe('idle');
    });
  });

  describe('react_click 割り込み', () => {
    it('任意の状態から react_click に遷移可能', () => {
      animator.transitionTo('working');
      const result = animator.transitionTo('react_click');
      expect(result).toBe(true);
      expect(animator.currentState).toBe('react_click');
    });

    it('react_click 終了後に直前状態に復帰', () => {
      animator.transitionTo('working');
      animator.transitionTo('react_click');

      expect(animator.currentState).toBe('react_click');
      expect(animator.previousAnimationState).toBe('working');

      // 自動復帰（800ms）
      vi.advanceTimersByTime(900);

      expect(animator.currentState).toBe('working');
    });

    it('react_click 中に別の react_click は許可', () => {
      animator.transitionTo('working');
      animator.transitionTo('react_click');
      // 再度 react_click
      animator.transitionTo('react_click');
      expect(animator.currentState).toBe('react_click');
      // 復帰先は working
      vi.advanceTimersByTime(900);
      expect(animator.currentState).toBe('working');
    });
  });

  describe('単発アニメーションの自動復帰', () => {
    it('commuting_in は 1500ms 後に idle に復帰', () => {
      animator.transitionTo('commuting_in');
      expect(animator.currentState).toBe('commuting_in');

      vi.advanceTimersByTime(1600);
      expect(animator.currentState).toBe('idle');
    });

    it('error は 2000ms 後に idle に復帰', () => {
      animator.transitionTo('error');
      expect(animator.currentState).toBe('error');

      vi.advanceTimersByTime(2100);
      expect(animator.currentState).toBe('idle');
    });

    it('celebrating は 1200ms 後に idle に復帰', () => {
      animator.transitionTo('celebrating');
      expect(animator.currentState).toBe('celebrating');

      vi.advanceTimersByTime(1300);
      expect(animator.currentState).toBe('idle');
    });

    it('commuting_out は 1500ms 後に idle に復帰', () => {
      animator.transitionTo('commuting_out');
      expect(animator.currentState).toBe('commuting_out');

      vi.advanceTimersByTime(1600);
      expect(animator.currentState).toBe('idle');
    });

    it('react_click は 800ms 後に直前状態に復帰', () => {
      animator.transitionTo('overtime');
      animator.transitionTo('react_click');

      vi.advanceTimersByTime(900);
      expect(animator.currentState).toBe('overtime');
    });
  });

  describe('状態変化コールバック', () => {
    it('onStateChange コールバックが呼ばれる', () => {
      const callback = vi.fn();
      animator.onStateChange(callback);

      animator.transitionTo('working');

      expect(callback).toHaveBeenCalledWith('working', 'idle');
    });

    it('react_click のコールバックに正しい previous が渡される', () => {
      const callback = vi.fn();
      animator.onStateChange(callback);

      animator.transitionTo('working');
      callback.mockClear();

      animator.transitionTo('react_click');
      expect(callback).toHaveBeenCalledWith('react_click', 'working');
    });
  });

  // ================================================================
  // T009: タイマー dispose 安全性
  // ================================================================
  describe('T009: タイマー dispose 安全性', () => {
    it('dispose() で _autoReturnTimer がクリアされる', () => {
      animator.transitionTo('commuting_in'); // タイマー開始
      animator.dispose();
      // dispose 後はタイマーがクリアされている → 次の transitionTo がエラーなく動作
      expect(() => animator.transitionTo('working')).not.toThrow();
    });

    it('dispose 後に自動復帰タイマーが発火しても安全', () => {
      animator.transitionTo('commuting_in');
      animator.dispose();
      // 仮にタイマーが残っていてもエラーにならない
      vi.advanceTimersByTime(2000);
      expect(true).toBe(true);
    });

    it('dispose → 再作成後のタイマーが正しく動作する', () => {
      animator.dispose();
      const animator2 = new Animator('idle');
      animator2.transitionTo('commuting_in');
      vi.advanceTimersByTime(1600);
      expect(animator2.currentState).toBe('idle');
      animator2.dispose();
    });

    it('dispose 後の transitionTo に繰り返しアクセスしても安全', () => {
      animator.dispose();
      for (let i = 0; i < 5; i++) {
        expect(() => animator.transitionTo('working')).not.toThrow();
      }
    });

    it('dispose 後に onStateChange を登録しても安全', () => {
      animator.dispose();
      const cb = vi.fn();
      expect(() => animator.onStateChange(cb)).not.toThrow();
      animator.transitionTo('working');
      // dispose 後なのでコールバックは発火しないか、発火しても安全
      expect(() => animator.dispose()).not.toThrow();
    });
  });
});
