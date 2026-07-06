# Data Model — Phase 1: MVP

**Created**: 2026-07-06 | **Spec**: [spec.md](./spec.md) | **Research**: [research.md](./research.md) | **Phase 0 Data Model**: [data-model.md](../001-phase0-feasibility-study/data-model.md)

> **Note**: Phase 0 のデータモデルは「調査用プロトタイプ」として定義された。Phase 1 では「本番 MVP」向けに再定義する。
> Phase 0 の `CopilotState` と `EmployeeCharacter` を継承しつつ、`InferenceEngine`・`Animator`・`AnimationConfig` を追加する。

## Entities

### CopilotStatus (列挙型)

GitHub Copilot の推定動作状態。Phase 1 では直接購読不可のため、`InferenceEngine` による間接的推定となる。

| 値 | 説明 | 推定方法 (Phase 1) |
|----|------|-------------------|
| `idle` | 待機中 / 非アクティブ | デフォルト状態。30 秒以上編集なしで確定 |
| `working` | コード生成中と推定 | 編集バッファ分析 + InlineCompletion 頻度で判断 |
| `complete` | 応答完了と推定 | 高頻度編集の急停止を検知 |
| `error` | エラー発生と推定 | 編集急停止 + 信頼度低下パターン |

**Phase 0 からの変更点**:
- `requesting` と `generating` を `working` に統合（推定精度の限界）。実用上、ユーザー体験としては「作業中」で十分
- `unknown` を削除（`idle` をフォールバックとして兼用）

### InferenceState

`InferenceEngine` の内部状態。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `estimatedStatus` | `CopilotStatus` | ✅ | 現在の推定状態 |
| `confidence` | `number (0.0〜1.0)` | ✅ | 推定の確信度。閾値 0.6 以上で状態変化を通知 |
| `lastActivityTime` | `timestamp` | ✅ | 最後に編集アクティビティを検知した時刻 |
| `lastTransitionTime` | `timestamp` | ✅ | 最後に状態遷移が発生した時刻 |
| `activeMonitors` | `MonitorKind[]` | ✅ | 現在アクティブなモニター一覧 |

**MonitorKind Values**:

| 値 | 対応するモニター |
|----|----------------|
| `copilot_access` | CopilotAccessChecker (`lm.selectChatModels`) |
| `editor_activity` | EditorActivityMonitor (`onDidChangeTextDocument`) |
| `inline_completion` | CompletionTriggerMonitor (InlineCompletionItemProvider) |
| `task_state` | TaskStateMonitor (`onDidStartTask`/`onDidEndTask`) |
| `chat_participant` | ChatParticipantMonitor (createChatParticipant) |

### EditBufferEntry

編集バッファの 1 エントリ。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `timestamp` | `number` | ✅ | イベント発生時刻 (Date.now()) |
| `uri` | `string` | ✅ | 変更されたドキュメントの URI |
| `changeCount` | `number` | ✅ | このイベントでの変更数 |
| `totalChars` | `number` | ✅ | このイベントでの正味文字差分 |

**制約**: バッファは最大 200 エントリ、直近 30 秒間のデータを保持 (FR-102, Clarification Q2/A)

### AnimationState (列挙型)

社員キャラクターのアニメーション状態。Phase 0 の 9 状態を継承。

| 値 | 種別 | 説明 | トリガー | 終了後 | フレーム数 |
|----|------|------|---------|--------|-----------|
| `idle` | ループ | 待機（微動） | デフォルト状態 | — | 2 |
| `commuting_in` | 単発 | 出勤: 歩いて席へ | 拡張機能起動時 / 再アクティベート時 | → `idle` | 2 |
| `working` | ループ | タイピングモーション | CopilotStatus `working` | — | 2 |
| `coffee_break` | ループ | コーヒーを飲む | 処理待機中と推定時 | — | 2 |
| `error` | 単発 | 机に突っ伏す | CopilotStatus `error` | → `idle` (2 秒後) | 2 |
| `celebrating` | 単発 | ガッツポーズ | CopilotStatus `complete` | → `idle` (1.2 秒後) | 2 |
| `overtime` | ループ | 疲れた表情＋ため息 | 長時間タスク継続推定時 | — | 2 |
| `commuting_out` | 単発 | 荷物をまとめて去る | 長時間 idle 検知時 | → `idle` (1.5 秒後) | 2 |
| `react_click` | 単発 | 振り返りリアクション | ユーザーのマウスクリック時 | → 直前状態 (0.8 秒後) | 2 |

**Phase 0 からの変更点**: なし（Phase 0 の 9 状態をそのまま継承）

### AnimationConfig

アニメーションの動作設定。VS Code 設定から変更可能。

| フィールド | 型 | 必須 | デフォルト | 説明 |
|-----------|-----|------|-----------|------|
| `speed` | `number` | ✅ | 1.0 | アニメーション速度倍率 (0.5〜2.0) |
| `reducedMotion` | `boolean` | ✅ | false | アクセシビリティ設定。true で全アニメーション無効化 |
| `panelSize` | `PanelSize` | ✅ | `small` | パネルサイズ |

**PanelSize Values**: `small` (240×160) / `medium` (320×213) / `large` (480×320)

### EmployeeCharacter

WebView 内に表示される AI 社員キャラクター。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `name` | `string` | ✅ | 社員名。初回起動時に NameGenerator でランダム生成 |
| `animationState` | `AnimationState` | ✅ | 現在のアニメーション状態 |
| `previousAnimationState` | `AnimationState` | ❌ | 割り込み直前の状態（`react_click` 復帰用） |
| `position` | `{x: number, y: number}` | ✅ | オフィス内の位置 |
| `facingRight` | `boolean` | ✅ | 向き（true: 右向き） |
| `isVisible` | `boolean` | ✅ | WebView 表示状態 |
| `config` | `AnimationConfig` | ✅ | 現在のアニメーション設定 |

**Phase 0 からの変更点**:
- `previousAnimationState` 追加 — `react_click` 割り込み復帰用の明示的フィールド
- `config` 追加 — アニメーション設定をキャラクターと紐付け

## Validation Rules

| ルール | 対象 | 内容 |
|--------|------|------|
| CopilotStatus 遷移 | `InferenceState` | `idle` ↔ `working` ↔ `complete` / `error` → `idle`。不正な遷移は `idle` にフォールバック |
| AnimationState 遷移 | `EmployeeCharacter` | spec.md の状態遷移図に従う。不正な遷移は `idle` にフォールバック |
| 単発アニメーション自動復帰 | `animationState` | `commuting_in` / `error` / `celebrating` / `commuting_out` は終了後 `idle` に復帰。`react_click` は `previousAnimationState` に復帰 |
| 編集バッファ上限 | `EditBufferEntry[]` | 最大 200 エントリ。超過時は古いエントリから削除 |
| 編集バッファ時間枠 | `EditBufferEntry[]` | 直近 30 秒以内のエントリのみ保持。超過時は削除 |
| 信頼度範囲 | `InferenceState.confidence` | 0.0〜1.0 の範囲に制限。範囲外はクランプ |
| 状態変化通知ゲート | `InferenceState` | `confidence >= 0.6` の場合のみ `onStateChange` コールバックを発火 |
| レート制限 | 表示/非表示トグル | 1 秒間に 10 回以上のパネル破棄/再作成を防止 (FR-305) |
| プロンプト非キャプチャ | 全コンポーネント | プロンプト内容・生成コード・エディタ内容の保存・送信禁止 (FR-501) |

## State Transition Diagrams

### CopilotStatus (推論エンジン内部)

```
                    ┌──────────┐
              ┌────►│  idle    │◄──────────────────┐
              │     └────┬─────┘                    │
              │          │ (編集アクティビティ検知)  │
              │          ▼                          │
              │     ┌──────────┐    ┌──────────┐    │
              │     │ working  ├───►│  error   │    │
              │     └────┬─────┘    └──────────┘    │
              │          │ (編集停止 → 完了推定)     │
              │          ▼                          │
              │     ┌──────────┐                    │
              │     │ complete │────────────────────►┘
              │     └──────────┘  (30秒経過→idle)
              │
              └──── (10分経過→idle, 確信度0.9)
```

### AnimationState (社員キャラクター外部表示)

```
         ┌──────────┐
         │commuting │ (起動/再アクティベート)
         │  _in     │
         └────┬─────┘
              ▼
         ┌──────────┐
    ┌───►│  idle    │◄──────────────────────┐
    │    └────┬─────┘                       │
    │         │ (working 推定)              │
    │         ▼                              │
    │    ┌──────────┐    ┌──────────┐       │
    │    │ working  ├───►│  error   │       │
    │    └────┬─────┘    └──────────┘       │
    │         │ (長時間)                    │
    │         ▼                              │
    │    ┌──────────┐                       │
    │    │ overtime │                       │
    │    └────┬─────┘                       │
    │         │ (完了推定)                   │
    │         ▼                              │
    │    ┌──────────┐                       │
    │    │celebrat  │                       │
    │    │  ing     │                       │
    │    └────┬─────┘                       │
    │         │                              │
    │    ┌──────────┐ (待機中)              │
    │    │coffee    │                       │
    │    │ _break   │                       │
    │    └────┬─────┘                       │
    │         │                              │
    │    ┌──────────┐                       │
    │    │commuting │ (長時間 idle)          │
    │    │ _out     ├────────────────────────►┘
    │    └──────────┘
    │
    └────(任意の状態から react_click で割り込み可能)────┘
    └────(react_click 終了後は previousAnimationState に復帰)─┘
```

## Relationships

```
InferenceEngine (1)
├── CopilotAccessChecker (1)    ────  lm.selectChatModels
├── EditorActivityMonitor (1)   ────  onDidChangeTextDocument → EditBufferEntry[*]
├── CompletionTriggerMonitor (1) ──── InlineCompletionItemProvider
├── TaskStateMonitor (1)        ────  onDidStartTask / onDidEndTask
└── ChatParticipantMonitor (1)  ────  createChatParticipant
         │
         │ onStateChange() ← confidence >= 0.6
         ▼
PanelManager (1)
         │ postMessage({ command: 'setAnimationState', ... })
         ▼
WebView (1)
├── AnimationEngine (1)
│   ├── Spritesheet (1)         ────  shachiku-employee-spritesheet.png
│   ├── AnimationConfig (1)     ────  speed, reducedMotion, panelSize
│   └── EmployeeCharacter (1)   ────  name, animationState, position
└── MouseEventHandler (1)       ────  characterClicked → react_click
```
