# Contracts — Phase 1: MVP

**Created**: 2026-07-06 | **Spec**: [spec.md](../spec.md) | **Data Model**: [data-model.md](../data-model.md)

> **Change from Phase 0**: メッセージプロトコルを Phase 1 (MVP) 向けに拡張。
> 新規メッセージ: `setAnimationSpeed`, `setPanelSize`。既存メッセージは後方互換を維持。
> Phase 0 の contract は [message-protocol.md](../../001-phase0-feasibility-study/contracts/message-protocol.md) 参照。

## 1. Extension ↔ WebView Message Protocol

WebView と Extension 間の双方向通信は `postMessage` / `onDidReceiveMessage` で行う。
全メッセージは `MessageEnvelope` の形式に従う。

### MessageEnvelope (Phase 0 から継承、変更なし)

```typescript
interface MessageEnvelope {
  /** メッセージ種別を識別するコマンド名 */
  command: string;
  /** コマンドに対応するペイロード */
  data?: unknown;
  /** エラー情報（エラーレスポンス時） */
  error?: { code: string; message: string };
}
```

---

### Extension → WebView Messages

#### `setAnimationState` (Phase 0 から継承、states 拡張)

社員キャラクターのアニメーション状態を変更する。

```typescript
interface SetAnimationStatePayload {
  state: 'idle' | 'commuting_in' | 'working' | 'coffee_break'
       | 'error' | 'celebrating' | 'overtime' | 'commuting_out' | 'react_click';
  immediate?: boolean;  // 即時反映（デフォルト true）
}
```

**Phase 1 変更点**: なし（Phase 0 の 9 状態をそのまま継承）

**状態マッピング (InferenceEngine → AnimationState)**:

| 推論状態 (confidence) | アニメーション状態 | 状態テキスト |
|----------------------|-------------------|-------------|
| `idle` (任意) | `idle` | 待機中 |
| 拡張機能起動 | `commuting_in` | 出勤しました |
| `working` (≧0.6) | `working` | コーディング中… |
| `working` 継続 > 30 秒 | `coffee_break` → `working` | ひと休み… |
| `working` 継続 > 120 秒 | `overtime` | 残業中… |
| `complete` (≧0.6) | `celebrating` | タスク完了！ |
| `error` (≧0.6) | `error` | エラー対応中… |
| `idle` > 10 分 | `commuting_out` | お疲れ様でした |
| — (クリック時) | `react_click` | はい！なんでしょう？ |

#### `setCharacterName` (Phase 0 から継承、変更なし)

社員名を設定する。

```typescript
interface SetCharacterNamePayload {
  name: string;
}
```

#### `setStateText` (Phase 0 から継承、emoji 廃止)

状態説明テキスト（UI下部に表示）を更新する。

```typescript
interface SetStateTextPayload {
  text: string;
  confidence?: number;  // 推論の確信度 (0.0〜1.0)。デバッグ表示用
}
```

**Phase 1 変更点**: `emoji` を削除、`confidence` を追加（`debugLogging` 有効時に表示）

#### `setVisibility` (Phase 0 から継承、変更なし)

WebView 内のキャラクター表示/非表示を制御する。

```typescript
interface SetVisibilityPayload {
  visible: boolean;
}
```

#### `setAnimationSpeed` [NEW]

アニメーションの再生速度を変更する。

```typescript
interface SetAnimationSpeedPayload {
  speed: number;  // 0.5 〜 2.0 (デフォルト 1.0)
}
```

**送信タイミング**: VS Code 設定 `shachiku-ai.animationSpeed` 変更時。

#### `setPanelSize` [NEW]

パネルの表示サイズを変更する。

```typescript
interface SetPanelSizePayload {
  size: 'small' | 'medium' | 'large';
  dimensions: { width: number; height: number };
}
```

**サイズ対応表**:

| size | dimensions | 備考 |
|------|-----------|------|
| `small` | 240 × 160 | デフォルト |
| `medium` | 320 × 213 | 16:10 比率維持 |
| `large` | 480 × 320 | 最大サイズ |

**送信タイミング**: VS Code 設定 `shachiku-ai.panelSize` 変更時。

#### `setDebugLogging` [NEW]

デバッグログ出力の有効/無効を制御する。

```typescript
interface SetDebugLoggingPayload {
  enabled: boolean;
}
```

**送信タイミング**: VS Code 設定 `shachiku-ai.debugLogging` 変更時。

#### `setReducedMotion` [NEW]

アニメーション軽減モードの有効/無効を制御する。

```typescript
interface SetReducedMotionPayload {
  enabled: boolean;
}
```

**送信タイミング**: 拡張機能起動時の `checkReducedMotion()` 結果、または VS Code のアクセシビリティ設定変更時。

---

### WebView → Extension Messages

#### `ready` (Phase 0 から継承、変更なし)

WebView の初期化完了を通知する。

```typescript
interface ReadyPayload {
  // ペイロードなし
}
```

**送信タイミング**: WebView の `DOMContentLoaded` または `onload` 直後。

#### `characterClicked` (Phase 0 から継承、変更なし)

ユーザーがキャラクターをクリックしたことを通知する。

```typescript
interface CharacterClickedPayload {
  button: 'left' | 'right';
  position: { x: number; y: number };
}
```

**送信タイミング**: キャラクター領域がクリックされた時。

---

## 2. VS Code Contribution Points (Phase 1 更新)

拡張機能が VS Code に登録するコマンドと設定。

### Commands (Phase 0 から継承、変更なし)

| コマンド ID | タイトル | 説明 |
|------------|---------|------|
| `shachiku-ai.showPanel` | 社畜AI: オフィスを表示 | オフィスパネルを表示する |
| `shachiku-ai.hidePanel` | 社畜AI: オフィスを非表示 | オフィスパネルを非表示にする |
| `shachiku-ai.togglePanel` | 社畜AI: 表示/非表示切替 | オフィスパネルの表示/非表示をトグルする |

### Configuration (Phase 1 拡張)

| 設定キー | 型 | デフォルト | 説明 |
|---------|-----|-----------|------|
| `shachiku-ai.panelVisible` | `boolean` | `true` | 起動時のパネル表示状態 |
| `shachiku-ai.characterName` | `string` | `"社員"` | キャラクター名（初回起動時は NameGenerator でランダム生成） |
| `shachiku-ai.animationSpeed` | `number` | `1.0` | アニメーション速度倍率 (0.5〜2.0) [NEW] |
| `shachiku-ai.panelSize` | `enum` | `"small"` | パネルサイズ: `"small"` / `"medium"` / `"large"` [NEW] |
| `shachiku-ai.debugLogging` | `boolean` | `false` | 推論エンジンのデバッグログ出力 [NEW] |

## 3. InferenceEngine Internal Interface

`StatusProvider` から分離する `InferenceEngine` の内部インターフェース。

```typescript
interface InferenceEngineInterface {
  /** 現在の推定状態 */
  readonly estimatedStatus: CopilotStatus;
  /** 現在の推定確信度 (0.0〜1.0) */
  readonly confidence: number;

  /** エンジンを初期化し、全モニターを登録する */
  initialize(): Promise<void>;

  /** 状態変化通知を購読する。信頼度が閾値 (>= 0.6) を超えた時のみ発火 */
  onStateChange(callback: (status: CopilotStatus, confidence: number) => void): void;

  /** 推論を強制的にリセットし、アイドル状態に戻す */
  reset(): void;

  /** リソースを解放する */
  dispose(): void;
}

type CopilotStatus = 'idle' | 'working' | 'complete' | 'error';
```

## 4. Spritesheet Asset Contract

Phase 1 で新規導入する Spritesheet の仕様。

| 項目 | 仕様 |
|------|------|
| ファイル名 | `shachiku-employee-spritesheet.png` |
| 保存先 | `extensions/shachiku-ai/media/sprites/` |
| 形式 | PNG (Indexed Color / 8bit) |
| 1 フレームサイズ | 48 × 64 px |
| 総フレーム数 | 18 フレーム (9 状態 × 2 フレーム) |
| Spritesheet 全体 | 864 × 64 px (横 1 列) |
| 作成ツール | Aseprite 推奨 |
| パレット | 透明 + 最大 255 色。Phase 0 の 9 色をベースに拡張 |
| ファイルサイズ目安 | 3〜8 KB (Indexed Color PNG 圧縮) |

### フレーム配置順序

```typescript
const SPRITE_FRAME_ORDER = [
  'idle_0', 'idle_1',
  'commuting_in_0', 'commuting_in_1',
  'working_0', 'working_1',
  'coffee_break_0', 'coffee_break_1',
  'error_0', 'error_1',
  'celebrating_0', 'celebrating_1',
  'overtime_0', 'overtime_1',
  'commuting_out_0', 'commuting_out_1',
  'react_click_0', 'react_click_1',
] as const;

const SPRITE_FRAME_WIDTH = 48;   // px
const SPRITE_FRAME_HEIGHT = 64;  // px
const SPRITE_TOTAL_WIDTH = 864;  // px (18 × 48)
const SPRITE_TOTAL_HEIGHT = 64;  // px
```
