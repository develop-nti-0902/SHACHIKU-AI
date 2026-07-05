# Data Model — Phase 0: 技術フィージビリティ調査

**Created**: 2026-07-05 | **Spec**: [spec.md](./spec.md) | **Research**: [research.md](./research.md) | **Tech Spec**: [docs/TECHNICAL_SPEC.md](../../docs/TECHNICAL_SPEC.md)

> **Note**: Phase 0 は調査フェーズであり、データモデルはプロトタイプの設計図として定義する。
> 本格的なデータモデルは Phase 1（MVP）で再定義される。

## Entities

### CopilotState

Copilot の現在の動作状態を表す。Phase 0 の調査対象。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `status` | `CopilotStatus` | ✅ | 現在の状態値 |
| `detectedAt` | `timestamp` | ✅ | 状態を検知した時刻 |
| `detectionMethod` | `DetectionMethod` | ✅ | 状態を検知した方法（調査用） |
| `confidence` | `number (0-1)` | ❌ | 推論の確信度（ヒューリスティック推論時） |

**Status Values** (`CopilotStatus`):

| 値 | 説明 | Phase 0 での検知可能性 |
|----|------|----------------------|
| `idle` | 待機中 / 非アクティブ | ✅ デフォルト状態 |
| `requesting` | リクエスト送信中 | ⚠️ 間接的に推論可能 |
| `generating` | 応答生成中 | ⚠️ 間接的に推論可能 |
| `complete` | 応答完了 | ⚠️ 間接的に推論可能 |
| `error` | エラー発生 | ⚠️ 間接的に推論可能 |
| `unknown` | 状態不明 | ✅ フォールバック |

**DetectionMethod Values**:

| 値 | 説明 |
|----|------|
| `direct_api` | VS Code 公開 API からの直接取得（未実現） |
| `inline_completion` | InlineCompletionItemProvider からの推論 |
| `chat_participant` | ChatParticipant ライフサイクルからの検知 |
| `editor_event` | エディタ変更イベントからの推論 |
| `hybrid` | 複数手法の組み合わせ（推奨） |
| `fallback` | どの手法も使えなかった場合のデフォルト |

**State Transition Diagram**:

```
                    ┌──────────┐
                    │  idle    │ ◄─────────────────────────┐
                    └────┬─────┘                           │
                         │ (リクエスト検知)                 │
                         ▼                                 │
                    ┌──────────┐                           │
                    │requesting│                           │
                    └────┬─────┘                           │
                         │ (生成開始検知)                   │
                         ▼                                 │
                    ┌──────────┐    ┌──────────┐           │
                    │generating├───►│  error   │           │
                    └────┬─────┘    └──────────┘           │
                         │ (生成完了検知)                   │
                         ▼                                 │
                    ┌──────────┐                           │
                    │ complete │───────────────────────────►┘
                    └──────────┘     (タイムアウト後)
```

### EmployeeCharacter

WebView 内に表示される AI 社員キャラクター。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `name` | `string` | ✅ | 社員名（Phase 0 では固定値、Phase 1 以降で NameGenerator から生成） |
| `animationState` | `AnimationState` | ✅ | 現在のアニメーション状態 |
| `position` | `{x: number, y: number}` | ✅ | オフィス内の位置 |
| `facingRight` | `boolean` | ✅ | 向き（true: 右向き） |
| `isVisible` | `boolean` | ✅ | WebView 表示状態 |

**AnimationState Values** (TECHNICAL_SPEC.md 7状態＋マウスインタラクション準拠):

| 値 | TECHNICAL_SPEC 名称 | 説明 | トリガー |
|----|---------------------|------|---------|
| `idle` | — | 待機（微動） | デフォルト状態 |
| `commuting_in` | 出勤 | 歩いて席へ移動 | 拡張機能起動時 |
| `working` | コード生成中 | タイピングモーション | Copilot 生成中と推定時 |
| `error` | エラー | 机に突っ伏す | Copilot エラー推定時 |
| `celebrating` | テスト成功 | ガッツポーズ | Copilot 応答完了推定時 |
| `coffee_break` | 長い処理中 | コーヒーを飲む | 処理待機中と推定時 |
| `overtime` | 残業 | 疲れた表情＋ため息 | 長時間タスク継続推定時 |
| `commuting_out` | 完了・退勤 | 荷物をまとめて去る | 全タスク完了推定時 |
| `react_click` | — | 振り返りリアクション | ユーザーのマウスクリック時 |

**State Transition Diagram** (TECHNICAL_SPEC 準拠):

```
         ┌──────────┐
         │commuting │ (起動)
         │  _in     │
         └────┬─────┘
              ▼
         ┌──────────┐
    ┌───►│  idle    │◄──────────────────────┐
    │    └────┬─────┘                       │
    │         │                              │
    │         ▼ (生成検知)                   │
    │    ┌──────────┐    ┌──────────┐       │
    │    │ working  ├───►│  error   │       │
    │    └────┬─────┘    └──────────┘       │
    │         │ (長時間)                    │
    │         ▼                              │
    │    ┌──────────┐                       │
    │    │ overtime │                       │
    │    └────┬─────┘                       │
    │         │                              │
    │         ▼ (完了)                      │
    │    ┌──────────┐                       │
    │    │celebrat  │                       │
    │    │  ing     │                       │
    │    └────┬─────┘                       │
    │         │                              │
    │    ┌──────────┐                       │
    │    │coffee    │ (待機中)              │
    │    │ _break   │                       │
    │    └────┬─────┘                       │
    │         │                              │
    │    ┌──────────┐                       │
    │    │commuting │                       │
    │    │ _out     ├───────────────────────►┘
    │    └──────────┘
    │
    └────(任意の状態から react_click に割り込み可能)────┘
    └────(react_click 終了後は直前の状態に復帰)───────┘

### NameGenerator (TECHNICAL_SPEC.md 準拠)

日本企業風の社員名をランダム生成する。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `nameList` | `string[]` | ✅ | 名字リスト（例: 田中, 佐藤, 鈴木...） |
| `givenNameList` | `string[]` | ✅ | 名前リスト（例: 太郎, 花子, 一郎...） |
| `lastGenerated` | `string` | ❌ | 最後に生成された社員名 |
| `isCustom` | `boolean` | ✅ | ユーザーがカスタム設定した名前か |

**生成ルール**: `nameList[random] + givenNameList[random]` の組み合わせ。
ユーザーが VS Code 設定からカスタム名を指定可能。

**State**: 永続化は VS Code GlobalState で管理。
Phase 0 プロトタイプでは固定名（例: "社員"）を使用。

---

### FeasibilityEvaluation

各調査項目のフィージビリティ評価（技術フィージビリティレポート用）。

各調査項目のフィージビリティ評価（技術フィージビリティレポート用）。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `itemId` | `string` | ✅ | 調査項目 ID (e.g., "copilot-state-detection") |
| `itemName` | `string` | ✅ | 調査項目名 |
| `approaches` | `Approach[]` | ✅ | 検討したアプローチのリスト |
| `conclusion` | `FeasibilityLevel` | ✅ | 総合評価 |
| `recommendation` | `string` | ✅ | Phase 1 への推奨事項 |
| `evaluatedAt` | `timestamp` | ✅ | 評価日時 |

**FeasibilityLevel Values**: `feasible` / `partial` / `not-feasible`

**Approach**:
| フィールド | 型 | 説明 |
|-----------|-----|------|
| `name` | `string` | アプローチ名 |
| `feasibility` | `FeasibilityLevel` | 個別評価 |
| `limitations` | `string[]` | 制約事項リスト |
| `notes` | `string`` | 補足説明 |

## Validation Rules

| ルール | 対象 | 内容 |
|--------|------|------|
| CopilotStatus の値は定義された列挙値のみ許可 | `CopilotState.status` | 未知の状態値は `unknown` にマップ |
| AnimationState 遷移は定義された遷移図に従う | `EmployeeCharacter.animationState` | 不正な遷移は `idle` にフォールバック |
| 調査期間 2 週間以内 | `FeasibilityEvaluation.evaluatedAt` | 基準日から 14 日以内 |
| データ収集はメタデータのみ | `CopilotState` 全体 | プロンプト内容・生成コードの保存禁止 (FR-011) |

## Relationships

```
CopilotState (1) ──監視する──► (1) EmployeeCharacter.animationState
      ↑                                │
      │                                │ (状態変化に応じて)
      │                                ▼
      └── 間接的推論 ──→ FeasibilityEvaluation
           (調査用)
```
