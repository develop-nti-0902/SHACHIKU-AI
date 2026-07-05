---

description: "Phase 0 技術フィージビリティ調査の実装タスク一覧"
---

# Tasks: Phase 0 — 技術フィージビリティ調査

**Input**: Design documents from `specs/001-phase0-feasibility-study/`

**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅, quickstart.md ✅

**Tests**: 本フェーズではテストタスクは含めない（spec.md にテスト要求なし。自動テストは Phase 1 以降で導入）

**Organization**: Phase 0 は調査フェーズのため、3 つの User Story を独立した並行トラックで実施する。
- **US1**: Copilot 状態検知の調査（調査のみ）
- **US2**: プロトタイプ拡張の実装（実装のみ）
- **US3**: 両者の結果を統合し評価（US1 + US2 完了後）

## Phase 1: Setup（プロジェクト初期化）

**Purpose**: VS Code Extension のプロジェクト構造をスキャフォールディングする

- [X] T001 Create VS Code Extension project structure in `extensions/shachiku-ai/` with `package.json`, `tsconfig.json`, `.vscode/launch.json`, `.vscode/tasks.json`
- [X] T002 [P] Configure `package.json` with extension manifest: publisher, activation events (`onStartupFinished`), contributes.commands (3 コマンド), contributes.configuration (2 設定), contributes.views
- [X] T003 [P] Install dependencies: `@types/vscode`, TypeScript, and configure `tsconfig.json` with strict mode
- [X] T004 Create extension entry point `src/extension.ts` with `activate()` / `deactivate()` skeleton and command registrations (`shachiku-ai.showPanel`, `shachiku-ai.hidePanel`, `shachiku-ai.togglePanel`)

**Checkpoint**: `F5` で Extension Development Host が起動し、コマンドパレットに 3 つの社畜AIコマンドが表示される

---

## Phase 2: Foundational（WebView パネル基盤）

**Purpose**: 全ての User Story に先立つ拡張機能のコア基盤（WebView パネル管理）

**⚠️ CRITICAL**: US2 の作業はこの Phase に依存する

- [ ] T005 Implement `src/panel.ts` — WebViewPanel manager responsible for:
  - Creating the WebView panel in the bottom-right area (240×160 default)
  - Managing panel lifecycle (create, reveal, dispose)
  - Post-message dispatcher (setAnimationState, setCharacterName, setStateText, setVisibility)
  - Message receiver (ready, characterClicked)
- [ ] T006 [P] Create `media/index.html` — WebView entry point with:
  - Canvas element for character rendering
  - State text display area
  - `acquireVsCodeApi()` initialization
  - `window.addEventListener('message', ...)` listener with command switch
  - `ready` message sent on DOMContentLoaded
- [ ] T007 [P] Create `media/style.css` — WebView styling with:
  - Office background (CSS gradient or solid color)
  - Canvas container positioning
  - State text styling (bottom of panel)
  - `image-rendering: pixelated` for crisp pixel art

**Checkpoint**: VS Code 右下に空の WebView パネルが表示される（240×160）

---

## Phase 3: User Story 1 — Copilot 状態検知の調査 (Priority: P1) 🔬

**Goal**: VS Code 公開 API から Copilot 状態を検知する方法を網羅的に調査し、各アプローチの feasibility を評価する

**Independent Test**: `src/statusProvider.ts` を実装し、Extension Host の開発者コンソールに各 API の応答が出力されることを確認できる

**このトラックは US2 と並行して実施可能**

### Implementation for User Story 1

- [ ] T008 [P] [US1] Implement `src/statusProvider.ts` — Approach 1: `vscode.lm.selectChatModels({ vendor: 'copilot' })` で Copilot モデル利用可否を確認し、結果をコンソールに出力する
- [ ] T009 [P] [US1] Implement Approach 2: `vscode.chat.createChatParticipant` で自前の ChatParticipant `shachiku-ai.monitor` を作成し、リクエスト受信 → sendRequest → 応答完了のライフサイクルをコンソールに記録する
- [ ] T010 [P] [US1] Implement Approach 3: `vscode.workspace.onDidChangeTextDocument` でエディタ変更イベントを監視し、変更量・頻度をバッファリングして Copilot アクティビティを推論する基礎コードを実装する
- [ ] T011 [P] [US1] Implement Approach 4: `vscode.languages.registerInlineCompletionItemProvider` で補完トリガーを監視し、`triggerKind` (Invoke/Automatic) を記録する
- [ ] T012 [P] [US1] Implement Approach 5: `vscode.tasks.onDidStartTask` / `onDidEndTask` でタスク開始・終了を検知し、コンソールに記録する
- [ ] T013 [US1] Implement Approach 6 (optional): `vscode.lm.getAccessInformation` で Copilot モデルへのアクセス権限を確認する

**Checkpoint**: コマンドパレット → 「開発者: コンソールの切り替え」で各アプローチのログが出力されている

---

## Phase 4: User Story 2 — プロトタイプ実装 (Priority: P1) 🖌️

**Goal**: WebView ベースのプロトタイプ拡張に社員キャラクターを表示し、8 種類のアニメーション（7状態＋クリック反応）を再生できることを確認する

**Independent Test**: WebView パネルに出勤アニメーションが表示され、状態変更メッセージを送信すると対応するアニメーションが再生されることを確認できる

**このトラックは US1 と並行して実施可能（Phase 2 完了後）**

### Implementation for User Story 2

- [ ] T014 [P] [US2] Implement Canvas 2D character rendering in `media/canvas.js`:
  - `requestAnimationFrame` ベースのアニメーションループ
  - ドット絵パターンデータを 2D 配列で保持し、`ctx.fillRect()` で描画
  - キャラクターの状態管理（currentState, position, facingRight）
  - アニメーションフレーム切り替えロジック
- [ ] T015 [P] [US2] Implement `commuting_in` animation: キャラクターが左から中央に歩いて移動するアニメーション
- [ ] T016 [P] [US2] Implement `working` animation: キーボードを叩くタイピングモーション（腕の上下運動）
- [ ] T017 [P] [US2] Implement `coffee_break` animation: コーヒーカップに手を伸ばして飲む動作
- [ ] T018 [P] [US2] Implement `error` animation: 机に突っ伏して頭を抱える動作
- [ ] T019 [P] [US2] Implement `celebrating` animation: 小さなガッツポーズ
- [ ] T020 [P] [US2] Implement `overtime` animation: 疲れた表情＋ため息（肩を落とす）
- [ ] T021 [P] [US2] Implement `commuting_out` animation: 荷物をまとめて右に歩いていく
- [ ] T022 [P] [US2] Implement `react_click` animation: 振り返りリアクション（任意の状態から割り込み可能、終了後復帰）
- [ ] T023 [US2] Implement `nameGenerator.ts`: 日本企業風のランダム社員名生成（リスト定義 + ランダム選択）。Phase 0 では固定名 "社員" を使用し、関数のみ実装。生成した名前を `panel.ts` 経由で WebView に `setCharacterName` メッセージとして送信し、キャラクター名として表示する
- [ ] T024 [US2] Implement mouse click handler: Canvas クリック検出 → `acquireVsCodeApi().postMessage({ command: 'characterClicked' })` → 拡張機能側で `react_click` を発行
- [ ] T025 [US2] Wire up `extension.ts` ↔ `panel.ts`: activate() で panel.ts を初期化し、パネル表示時に出勤アニメーションを発行。dispose() でクリーンアップ

**Checkpoint**: コマンドパレット → 「社畜AI: 表示/非表示切替」でトグル動作確認。キャラクタークリックでリアクション

---

## Phase 5: User Story 3 — 調査結果の評価・判断 (Priority: P1) 📋

**Goal**: US1 の調査結果を技術フィージビリティレポートとして文書化し、Phase 1（MVP）への移行判断を行う

**Independent Test**: 技術フィージビリティレポートが `docs/` 配下に作成され、Go/No-Go 判断が記載されていることを確認できる

**⚠️ このトラックは US1 と US2 の完了後に実施する**

### Implementation for User Story 3

- [ ] T026 [US3] Compile research results from US1 into `docs/TECHNICAL_SPEC.md` — 各 Approach の feasibility、採用可否、推奨アプローチを追記。Section 5 の状態検知方式をハイブリッド推論に更新
- [ ] T027 [US3] Update `docs/SPECIFICATION.md` — リスク R-01 の対策案を Phase 0 結果で更新。Section 4.2 の状態検知対象に注釈追加。開発ロードマップ（Section 8）の Phase 0 を完了マーク
- [ ] T028 [US3] Document edge cases from actual testing: Copilot 未インストール時の動作、複数セッション状態、起動直後の競合、WebView リソース制限
- [ ] T029 [US3] Make Phase 1 (MVP) Go/No-Go decision based on research.md conclusion and document it in `docs/TECHNICAL_SPEC.md` Status section
- [ ] T030 [US3] Run `quickstart.md` validation: Execute all 6 scenarios and record pass/fail results in a validation log

**Checkpoint**: `docs/` 配下の全ファイルが更新され、Phase 1 移行の判断根拠が明確に文書化されている

---

## Phase 6: Polish & Integration

**Purpose**: Phase 0 全体の整合性を確認し、未完成部分を補完する

- [ ] T031 [P] Add `vscode-reduce-motion` accessibility support: アニメーションループの開始前に `context.extension.vscode.reducedMotion()` を確認し、有効時は静止フレームのみ表示
- [ ] T032 [P] Implement `onDidChangeViewState` handler in `panel.ts`: WebView 非表示時に `cancelAnimationFrame` でアニメーションループを停止、再表示時に再開
- [ ] T033 [P] Implement `onDidDispose` cleanup in `canvas.js`: 全イベントリスナー解除、アニメーションループ停止
- [ ] T034 Ensure FR-011 compliance: 確認 — statusProvider.ts でプロンプト内容・生成コードを一切キャプチャしていないこと
- [ ] T035 Final review: 全シナリオ (quickstart.md Scenarios 1-6) の実施結果を統合し、`research.md` の総合評価を確定

---

## 依存関係と実行順序

### Phase Dependencies

```mermaid
graph TD
    P1[Phase 1: Setup] --> P2[Phase 2: Foundational]
    P2 --> US1[Phase 3: US1 - Copilot調査]
    P2 --> US2[Phase 4: US2 - プロトタイプ]
    US1 --> US3[Phase 5: US3 - 評価判断]
    US2 --> US3
    US3 --> P6[Phase 6: Polish]
```

### 並行実行の機会

| Phase | 並行タスク | 前提 |
|-------|-----------|------|
| Phase 1 | T002, T003 は [P] 並行可能 | なし |
| Phase 3 (US1) | T008–T012 は全て [P] 並行可能 | Phase 1, 2 完了 |
| Phase 4 (US2) | T014–T022 は全て [P] 並行可能（キャンバス実装後にアニメーション追加） | Phase 1, 2 完了 |
| Phase 6 | T031, T032, T033 は [P] 並行可能 | Phase 3-5 完了 |

### US1 と US2 の並行実行

US1（調査）と US2（プロトタイプ実装）は独立した作業のため、Phase 2（WebView 基盤）完了後は並行して実施可能。US3（評価判断）は両方の結果を必要とするため、US1 と US2 の両方が完了するまで着手できない。

### 推奨実行順（シングルデベロッパー）

```
Phase 1 (T001-T004) → Phase 2 (T005-T007) → 
  US1: T008-T013 + US2: T014-T025 を交互 or 任意順 →
  US3: T026-T030 → Phase 6: T031-T035
```

### MVP スコープ

Phase 0 の MVP は **User Story 2（プロトタイプ実装）** 単独でも成立する。Copilot 状態検知（US1）が不可能でも、WebView + アニメーションの技術的可行性は検証可能であり、Phase 1 移行判断の 50% の材料となる。
