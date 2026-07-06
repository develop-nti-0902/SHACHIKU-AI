/**
 * Animator — アニメーション状態管理クラス
 *
 * 責務:
 * - 9状態の遷移ロジック管理（data-model.md の状態遷移図に準拠）
 * - 単発アニメーションの自動復帰タイマー管理
 * - 割り込み管理（任意状態 → react_click → 復帰）
 */
export type AnimationState =
  | 'idle'
  | 'commuting_in'
  | 'working'
  | 'coffee_break'
  | 'error'
  | 'celebrating'
  | 'overtime'
  | 'commuting_out'
  | 'react_click';

/**
 * アニメーション種別
 */
type AnimationKind = 'loop' | 'oneshot' | 'interrupt';

/**
 * アニメーション設定
 */
interface AnimationConfig {
  /** アニメーション種別 */
  kind: AnimationKind;
  /** 単発アニメーションの自動復帰先（oneshot のみ） */
  returnTo?: AnimationState;
  /** 単発アニメーションの持続時間（ms） */
  duration?: number;
}

/**
 * 各アニメーション状態の設定
 */
const ANIMATION_CONFIGS: Record<AnimationState, AnimationConfig> = {
  idle:           { kind: 'loop' },
  commuting_in:   { kind: 'oneshot', returnTo: 'idle',       duration: 1500 },
  working:        { kind: 'loop' },
  coffee_break:   { kind: 'loop' },
  error:          { kind: 'oneshot', returnTo: 'idle',       duration: 2000 },
  celebrating:    { kind: 'oneshot', returnTo: 'idle',       duration: 1200 },
  overtime:       { kind: 'loop' },
  commuting_out:  { kind: 'oneshot', returnTo: 'idle',       duration: 1500 },
  react_click:    { kind: 'interrupt',                       duration: 800 },
};

export class Animator {
  private _currentState: AnimationState;
  private _previousAnimationState: AnimationState | null = null;
  private _autoReturnTimer: ReturnType<typeof setTimeout> | null = null;
  private _stateChangeCallbacks: Array<(state: AnimationState, previous: AnimationState | null) => void> = [];
  // T041: ゾーン移動トリガー用コールバック
  private _zoneMoveCallbacks: Array<(state: AnimationState, previous: AnimationState | null) => void> = [];

  constructor(initialState: AnimationState = 'idle') {
    this._currentState = initialState;
  }

  /**
   * 現在のアニメーション状態を取得
   */
  get currentState(): AnimationState {
    return this._currentState;
  }

  /**
   * 割り込み直前の状態を取得
   */
  get previousAnimationState(): AnimationState | null {
    return this._previousAnimationState;
  }

  /**
   * 状態遷移をリクエストする
   * @param newState 遷移先の状態
   * @param immediate true の場合、自動復帰タイマーをキャンセルして即時反映
   * @returns 遷移が有効かどうか
   */
  transitionTo(newState: AnimationState, immediate: boolean = true): boolean {
    // 有効な遷移かチェック
    if (!this._isValidTransition(this._currentState, newState)) {
      console.warn(`[Animator] Invalid transition: ${this._currentState} → ${newState}. Falling back to idle.`);
      this._setState('idle', null);
      return false;
    }

    const config = ANIMATION_CONFIGS[newState];
    const previousState = this._currentState;

    // react_click は割り込み — 直前状態を保存
    if (config.kind === 'interrupt') {
      // react_click 中に再度 react_click が来た場合、previousAnimationState を上書きしない
      if (this._currentState !== 'react_click') {
        this._previousAnimationState = previousState;
      }
    }

    // 既存の自動復帰タイマーをキャンセル
    if (immediate) {
      this._clearAutoReturnTimer();
    }

    this._setState(newState, previousState);

    // 単発アニメーションの自動復帰タイマーを設定
    if ((config.kind === 'oneshot' || config.kind === 'interrupt') && config.duration) {
      const returnTarget = config.kind === 'interrupt'
        ? this._previousAnimationState!
        : (config.returnTo || 'idle');

      this._autoReturnTimer = setTimeout(() => {
        this._log(`Auto-return: ${newState} → ${returnTarget} (${config.duration}ms elapsed)`);
        this._setState(returnTarget, newState);
        this._autoReturnTimer = null;
      }, config.duration);
    }

    return true;
  }

  /**
   * 状態変化のコールバックを登録
   */
  onStateChange(callback: (state: AnimationState, previous: AnimationState | null) => void): void {
    this._stateChangeCallbacks.push(callback);
  }

  /**
   * T041: ゾーン移動用コールバックを登録
   */
  onZoneMove(callback: (state: AnimationState, previous: AnimationState | null) => void): void {
    this._zoneMoveCallbacks.push(callback);
  }

  /**
   * クリーンアップ
   */
  dispose(): void {
    this._clearAutoReturnTimer();
    this._stateChangeCallbacks = [];
    this._zoneMoveCallbacks = [];
  }

  // ================================================================
  // 内部メソッド
  // ================================================================

  private _setState(newState: AnimationState, previous: AnimationState | null): void {
    const oldState = this._currentState;
    this._currentState = newState;
    this._log(`State: ${oldState} → ${newState}`);

    for (const cb of this._stateChangeCallbacks) {
      try {
        cb(newState, previous);
      } catch (err) {
        console.error(`[Animator] State change callback error: ${String(err)}`);
      }
    }

    // T041: ゾーン移動コールバック
    for (const cb of this._zoneMoveCallbacks) {
      try {
        cb(newState, previous);
      } catch (err) {
        console.error(`[Animator] Zone move callback error: ${String(err)}`);
      }
    }
  }

  private _clearAutoReturnTimer(): void {
    if (this._autoReturnTimer !== null) {
      clearTimeout(this._autoReturnTimer);
      this._autoReturnTimer = null;
    }
  }

  /**
   * 状態遷移が有効かどうかを判定する
   * data-model.md の状態遷移図に準拠
   */
  private _isValidTransition(from: AnimationState, to: AnimationState): boolean {
    // 同じ状態への遷移は許可（ノーオペレーション）
    if (from === to) {
      return true;
    }

    // react_click は任意の状態から許可（割り込み）
    if (to === 'react_click') {
      return true;
    }

    // react_click からの復帰先は previousAnimationState または idle
    if (from === 'react_click') {
      return to === this._previousAnimationState || to === 'idle';
    }

    // 単発アニメーションからの復帰先
    const oneshotReturns: Partial<Record<AnimationState, AnimationState[]>> = {
      commuting_in:  ['idle'],
      error:         ['idle'],
      celebrating:   ['idle'],
      commuting_out: ['idle'],
    };

    if (oneshotReturns[from]) {
      return (oneshotReturns[from] as AnimationState[]).includes(to);
    }

    // 通常の状態遷移（data-model.md に準拠）
    const validTransitions: Partial<Record<AnimationState, AnimationState[]>> = {
      idle:          ['working', 'coffee_break', 'error', 'celebrating', 'commuting_in', 'commuting_out', 'overtime'],
      working:       ['idle', 'complete' as AnimationState, 'coffee_break', 'error', 'overtime', 'celebrating'],
      coffee_break:  ['idle', 'working', 'error'],
      overtime:      ['idle', 'working', 'coffee_break', 'celebrating', 'error'],
    };

    // Note: 'complete' は CopilotStatus だが、アニメーションでは 'celebrating' にマップされる
    // ここでは working → celebrating を許可
    if (to === 'celebrating') {
      return from === 'working' || from === 'overtime' || from === 'idle' || from === 'commuting_in';
    }

    const allowed = validTransitions[from];
    if (allowed) {
      return allowed.includes(to);
    }

    // 不明な遷移は false（呼び出し元で idle にフォールバック）
    return false;
  }

  private _log(message: string): void {
    // デバッグ用 — 必要に応じて有効化
    // console.log(`[Animator] ${message}`);
    void message;
  }
}
