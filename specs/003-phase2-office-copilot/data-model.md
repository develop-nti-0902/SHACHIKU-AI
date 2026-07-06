# Data Model — Phase 2: オフィス再現 & Copilot 統合改善

**Created**: 2026-07-06 | **Spec**: [spec.md](./spec.md) | **Phase 1 Data Model**: [data-model.md](../002-phase1-mvp/data-model.md)

> **Note**: Phase 1 の全エンティティを継承し、Phase 2 では以下を追加・拡張する:
> - `OfficeBackground` / `Zone` / `TimeOfDay` — オフィス再現関連
> - `MonitorSignal` / `MonitorKind` 拡張 — マルチシグナル統合
> - `OfficeConfig` — 拡張設定

## Entities

### CopilotStatus (列挙型、Phase 1 から継承、変更なし)

GitHub Copilot の推定動作状態。詳細は Phase 1 data-model.md 参照。

| 値 | 説明 |
|----|------|
| `idle` | 待機中 / 非アクティブ |
| `working` | コード生成中と推定 |
| `complete` | 応答完了と推定 |
| `error` | エラー発生と推定 |

### AnimationState (列挙型、Phase 1 から継承、変更なし)

社員キャラクターのアニメーション状態。9 状態を継承。
詳細は Phase 1 data-model.md 参照。

### MonitorKind (列挙型、Phase 2 で拡張)

Phase 1 の 5 種に `status_bar` を追加。

| 値 | 対応するモニター | Phase |
|----|----------------|-------|
| `copilot_access` | CopilotAccessChecker (`lm.selectChatModels`) | Phase 1 |
| `editor_activity` | EditorActivityMonitor (`onDidChangeTextDocument`) | Phase 1 |
| `inline_completion` | CompletionTriggerMonitor (InlineCompletionItemProvider) | Phase 1 |
| `task_state` | TaskStateMonitor (`onDidStartTask`/`onDidEndTask`) | Phase 1 |
| `chat_participant` | ChatParticipantMonitor (createChatParticipant) | Phase 1 |
| `status_bar` | StatusBarMonitor (Copilot Status Bar 観測) | **Phase 2 追加** |

### MonitorSignal (Phase 2 新規)

各モニターが InferenceEngine に報告する状態シグナル。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `monitorKind` | `MonitorKind` | ✅ | シグナルを発行したモニター種別 |
| `estimatedStatus` | `CopilotStatus` | ✅ | このモニターが推定する状態 |
| `confidence` | `number (0.0〜1.0)` | ✅ | このモニターの信頼度 |
| `timestamp` | `number` | ✅ | シグナル発行時刻 (Date.now()) |
| `sourceDescription` | `string` | ❌ | シグナル生成の簡単な説明（ログ用） |

**信頼度基準 (FR-706)**:

| モニター種別 | ベース信頼度 | 根拠 |
|-------------|------------|------|
| `status_bar` | 0.9 | Status Bar の表示状態は Copilot 内部状態を直接反映（公開 API 範囲内で取得できた場合） |
| `task_state` | 0.85 | VS Code Task API は確定的な状態通知を提供 |
| `chat_participant` | 0.7 | 自前 ChatParticipant のライフサイクルは正確だが、ユーザーの実際の Copilot 使用との紐付けは間接的 |
| `copilot_access` | 0.5 | 利用可能性の確認のみ、状態検知は不可 |
| `editor_activity` | 0.6 | ヒューリスティック推論（Phase 1 から継承、最も不確実） |
| `inline_completion` | 0.4 | 補完トリガーのみ記録、補助指標 |

### InferenceState (Phase 1 から拡張)

`InferenceEngine` の内部状態。Phase 2 ではマルチシグナル統合のためフィールドを拡張。

| フィールド | 型 | 必須 | 説明 | Phase |
|-----------|-----|------|------|-------|
| `estimatedStatus` | `CopilotStatus` | ✅ | 現在の推定状態（全モニターの加重平均後） | 1 |
| `confidence` | `number (0.0〜1.0)` | ✅ | 推定の確信度 | 1 |
| `lastActivityTime` | `timestamp` | ✅ | 最後にアクティビティを検知した時刻 | 1 |
| `lastTransitionTime` | `timestamp` | ✅ | 最後に状態遷移が発生した時刻 | 1 |
| `activeMonitors` | `MonitorKind[]` | ✅ | 現在アクティブなモニター一覧 | 1 |
| `signals` | `MonitorSignal[]` | ❌ | 現在のラウンドで収集された全モニターシグナル | **Phase 2 追加** |
| `signalHistory` | `MonitorSignal[]` | ❌ | 直近 50 件のシグナル履歴（デバッグ用） | **Phase 2 追加** |

### Zone (Phase 2 新規)

社員が位置するオフィス内のエリア。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `id` | `ZoneId` | ✅ | ゾーン識別子 |
| `label` | `string` | ✅ | ゾーン名（表示用、例：「デスク」「給湯室」） |
| `position` | `{x: number, y: number}` | ✅ | ゾーンの基準座標（キャンバス上の位置） |
| `width` | `number` | ✅ | ゾーンの幅 |
| `height` | `number` | ✅ | ゾーンの高さ |

**ZoneId Values**:

| 値 | ラベル | 説明 |
|----|--------|------|
| `desk` | デスク | 社員の作業位置（PC・書類・コーヒーカップ） |
| `break_area` | 給湯室 | コーヒーブレイク時の滞在位置 |
| `entrance` | 入口 | 出勤時の登場位置 |
| `exit` | 出口 | 退勤時の退場位置 |

### TimeOfDay (Phase 2 新規)

現在時刻に基づく時間帯。

| 値 | 時間帯 | 色調フィルター |
|----|--------|--------------|
| `morning` | 5:00〜11:59 | 暖色系（#FFF5E6 オーバーレイ 20%） |
| `afternoon` | 12:00〜16:59 | 白色光（フィルターなし） |
| `evening` | 17:00〜18:59 | 橙色系（#FFE0B2 オーバーレイ 30%） |
| `night` | 19:00〜4:59 | 暗色系（#1A237E オーバーレイ 40% + デスクライト） |

### OfficeBackground (Phase 2 新規)

キャラクターの背後に描画されるオフィス環境。

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `zones` | `Zone[]` | ✅ | オフィス内の全ゾーン定義 |
| `timeOfDay` | `TimeOfDay` | ✅ | 現在の時間帯 |
| `timeBasedLighting` | `boolean` | ✅ | 時間帯演出の有効/無効 |
| `theme` | `OfficeTheme` | ✅ | 背景テーマ（Phase 2 は "default" のみ） |
| `elements` | `OfficeElement[]` | ✅ | 背景構成要素一覧 |

**OfficeTheme Values**: `default` / `night` / `retro`（Phase 2 では `default` のみ実装）

**OfficeElement**:

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| `id` | `string` | ✅ | 要素識別子（例："window", "desk", "pc", "plant"） |
| `type` | `ElementType` | ✅ | 要素種別 |
| `position` | `{x: number, y: number}` | ✅ | 要素の基準座標 |
| `width` | `number` | ✅ | 要素の幅 |
| `height` | `number` | ✅ | 要素の高さ |
| `zIndex` | `number` | ✅ | 描画順序（0=最背面） |

**ElementType Values**: `window` / `desk` / `pc` / `documents` / `coffee_cup` / `plant` / `water_cooler` / `clock` / `light`

### EmployeeCharacter (Phase 1 から拡張)

WebView 内に表示される AI 社員キャラクター。Phase 2 でゾーン移動を追加。

| フィールド | 型 | 必須 | 説明 | Phase |
|-----------|-----|------|------|-------|
| `name` | `string` | ✅ | 社員名 | 1 |
| `animationState` | `AnimationState` | ✅ | 現在のアニメーション状態 | 1 |
| `previousAnimationState` | `AnimationState` | ❌ | 割り込み直前の状態 | 1 |
| `position` | `{x: number, y: number}` | ✅ | オフィス内の位置（Pixel 座標） | 1 |
| `targetPosition` | `{x: number, y: number}` | ❌ | 移動目標位置（ゾーン移動時） | **Phase 2 追加** |
| `currentZone` | `ZoneId` | ❌ | 現在滞在しているゾーン | **Phase 2 追加** |
| `facingRight` | `boolean` | ✅ | 向き（true: 右向き） | 1 |
| `isVisible` | `boolean` | ✅ | WebView 表示状態 | 1 |
| `config` | `AnimationConfig` | ✅ | 現在のアニメーション設定 | 1 |

### InferenceEngine (Phase 2 で拡張)

Phase 1 の責務に加え、マルチシグナル統合を追加。

| 追加責務 | 説明 |
|---------|------|
| マルチシグナル収集 | 全モニター（6 種）から MonitorSignal を収集する |
| 加重平均統合 | 各シグナルの信頼度で加重平均を計算し最終状態を決定する |
| モニター自動フォールバック | 利用不可のモニターを自動検出し、残りのモニターで動作継続 |
| SignalHistory 管理 | 直近 50 件の MonitorSignal をメモリ保持（デバッグ用） |

## Validation Rules

Phase 1 の全ルールを継承し、以下を追加。

| ルール | 対象 | 内容 |
|--------|------|------|
| シグナル統合 | `MonitorSignal[]` | 全モニターのシグナルを信頼度加重平均で統合する。1 つのモニターの signal.confidence が 0 の場合はそのモニターを統合から除外 |
| ゾーン移動 | `EmployeeCharacter.position` | 状態変化時に `AnimationState` → `ZoneId` のマッピングに従い移動する。移動は線形補間（Lerp）でアニメーションする |
| 時間帯更新タイミング | `TimeOfDay` | 拡張機能起動時にのみ計算する。長時間の連続稼働中は再計算しない（表示の一貫性） |
| 背景描画パフォーマンス | OfficeBackground | 背景描画を含めた Canvas 描画全体が 60fps を維持すること。背景レイヤーの再描画は変更があった場合のみ行う（ダーティフラグ管理） |
| プロンプト非キャプチャ | ChatParticipantMonitor | リクエスト傍受時もプロンプト内容の保存は禁止 (FR-502) |
| Status Bar フォールバック | StatusBarMonitor | API 利用不可時は静かにモニターを無効化し、他のモニターで動作継続 (FR-703) |

## State Transition Diagrams

### AnimationState → Zone マッピング (Phase 2 追加)

```
AnimationState       → ZoneId         → 画面上の動作
─────────────────────────────────────────────────
commuting_in         → entrance       → 左端から登場
                       (移動中)       → デスクまで歩く
                       desk           → デスクに着席
idle                 → desk          → デスクで待機
working              → desk          → デスクでタイピング
coffee_break         → break_area    → 給湯室に移動、コーヒー
error                → desk          → デスクで机に突っ伏す
celebrating          → desk          → デスクでガッツポーズ
overtime             → desk          → デスクで疲れた様子
commuting_out        → desk          → デスクから立ち上がる
                       (移動中)      → 出口まで歩く
                       exit          → 右端から退場
react_click          → (現在位置)    → その場で振り返り
```

### マルチシグナル統合フロー (Phase 2 新規)

```
各モニター (6種)
    │
    │ MonitorSignal { monitorKind, estimatedStatus, confidence, timestamp }
    ▼
InferenceEngine.collectSignals()
    │
    │ 全シグナルを収集・正規化
    ▼
InferenceEngine.integrateSignals()
    │
    │ 1. 信頼度が 0 のモニターを除外
    │ 2. 各状態 (idle/working/complete/error) の加重スコアを計算
    │    score(status) = Σ(monitor.confidence) for each monitor reporting that status
    │ 3. 最大スコアの状態を最終推定状態とする
    │ 4. 最終信頼度 = max(score) / Σ(all confidences)
    ▼
最終状態決定 (confidence >= 0.6 → 通知)
    │
    ▼
PanelManager → WebView (アニメーション反映)
```

## Relationships

```
InferenceEngine (1)
├── CopilotAccessChecker (1)     ────  Copilot 利用可能性確認
├── EditorActivityMonitor (1)    ────  編集バッファ分析（Phase 1 継承）
├── CompletionTriggerMonitor (1) ────  補完トリガー監視（Phase 1 継承）
├── TaskStateMonitor (1)         ────  タスク状態の確定的検知（Phase 2 本格活用）
├── ChatParticipantMonitor (1)   ────  Chat リクエスト傍受（Phase 2 自動化改善）
└── StatusBarMonitor (1)         ────  Copilot Status Bar 監視 [Phase 2 新規]
         │
         │ signals: MonitorSignal[] (加重平均統合)
         ▼
    OfficeStateManager (1) [Phase 2 新規]
         │
         ├── timeOfDay: TimeOfDay (現在時刻→時間帯)
         ├── theme: OfficeTheme (背景テーマ)
         └── zones: Zone[] (ゾーン定義)
              │
              ▼
    EmployeeCharacter (1)
         ├── currentZone: ZoneId (現在位置)
         ├── targetPosition (移動目標)
         └── animationState (現在のアニメーション)
              │
              ▼
    PanelManager (1)
         │ postMessage({ command, data })
         ▼
    WebView (Canvas 2 層描画)
         ├── BackgroundLayer (OfficeBackground 描画)
         └── CharacterLayer (EmployeeCharacter 描画 + アニメーション)
