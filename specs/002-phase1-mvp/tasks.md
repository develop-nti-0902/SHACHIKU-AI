---

description: "Phase 1 MVP の実装タスク一覧 — 状態連動・設定制御・エッジケース対応"
---

# Tasks: Phase 1 — MVP（最小 viable 製品）

**Input**: Design documents from `specs/002-phase1-mvp/`

**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅, quickstart.md ✅

**Tests**: 本フェーズではテストタスクを含める（spec.md SC-109: カバレッジ 70% 以上, DoD-007: 3 層テスト必須, Constitution V: テスト品質保証）

**Organization**: 3 つの User Story は全て Priority P1。Phase 2 (Foundational) 完了後、各 US を順次実装する。

**Path Convention**: 全ソースコードは `extensions/shachiku-ai/` 配下（単一プロジェクト）

---

## Phase 1: Setup（テスト基盤初期化）

**Purpose**: テストフレームワークの導入とテストディレクトリ構造の作成

- [X] T001 Install test dependencies — `vitest`, `@vscode/test-electron`, `@vitest/coverage-v8` を devDependencies に追加し `npm install` を実行（`extensions/shachiku-ai/package.json`）
- [X] T002 [P] Create `extensions/shachiku-ai/vitest.config.ts` — vitest 設定ファイル。TypeScript 設定の継承、`tests/` ディレクトリの指定、coverage 設定（v8, 目標 70%）, `@vscode/test-electron` の環境設定を含む
- [X] T003 [P] Update `extensions/shachiku-ai/tsconfig.json` — `tests/` ディレクトリを `include` に追加し、テストファイルが型チェック対象となるようにする
- [X] T004 [P] Update `extensions/shachiku-ai/.vscode/launch.json` — Extension Development Host の起動設定に加え、テスト実行タスク（vitest run）を追加する
- [X] T005 [P] Create `extensions/shachiku-ai/tests/` directory structure — `tests/unit/` および `tests/integration/` ディレクトリを作成し、各ディレクトリに `.gitkeep` を配置する

**Checkpoint**: `npx vitest run` がエラーなく実行され（テストはまだ 0 件）、カバレッジレポートが出力される

---

## Phase 2: Foundational（コア基盤コンポーネント）

**Purpose**: 全ての User Story に先立つ拡張機能のコア基盤。`InferenceEngine` のインターフェース定義、`animator.ts`、Spritesheet、Canvas 更新、Panel 拡張、Extension 統合を含む。

**⚠️ CRITICAL**: 全ての User Story はこの Phase に依存する

- [X] T006 [P] Create `extensions/shachiku-ai/src/inferenceEngine.ts` — `InferenceEngine` クラスのスケルトンを作成。公開インターフェース（`initialize()`, `estimate()`, `onStateChange()`, `reset()`, `dispose()`）と内部状態（`estimatedStatus`, `confidence`, `lastActivityTime`, `lastTransitionTime`）を定義する。data-model.md の `InferenceState` エンティティに準拠
- [X] T007 [P] Create `extensions/shachiku-ai/src/animator.ts` — アニメーション状態管理クラス `Animator` を作成。9 状態の遷移ロジック（data-model.md の状態遷移図に準拠）、単発アニメーションの自動復帰タイマー（`commuting_in`/`error`/`celebrating`/`commuting_out` → `idle`, `react_click` → `previousAnimationState`）、割り込み管理（任意の状態から `react_click` を受け付け、終了後復帰）を実装する
- [X] T008 [P] Create Spritesheet asset — Aseprite で `extensions/shachiku-ai/media/sprites/shachiku-employee-spritesheet.png` を作成（48×64px × 18 フレーム = 864×64px）。research.md の Spritesheet レイアウト仕様に従い、Phase 0 のプログラム描画パターンを参照して 9 状態各 2 フレームを配置する。Indexed Color PNG 形式
- [X] T009 Update `extensions/shachiku-ai/media/canvas.js` — Phase 0 のプログラム描画に加え、Spritesheet 読み込み・描画モードを追加する。`Image` オブジェクトで Spritesheet をロードし、`ctx.drawImage()` で該当フレームを切り出して描画する。`setAnimationSpeed` メッセージを受信した際にアニメーション速度を変更する。`setPanelSize` で Canvas サイズを変更する。`setReducedMotion` でアニメーションを無効化する
- [X] T010 Update `extensions/shachiku-ai/media/index.html` — WebView HTML に設定項目表示のためのデータ属性または隠し要素を追加し、`setAnimationSpeed`, `setPanelSize`, `setDebugLogging`, `setReducedMotion` の各メッセージに対応したハンドラーを `window.addEventListener('message', ...)` 内に追加する
- [X] T011 Update `extensions/shachiku-ai/media/style.css` — パネルサイズ変更に対応するため、`#character-canvas` の width/height を可変にし、`#app` のレイアウトを `small` (240×160) / `medium` (320×213) / `large` (480×320) の 3 段階で切り替えられるように CSS クラスを追加する
- [X] T012 Update `extensions/shachiku-ai/src/panel.ts` — Phase 1 向けに拡張:
  - `setAnimationSpeed`, `setPanelSize`, `setDebugLogging`, `setReducedMotion` の 4 つの新規メッセージ送信メソッドを追加（contracts/message-protocol.md 準拠）
  - `vscode.workspace.onDidChangeConfiguration` を購読し、設定変更を検知して WebView に反映する
  - パネルサイズ変更時に `panel.webview` の options を更新する
  - レート制限（FR-305: 1 秒間に 10 回以上のトグル防止）を実装
  - `ready` メッセージ受信時に全設定値を一度に送信する `syncAllSettings()` メソッドを追加
- [X] T013 Update `extensions/shachiku-ai/src/extension.ts` — Phase 1 向けに拡張:
  - `StatusProvider` に代わり `InferenceEngine` を初期化し、`panelManager` と連携させる
  - `InferenceEngine.onStateChange()` のコールバックで `panelManager.postMessage('setAnimationState', ...)` を呼び出す
  - `nameGenerator.generateName()` を初回起動時に呼び出し、`shachiku-ai.characterName` が未設定の場合のみ設定する（FR-303）
  - `deactivate()` で `InferenceEngine` の `dispose()` を呼び出す

**Checkpoint**: F5 で Extension Development Host が起動し、Spritesheet ベースの社員キャラクターが表示される。ただし推論エンジンは全モニター未実装のため idle 固定

---

## Phase 3: User Story 1 — 開発者が AI 社員の状態連動を体験する (Priority: P1) 🔄

**Goal**: Copilot 状態検知のハイブリッド推論エンジンを実装し、社員のアニメーションが Copilot アクティビティに応じて自動遷移するようにする

**Independent Test**: Copilot Chat にタスクを依頼すると、社員が「出勤→作業(タイピング)→完了(ガッツポーズ)→退勤」の一連のアニメーションを自動再生する。エラー発生時はエラーアニメーションを再生する。10 分以上操作なしで退勤する

**Tests for User Story 1** ⚠️

- [X] T014 [P] [US1] Write unit test for `InferenceEngine` — `CopilotAccessChecker` モジュールのテスト: `lm.selectChatModels` がモデル一覧を返す場合/空を返す場合の分岐を `tests/unit/inferenceEngine.test.ts` に実装する
- [X] T015 [P] [US1] Write unit test for `InferenceEngine` — `EditorActivityMonitor` モジュールのテスト: 編集バッファが 200 エントリ上限で古いエントリから削除されること、30 秒経過したエントリが削除されることを検証する
- [X] T016 [P] [US1] Write unit test for `Animator` — アニメーション状態遷移図のテスト: 全 9 状態の遷移が data-model.md の状態遷移図に従うこと、不正な遷移が `idle` にフォールバックすること、`react_click` 割り込み後に直前状態に復帰することを検証（`tests/unit/animator.test.ts`）
- [X] T017 [US1] Write integration test for Extension ↔ WebView message protocol — `tests/integration/messageProtocol.test.ts` に Extension Host 上でのメッセージパッシング検証を実装。`setAnimationState` メッセージ送信 → WebView 応答確認、`characterClicked` 受信 → `react_click` 発行の一連のフローを `@vscode/test-electron` で検証する

**Implementation for User Story 1**

- [X] T018 [P] [US1] Implement `CopilotAccessChecker` in `src/inferenceEngine.ts` — `vscode.lm.selectChatModels({ vendor: 'copilot' })` をラップし、Copilot モデルの利用可否を確認する。結果を `activeMonitors` に記録する。Phase 0 の T008 コードを流用
- [X] T019 [P] [US1] Implement `EditorActivityMonitor` in `src/inferenceEngine.ts` — `vscode.workspace.onDidChangeTextDocument` イベントを監視し、編集バッファ（最大 200 エントリ / 直近 30 秒）を管理する。Phase 0 の T010 (approach 3) コードをベースに、200 エントリ上限・30 秒時間枠の制約を追加。`estimate()` から参照可能な形で公開する
- [X] T020 [P] [US1] Implement `CompletionTriggerMonitor` in `src/inferenceEngine.ts` — `vscode.languages.registerInlineCompletionItemProvider` で補完トリガーを監視し、`triggerKind` を記録して推論エンジンの補助指標として提供する。Phase 0 の T011 (approach 4) コードを流用
- [X] T021 [P] [US1] Implement `TaskStateMonitor` in `src/inferenceEngine.ts` — `vscode.tasks.onDidStartTask` / `onDidEndTask` を購読し、タスク状態を管理する。Phase 0 の T012 (approach 5) コードを流用。社員アニメーションの独立した状態入力として利用する
- [X] T022 [P] [US1] Implement `ChatParticipantMonitor` in `src/inferenceEngine.ts` — `vscode.chat.createChatParticipant('shachiku-ai.monitor', ...)` を作成し、自前参加者のリクエストライフサイクルを推論の参考指標として提供する。Phase 0 の T009 (approach 2) コードを流用
- [X] T023 [US1] Implement `InferenceEngine.estimate()` — 全モニターの入力を統合し、data-model.md の状態推定ルール（research.md Topic 3 参照）に基づいて Copilot 状態を `idle`/`working`/`complete`/`error` の 4 値に推定する。信頼度（0.0〜1.0）を計算し、閾値 0.6 以上の場合のみ `onStateChange` コールバックを発火する
- [X] T024 [US1] Implement state text display (FR-108) — `InferenceEngine` の状態変化に応じてパネル下部の状態テキストを更新: idle→"待機中", working→"コーディング中…", complete→"タスク完了！", error→"エラー対応中…"。信頼度が低い場合（< 0.6）は状態遷移せずテキストのみ更新する。`setStateText` メッセージを `panel.ts` 経由で送信
- [X] T025 [US1] Implement timeout-based transitions — 30 秒以上 `working` 継続で `coffee_break` を挿入（1 サイクル後 `working` 復帰）、120 秒以上継続で `overtime` に遷移、10 分以上 idle 継続で `commuting_out` を発行。全てのタイムアウトは `animator.ts` の状態管理と連携する

**Checkpoint**: Copilot 利用時、社員が「出勤→作業→コーヒーブレイク/残業→完了→退勤」のアニメーションを自動再生する。全テスト (T014-T017) が PASS する

---

## Phase 4: User Story 2 — 開発者が設定や表示を制御する (Priority: P1) ⚙️

**Goal**: 5 つの設定項目（panelVisible, characterName, animationSpeed, panelSize, debugLogging）を VS Code 設定 UI から変更可能にし、変更が即座にパネルに反映されるようにする

**Independent Test**: VS Code 設定画面で各設定を変更すると、パネルの表示・社員名・アニメーション速度・サイズが即座に変化する。コマンドパレットから表示/非表示をトグルできる

**Tests for User Story 2** ⚠️

- [X] T026 [P] [US2] Write unit test for `nameGenerator.ts` — `generateName()` が名字＋名前の形式で文字列を返すこと、`isValidCustomName()` が 1〜20 文字の入力を正しく検証することを確認（`tests/unit/nameGenerator.test.ts`）
- [X] T027 [P] [US2] Write unit test for `panel.ts` configuration handling — 設定変更イベント（`onDidChangeConfiguration`）が正しく検知され、対応するメッセージ（`setAnimationSpeed`, `setPanelSize`）がパネルに送信されることをモックで検証する（`tests/unit/panel.test.ts`）

**Implementation for User Story 2**

- [X] T028 [P] [US2] Add 3 new configuration items to `extensions/shachiku-ai/package.json` — `contributes.configuration.properties` に以下を追加: `shachiku-ai.animationSpeed` (number, 0.5〜2.0, default 1.0), `shachiku-ai.panelSize` (enum: "small"/"medium"/"large", default "small"), `shachiku-ai.debugLogging` (boolean, default false)。既存の `panelVisible`, `characterName` と合わせて計 5 項目にする
- [X] T029 [P] [US2] Enable `nameGenerator.ts` for first-run default name — `extension.ts` の `activate()` 内で、`context.globalState.get('nameInitialized')` が false の場合のみ `generateName()` を呼び出し、その結果を `shachiku-ai.characterName` のデフォルト値として VS Code 設定に書き込む。`context.globalState.update('nameInitialized', true)` で初期化済みフラグを保存する。既存の手動設定値を上書きしないよう `Inspect first / user value` を確認する
- [X] T030 [US2] Implement configuration change handler in `panel.ts` — `vscode.workspace.onDidChangeConfiguration` で `shachiku-ai` 設定の変更を検知し、該当するメッセージ（`setAnimationSpeed` / `setPanelSize` / `setCharacterName` / `setDebugLogging`）を WebView に送信する。`e.affectsConfiguration('shachiku-ai.animationSpeed')` 等でフィルタリングする
- [X] T031 [US2] Implement animation speed control in `canvas.js` — `setAnimationSpeed` メッセージを受信したら `FRAME_DURATION` 定数を speed 値で除算し、アニメーションフレームの切り替え間隔を変更する（1.0 = 150ms/frame, 2.0 = 75ms/frame, 0.5 = 300ms/frame）
- [X] T032 [US2] Implement panel size switching in `panel.ts` + `canvas.js` — `panel.ts` で `setPanelSize` メッセージ受信時に Canvas の width/height 属性を変更し、CSS クラスを切り替える。サイズ対応表: small=240x160, medium=320x213, large=480x320。`panel.ts` 側では `panel.webview` 再作成は行わず、メッセージのみで制御する
- [X] T033 [US2] Implement debug logging toggle — `setDebugLogging` が true の場合のみ `InferenceEngine` が info レベル以上のログを `console.log` に出力する。false の場合、全ログを抑制する。ログ出力はメモリ上に直近 50 行を保持する（Clarification Q3/B）

**Checkpoint**: 設定画面で 5 項目全てが表示され、変更が即座にパネルに反映される。コマンドパレットからのトグルが正常動作。全テスト (T026-T027) が PASS する

---

## Phase 5: User Story 3 — システムがエッジケースで適切に動作する (Priority: P1) 🛡️

**Goal**: Copilot 未インストール環境、reduced motion、パネル非表示/再表示、リソース解放などのエッジケースで拡張機能がエラーなく動作することを保証する

**Independent Test**: Copilot を無効にした状態で VS Code を起動しても拡張機能がエラーなく起動し、社員が idle 状態を維持する。パネル表示/非表示を 10 回連続トグルしてもエラーが発生しない。reduced motion 有効時にアニメーションが完全に停止する

**Tests for User Story 3** ⚠️

- [X] T034 [P] [US3] Write unit test for Copilot fallback — `CopilotAccessChecker` が空リストを返した場合に `InferenceEngine` が静かにフォールバック（エラーログなし、idle 状態維持）することを検証する（`tests/unit/edgeCases.test.ts`）
- [X] T035 [P] [US3] Write integration test for edge cases — `@vscode/test-electron` で以下を検証: (a) パネル dispose → recreate のライフサイクル, (b) トグル連打時のレート制限動作, (c) `deactivate()` 後のリソース解放確認（`tests/integration/edgeCases.test.ts` を新規作成）

**Implementation for User Story 3**

- [X] T036 [P] [US3] Implement Copilot fallback in `inferenceEngine.ts` — `CopilotAccessChecker` の結果が空の場合、`InferenceEngine` は全 Copilot 関連モニター（`EditorActivityMonitor` 以外）をスキップする。エラーログは出力せず、`activeMonitors` から該当モニターを除外するだけで静かにフォールバックする（EC-01, EC-02 対応）
- [X] T037 [US3] Implement confidence-based session conflict handling for `InferenceEngine` — 複数の Copilot セッション（Chat + インライン補完）が同時に動作する場合の推定状態の信頼度を区別して管理する。`EditorActivityMonitor` の編集バッファにトリガー種別を記録し、`estimate()` で最も信頼度の高いセッションの状態を優先する（EC-03 対応）
- [X] T038 [P] [US3] Implement rate limiting in `panel.ts` — パネル表示/非表示トグルのレート制限: 1 秒間のスライディングウィンドウ内で 10 回以上の `show()` / `hide()` / `toggle()` 呼び出しを検知した場合、それ以降の呼び出しを 1 秒間ブロックする。`setTimeout` でブロック解除。ブロック中は `console.warn` に警告を出力する（FR-305）
- [X] T039 [P] [US3] Implement reducedMotion support in `canvas.js` — `setReducedMotion({ enabled: true })` 受信時に `cancelAnimationFrame` でアニメーションループを完全に停止する。最初のフレーム（idle の静止状態）のみ描画して固定表示にする。`enabled: false` でアニメーションを再開する（FR-304）
- [X] T040 [US3] Ensure proper resource cleanup in `deactivate()` — `extension.ts` の `deactivate()` で以下を確実に解放する: (a) `InferenceEngine.dispose()` で全イベントリスナー解除 + 編集バッファクリア, (b) `PanelManager.dispose()` でパネル破棄 + rAF 停止, (c) 全 `context.subscriptions` の破棄。各 dispose メソッドで null チェックを行い、二重解放を防止する（EC-05, EC-06 対応, US3-AS5）
- [X] T041 [US3] Implement WebView state preservation on hide/show — パネル非表示時: `cancelAnimationFrame` + 全タイマー停止。`setVisibility({ visible: false })` を WebView に送信。再表示時: アニメーションループ再開 + 最新状態からの再描画。`onDidChangeViewState` と連携してシームレスに動作させる（EC-05 対応, US3-AS3）

**Checkpoint**: Copilot 無効環境で起動してもエラーなし。トグル連打でレート制限が動作。reduced motion でアニメーション停止。パネル閉じて開いても状態維持。全テスト (T034-T035) が PASS する

---

## Phase 6: Polish & Cross-Cutting Concerns 🧹

**Purpose**: Phase 0 コードのクリーンアップ、最終検証、ドキュメント更新

- [X] T042 [P] Remove Phase 0 programmatic drawing code from `canvas.js` — Spritesheet 描画が正常に動作していることを確認した上で、`CHARACTER_FRAMES` オブジェクト（プログラム描画ドット絵配列データ）とその関連描画ロジック（`ctx.fillRect()` ベースのフレーム描画）を削除する。Spritesheet 描画モードのみを残す
- [X] T043 [P] Remove Phase 0 `StatusProvider` survey code — `extension.ts` の `activate()` から `StatusProvider` の初期化コードを削除し、`inferenceEngine.ts` が単一の状態管理責任を持つようにする。`statusProvider.ts` ファイルは保持するが、後方互換のコメントを追加し、Phase 2 で完全削除予定であることを明記する
- [X] T044 Update `docs/SPECIFICATION.md` — Phase 1 の完了状態を反映: バージョン 0.2.0→0.3.0、ロードマップの Phase 1 を「完了」に更新、Section 4.2 の状態検知方式を確定版に更新
- [X] T045 Update `docs/TECHNICAL_SPEC.md` — Phase 1 の設計（`InferenceEngine`, Spritesheet, テスト基盤）を反映: アーキテクチャ図の更新、Section 5 の状態検知方式の確定、Section 6 のリスク更新
- [X] T046 Run quickstart.md validation — `specs/002-phase1-mvp/quickstart.md` の全 8 シナリオ（Scenario 1-8）を実施し、合格/不合格を記録する。結果を `docs/validation-log.md` に追記する
- [X] T047 Verify all Definition of Done items — DoD-001〜DoD-007 の全項目を確認し、未達項目があれば最終タスクとして対応する。`tsc --noEmit` 0 エラー、ラインカバレッジ 70%+、全 Acceptance Scenarios PASS を確認する
- [X] T048 Finalize FR-011 compliance audit — `inferenceEngine.ts` と全関連コードでプロンプト内容・生成コード・エディタ内容の保存・外部送信が一切行われていないことを最終確認する。コードレビュー用のチェックリストをコメントとして各ファイルに残す
- [X] T049 Measure WebView memory usage (FR-401) — VS Code の Developer Tools または `process.memoryUsage()` を使用して、アイドル時・アニメーション時・非表示時の WebView メモリ使用量を計測する。DevTools の Performance/Memory タブでヒープスナップショットを取得し、30MB 以下を確認する
- [X] T050 Measure idle CPU usage (FR-402) — VS Code の Developer Tools (Performance タブ) または OS のプロセスモニタリングツール (`top` / `ps`) を使用して、アイドル時（アニメーション停止中）の拡張機能プロセスの CPU 使用率を計測する。0.5% 未満を確認する
- [X] T051 Measure animation CPU usage (FR-403) — VS Code の Developer Tools (Performance タブ) でアニメーション動作中の CPU 使用率を計測する。3% 以下であることを確認する
- [X] T052 Measure installation size (FR-404) — `du -sh extensions/shachiku-ai/ --exclude=node_modules` でインストールサイズを計測する。アセット（Spritesheet PNG 等）を含めて 3MB 以下であることを確認する
- [X] T053 Measure startup time (FR-405) — `console.time` を使用して `activate()` 開始からパネル表示完了までの時間を計測する。3 秒以内であることを確認する

**Checkpoint**: 全 DoD 項目 ✅ PASS。`tsc --noEmit` 0 エラー。ラインカバレッジ 70%+。全パフォーマンス要件 (FR-401〜FR-405) 計測済み。validation-log.md に完了記録あり

---

## 依存関係と実行順序

### Phase Dependencies

```mermaid
graph TD
    P1[Phase 1: Setup] --> P2[Phase 2: Foundational]
    P2 --> P3[Phase 3: US1 - 状態連動]
    P2 --> P4[Phase 4: US2 - 設定制御]
    P3 --> P5[Phase 5: US3 - エッジケース]
    P4 --> P5
    P5 --> P6[Phase 6: Polish]
```

### 並行実行の機会

| Phase | 並行タスク | 前提 |
|-------|-----------|------|
| Phase 1 | T002, T003, T004 は [P] 並行可能 | T001 完了後 |
| Phase 2 | T006, T007, T008 は [P] 並行可能 | Phase 1 完了 |
| Phase 3 (US1) | T014-T016, T018-T022 は全て [P] 並行可能 | Phase 2 完了 |
| Phase 4 (US2) | T026, T028 は [P] 並行可能 | Phase 2 完了、T029 は T026 完了後 |
| Phase 5 (US3) | T034, T036, T038-T039 は [P] 並行可能 | Phase 3, 4 完了 |
| Phase 6 | T042, T043 は [P] 並行可能 | Phase 5 完了 |

### 並行実行の概要

- **Phase 3 (US1)** と **Phase 4 (US2)** は Phase 2 完了後、並行実行可能。両者は独立したコード領域（US1: inferenceEngine.ts + tests, US2: package.json + panel.ts + nameGenerator.ts + tests）を変更するため
- **Phase 5 (US3)** は Phase 3 と Phase 4 の完了を前提とする。パネルトグルのレート制限（T038）は panel.ts に依存、エッジケースの統合テスト（T035）は全機能の実装を待つ
- **Phase 6** は全 Phase 完了後。Phase 0 コードの削除（T042, T043）は他のタスクと競合しない

### 推奨実行順（シングルデベロッパー）

```
Phase 1 (T001-T005) → Phase 2 (T006-T013) →
  Phase 3: T014-T025 (US1) + Phase 4: T026-T033 (US2) を交互 or 任意順 →
  Phase 5: T034-T041 (US3) → Phase 6: T042-T053
```

### MVP スコープ

Phase 1 の MVP は **全 3 User Story の完了** で成立する。ただし、以下の優先順位で段階的に価値を提供可能:

1. **最小スコープ**: Phase 1-2 + Phase 3 (US1) のみ — Spritesheet 表示 + 手動状態遷移（InferenceEngine 未接続時は idle 固定でも WebView として成立）
2. **推奨スコープ**: 上記 + Phase 4 (US2) — 設定と表示制御が加わり、ユーザーが操作可能なプロダクトに
3. **完全スコープ**: 上記 + Phase 5 (US3) + Phase 6 — 全エッジケース対応、テスト完了、品質保証済み

---

## タスク合計: 53 件

### User Story 別タスク数

| フェーズ | タスク数 | 内訳 |
|---------|---------|------|
| Phase 1: Setup | 5 | テスト基盤 |
| Phase 2: Foundational | 8 | コアコンポーネント |
| Phase 3: US1 — 状態連動 | 12 | テスト 4 + 実装 8 |
| Phase 4: US2 — 設定制御 | 8 | テスト 2 + 実装 6 |
| Phase 5: US3 — エッジケース | 8 | テスト 2 + 実装 6 |
| Phase 6: Polish | 12 | クリーンアップ + 検証 + パフォーマンス計測 |
| **合計** | **53** | |

### 並行機会

- **Phase 1**: 3 タスクが [P] 並行可能
- **Phase 2**: 3 タスクが [P] 並行可能
- **Phase 3**: 9 タスクが [P] 並行可能（テスト 3 + 実装 6）
- **Phase 4**: 4 タスクが [P] 並行可能（テスト 1 + 実装 3）
- **Phase 5**: 4 タスクが [P] 並行可能（テスト 1 + 実装 3）
- **Phase 6**: 2 タスクが [P] 並行可能
- **Phase 3 と Phase 4**: 相互に並行実行可能（別ファイル領域）

### 各 User Story の独立テスト基準

| Story | テスト基準 |
|-------|-----------|
| **US1** | Copilot Chat でタスク依頼 → 社員が「出勤→作業→完了→退勤」のアニメーションを自動再生。エラー時エラーアニメーション |
| **US2** | 設定画面の 5 項目が表示され変更が即時反映。コマンドトグルが正常動作。社員名が初回起動時にランダム生成される |
| **US3** | Copilot 無効環境でエラーなく起動。reduced motion でアニメーション停止。トグル連打でレート制限。deactivate() で全リソース解放 |

---

## Phase 7: Convergence（実装完了確認と残作業補完）

**目的**: Phase 1 実装完了後に発見されたギャップ（統合テスト未実装・カバレッジ不足・ドキュメント不整合・デッドコード）を解消し、Constitution・Spec・DoD の全要件を満たす。

**トリガー**: Phase 1 MVP コード修正（Spritesheet URI, 定期推定, パネルライフサイクル, dispose 解放）後の収束確認にて、4 件の未達項目を検出。

### Constitution 準拠確認

| 原則 | 評価 | 根拠 |
|------|------|------|
| I. プロジェクトアイデンティティ | ✅ 問題なし | 修正後も「AI状態連動×エンタメ」のコア不変 |
| II. 技術的非交渉事項 | ✅ 問題なし | `asWebviewUri()` 必須化・パネルライフサイクル明示化の修正済み。Constitution にも反映済み (v1.1.0) |
| III. アーキテクチャ原則 | ✅ 問題なし | メッセージパッシング・疎結合を維持 |
| IV. 設計・UX 原則 | ✅ 問題なし | reducedMotion 対応・ユーザーコントロール維持 |
| V. テスト品質保証 | ⚠️ F1/F2 未達 | 統合テスト未実装 (CRITICAL)・`inferenceEngine.ts` カバレッジ不足 (HIGH) |

- [X] T054 **CRITICAL** Create integration test for Extension ↔ WebView message protocol — `tests/integration/messageProtocol.test.ts` を作成。`setAnimationState` メッセージ送信→WebView 応答確認、`characterClicked` 受信→`react_click` 発行、hide→show ライフサイクルでの状態復元を `@vscode/test-electron` で検証する。Constitution V (3層テスト必須) 違反解消のため最優先（per Constitution V, SC-109, DoD-007 — missing）
- [X] T055 Create integration test for edge cases — `tests/integration/edgeCases.test.ts` を作成。パネル dispose→recreate ライフサイクル、トグル連打時のレート制限動作、`deactivate()` 後のリソース解放確認、`ready` メッセージ待ちシーケンスを `@vscode/test-electron` で検証する（per SC-109, DoD-007 — missing）
- [X] T056 Raise `inferenceEngine.ts` line coverage to 70%+ — `_notifyState()`, `_initialStateNotified` フラグ, 定期推定タイマーの start/stop, 二重 `dispose()` 安全性, アイドル→idle 遷移パスに対するテストを `tests/unit/inferenceEngine.test.ts` に追加する。現在 68.49% → 70% 以上を目標とする（per SC-109 — partial）
- [X] T057 Fix SPECIFICATION.md version inconsistency — L228 ロードマップの Phase 1 ステータスを「🔄 進行中」から「✅ 完了 (2026-07-06)」に修正し、L3 のバージョン表記と整合させる。併せて Section 8 末尾の Phase 1 設計要点に、今回の修正（定期推定・初回通知・パネルライフサイクル）の反映日を追記する（per T044 — partial）
- [X] T058 Remove remaining programmatic drawing fallback from `canvas.js` — `drawProgrammaticFrame()` 関数とその呼び出し（`drawCurrentFrame()` 内の条件分岐）を削除する。呼び出し先 `drawProgrammaticCharacter` は既に T042 で削除済みのため、この関数はデッドコードである。Spritesheet 描画パスのみを残す（per T042 — partial）
