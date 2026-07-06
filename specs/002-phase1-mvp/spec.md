# Feature Specification: Phase 1 — MVP (最小 viable 製品)

**Feature Branch**: `002-phase1-mvp`

**Created**: 2026-07-06

**Status**: Draft

**Input**: User description: "SPECIFICATION.md に定義された Phase 1（MVP）の実施。フェーズ0 調査結果（Copilot 状態は確定的検知不可・ハイブリッド推論方式の採用・WebView+Canvas+rAF の技術検証完了）を踏まえ、MVP としてオフィス表示・単一社員・基本状態遷移（7状態＋マウスクリック反応）・表示/非表示トグルを実現する。"

## User Scenarios & Testing

### User Story 1 — 開発者が AI 社員の状態連動を体験する (Priority: P1)

開発者は VS Code でコーディング中、社畜AI のオフィス表示を通じて AI エージェント（GitHub Copilot）の動作状態を「会社で働く社員」として直感的に把握できる。Copilot にタスクを依頼すると社員が出勤し、タスクの進行に応じてタイピング・コーヒーブレイク・エラー・完了などの行動をアニメーションで表現し、タスク完了時には退勤する。

**Why this priority**: 社畜AI のコアバリューである「AI 状態の可視化とエンターテインメント化」を提供する MVP の核となるユーザー体験。Phase 0 で検証したプロトタイプを本番品質に引き上げ、実際の Copilot 利用と連動させる。

**Independent Test**: VS Code 上で拡張機能を起動し、Copilot Chat にタスクを依頼すると社員が「出勤→作業→完了（or エラー）→退勤」の一連のアニメーションを再生することを確認できる。Copilot 未使用時は待機状態（idle）を維持する。

**Acceptance Scenarios**:

1. **Given** VS Code を起動したとき、**When** 拡張機能がアクティベートされたとき、**Then** オフィスパネルが右下に表示され、社員が出勤アニメーション（commuting_in）を再生する
2. **Given** 社員が待機状態のとき、**When** Copilot がコード生成を開始したと推論されたとき、**Then** 社員がタイピングアニメーション（working）に遷移する
3. **Given** 社員が作業中のとき、**When** Copilot がエラーを返したと推論されたとき、**Then** 社員がエラーアニメーション（error）を再生する
4. **Given** 社員が作業中のとき、**When** Copilot の応答が完了したと推論されたとき、**Then** 社員がガッツポーズアニメーション（celebrating）を再生した後、待機状態（idle）に戻る
5. **Given** 処理が長時間継続しているとき、**When** 規定時間を超過したとき、**Then** 社員が残業アニメーション（overtime）に遷移する
6. **Given** 社員が待機状態のとき、**When** ユーザーが社員をクリックしたとき、**Then** 社員が振り返りリアクション（react_click）を再生し、終了後元の状態に戻る
7. **Given** 長時間 Copilot が利用されなかったとき、**When** 非アクティブ状態が閾値を超えたとき、**Then** 社員が退勤アニメーション（commuting_out）を再生する
8. **Given** 社員が退勤した状態で、**When** 新たな Copilot タスクが検知されたとき、**Then** 社員が出勤アニメーション（commuting_in）を再生する

---

### User Story 2 — 開発者が設定や表示を制御する (Priority: P1)

開発者は社畜AI の表示/非表示をコマンドや設定で制御できる。また、社員名のカスタマイズ、パネルサイズ、アニメーション速度などの基本設定を VS Code の設定 UI から変更できる。

**Why this priority**: ユーザーコントロールの最優先（Constitution IV 参照）と F-04（表示/非表示トグル）は P0 要件。MVP として最低限のカスタマイズ性を確保する。

**Independent Test**: コマンドパレットから「社畜AI: 表示/非表示切替」を実行し、パネルが表示/非表示されることを確認できる。設定画面で社員名を変更し、パネルに反映されることを確認できる。

**Acceptance Scenarios**:

1. **Given** オフィスパネルが表示されているとき、**When** ユーザーがコマンド「社畜AI: オフィスを非表示」を実行したとき、**Then** パネルが非表示になる
2. **Given** オフィスパネルが非表示のとき、**When** ユーザーがコマンド「社畜AI: オフィスを表示」を実行したとき、**Then** パネルが再表示され、社員が前回の最終状態を維持している
3. **Given** VS Code の設定画面で、**When** ユーザーが `shachiku-ai.characterName` を変更したとき、**Then** パネル内の社員名が更新される
4. **Given** VS Code の設定画面で、**When** ユーザーが `shachiku-ai.panelVisible` を false に変更したとき、**Then** 次回起動時にパネルが非表示で起動する

---

### User Story 3 — システムがエッジケースで適切に動作する (Priority: P1)

社畜AI は、Copilot がインストールされていない環境、ネットワークエラー、VS Code 起動直後の競合、パネル非表示/再表示などのエッジケースでも、クラッシュすることなく適切に動作する。

**Why this priority**: 拡張機能の安定性は Phase 0 で特定されたエッジケース（EC-01〜EC-07）への対応が不可欠。ユーザーの開発体験を損なわないために P1 とする。

**Independent Test**: Copilot が無効な環境でも拡張機能がエラーを起こさず、社員が待機状態（idle）を表示し続けることを確認できる。パネルの表示/非表示を繰り返してもメモリリークが発生しないことを確認できる。

**Acceptance Scenarios**:

1. **Given** Copilot がインストールされていない（または無効な）環境で、**When** VS Code を起動したとき、**Then** 拡張機能はエラーを起こさず、社員は待機状態（idle）を表示する。ステータスプロバイダーは静かにフォールバックする
2. **Given** パネルが表示されているとき、**When** ユーザーがパネルを閉じた（dispose）とき、**Then** アニメーションループが停止し、メモリが解放される
3. **Given** パネルが非表示のとき、**When** ユーザーがパネルを再表示したとき、**Then** アニメーションループが再開し、社員が最後の状態から継続する
4. **Given** ユーザーが VS Code のアクセシビリティ設定で `reduced motion` を有効にしているとき、**When** 拡張機能が起動したとき、**Then** 全てのアニメーションが無効化され、静止状態の社員のみが表示される
5. **Given** 拡張機能がアクティブな状態で、**When** VS Code を終了したとき、**Then** `deactivate()` が呼び出され、全てのリソース（イベントリスナー、アニメーションループ、タイマー）が適切に解放される

---

### Edge Cases

- **Copilot 未インストール環境**: `lm.selectChatModels` が空リストを返す。拡張機能はエラーを起こさず idle 状態を維持する。社員は表示されるが、状態検知は行わない（常に idle）
- **Copilot 契約なし (Free プラン)**: Copilot Chat は使用不可でも `lm.selectChatModels` は空を返す。拡張機能は動作を継続するが、Copilot 状態は検知不可。Task API やエディタイベントのみで補完動作するかを Phase 1 で検証する
- **複数の Copilot セッション競合**: Chat パネルとインライン補完が同時に動作する場合、エディタイベント推論が混在する。推論エンジンは推定状態の信頼度を区別して管理する
- **VS Code 起動直後の競合**: `onStartupFinished` 発火直後は Copilot API が未準備の場合がある。非同期初期化 (`await`) で対応し、初期化完了前にメッセージを送信しない
- **パネル非表示中の状態変化**: `retainContextWhenHidden: true` により WebView 状態は維持されるが、非表示中は rAF を停止する。再表示時に最新状態に基づきアニメーションを再開する
- **長時間表示によるリソース消費**: アイドル時は rAF を完全停止し CPU 使用率をほぼ 0% に抑制。Canvas 描画は非表示時に全停止
- **WebView の再作成**: パネル dispose → 再作成時に `ready` メッセージのハンドシェイクで初回メッセージ送信を制御する

## Requirements

### Functional Requirements

**状態検知・推論エンジン (FR-100 系)**

- **FR-101**: 拡張機能は、VS Code 起動時に `vscode.lm.selectChatModels({ vendor: 'copilot' })` を呼び出し、Copilot の利用可否を確認しなければならない
- **FR-102**: 拡張機能は、`vscode.workspace.onDidChangeTextDocument` イベントを監視し、エディタの変更量・頻度をバッファリングして Copilot アクティビティを統計的に推論するエンジンを実装しなければならない。編集バッファは最大 200 エントリ、直近 30 秒間の履歴を保持し、メモリ使用量を管理する
- **FR-103**: 推論エンジンは、エディタ変更のバッファリング分析に基づき、Copilot 状態を以下の 4 値のいずれかに推定しなければならない: `idle`（待機）/ `working`（生成中と推定）/ `complete`（完了と推定）/ `error`（エラーと推定）
- **FR-104**: 推論エンジンは、状態推定の信頼度（0.0〜1.0）を内部で管理し、信頼度が閾値（デフォルト 0.6）を超えた場合のみ状態変化をパネルマネージャーに通知しなければならない
- **FR-105**: 拡張機能は、`vscode.chat.createChatParticipant` で自前の参加者 (`shachiku-ai.monitor`) を作成し、そのリクエストライフサイクルを状態推定の参考指標として利用できるようにしなければならない。この参加者はユーザーが明示的に @shachiku-ai.monitor で呼び出した場合のみ動作する
- **FR-106**: 拡張機能は、Phase 0 で実装した `InlineCompletionItemProvider` による補完トリガー監視を維持し、補完トリガーの頻度を推論エンジンの補助指標として利用する
- **FR-107**: 拡張機能は、`vscode.tasks.onDidStartTask` / `onDidEndTask` で VS Code タスクの開始・終了を検知し、タスク状態を社員アニメーションの独立した状態入力として利用できるようにしなければならない
- **FR-108**: 推論エンジンの推定状態は、パネル下部の状態テキストに表示されなければならない（例：「コーディング中…」「エラー対応中…」「待機中」）
- **FR-109**: 推論エンジンのログ出力は、開発者コンソールへ出力する。ログレベルは error / warn / info の 3 段階とし、debug レベルの詳細ログは Phase 1 では出力しない。メモリ上に直近 50 行を保持し、`shachiku-ai.debugLogging` 設定が true の場合のみ info 以上を出力する（デフォルト: false ※ info ログも抑制）

**アニメーション・表示エンジン (FR-200 系)**

- **FR-201**: 拡張機能は、VS Code 右下に WebView パネル（デフォルト 240×160px）を表示しなければならない。パネル位置は `ViewColumn.Beside` とし、開かれているエディタの右側に配置する
- **FR-202**: WebView パネルは、`retainContextWhenHidden: true` で作成し、非表示→再表示時に状態が消失しないようにしなければならない
- **FR-203**: 拡張機能は、Phase 0 のプログラム描画（Canvas 2D ドット絵配列）に代わり、Aseprite で作成した本番品質の Spritesheet をアニメーションソースとして利用しなければならない。Phase 0 のプログラム描画コードは段階的に削除し、アニメーション品質の向上を図る
- **FR-204**: アニメーションエンジンは、`requestAnimationFrame` ベースのループで動作し、60fps を目標としなければならない
- **FR-205**: アニメーションエンジンは、9 種類のアニメーション状態（`idle`, `commuting_in`, `working`, `coffee_break`, `error`, `celebrating`, `overtime`, `commuting_out`, `react_click`）を再生できなければならない
- **FR-206**: 各アニメーション状態は、メッセージプロトコル `setAnimationState` で制御され、状態遷移は data-model.md で定義された遷移図に従わなければならない
- **FR-207**: 単発アニメーション（`commuting_in`, `error`, `celebrating`, `commuting_out`, `react_click`）は終了後、自動的に `idle` または直前の状態に復帰しなければならない
- **FR-208**: ループアニメーション（`working`, `coffee_break`, `overtime`）は、新しい状態が通知されるまで継続して再生されなければならない
- **FR-209**: アニメーションは、`react_click` による割り込みを任意のタイミングで受け付け、割り込みアニメーション終了後は割り込み前の状態に復帰しなければならない
- **FR-210**: パネル非表示時は `cancelAnimationFrame` でアニメーションループを完全に停止し、再表示時に再開しなければならない（アイドル時 CPU ほぼ 0% の達成のため）

**設定・コマンド (FR-300 系)**

- **FR-301**: 拡張機能は、以下の 3 つのコマンドを VS Code に登録しなければならない: `shachiku-ai.showPanel` / `shachiku-ai.hidePanel` / `shachiku-ai.togglePanel`
- **FR-302**: 拡張機能は、以下の設定項目を VS Code の設定 UI に提供しなければならない:
  - `shachiku-ai.panelVisible` (boolean, デフォルト true): 起動時のパネル表示状態
  - `shachiku-ai.characterName` (string, デフォルト "社員"): キャラクター名
  - `shachiku-ai.animationSpeed` (number, 0.5〜2.0, デフォルト 1.0): アニメーション速度倍率
  - `shachiku-ai.panelSize` (enum: "small" / "medium" / "large", デフォルト "small"): パネルサイズ
  - `shachiku-ai.debugLogging` (boolean, デフォルト false): 推論エンジンのデバッグログ出力
- **FR-303**: Phase 0 で実装した `nameGenerator.ts` を有効化し、初回起動時にランダムな社員名を生成して `shachiku-ai.characterName` のデフォルト値として設定しなければならない（既存の設定値を上書きしない）
- **FR-304**: 拡張機能は、VS Code のアクセシビリティ設定 `reducedMotion` を検出し、有効時は全アニメーションを無効化して静止描画のみを表示しなければならない
- **FR-305**: 表示/非表示トグルによるパネルの破棄と再作成は、1 秒間のスライディングウィンドウ内で 10 回以上の頻度で行われた場合、レート制限をかけなければならない（意図しない連打によるリソース枯渇防止）

**パフォーマンス (FR-400 系)**

- **FR-401**: WebView メモリ使用量は 30MB 以下を維持しなければならない
- **FR-402**: アイドル時（アニメーション停止中）の CPU 使用率は 0.5% 未満でなければならない
- **FR-403**: アニメーション動作時の CPU 使用率は 3% 以下を目標とする
- **FR-404**: 拡張機能のインストールサイズは 3MB 以下でなければならない（アセット含む）
- **FR-405**: VS Code 起動からパネル表示までの時間は 3 秒以内でなければならない

**プライバシー・コンプライアンス (FR-500 系)**

- **FR-501**: プロンプト内容・生成コード・エディタ内容の保存・外部送信を一切行ってはならない（Constitution II, FR-011）
- **FR-502**: 推論エンジンが収集するデータは、状態メタデータ（状態変化の有無、タイムスタンプ、信頼度）のみに限定しなければならない
- **FR-503**: 利用状況のテレメトリー収集を行ってはならない（VS Code の標準テレメトリー設定に従う）

### Key Entities

- **CopilotState**: Copilot の現在の動作状態を表す。Phase 1 では直接購読不可のため、推論エンジンによる間接的推定となる。状態値: `idle` / `working`（生成中と推定）/ `complete`（完了と推定）/ `error`（エラーと推定）。各状態に信頼度 (confidence 0.0〜1.0) と検知方法 (detectionMethod) を持つ
- **EmployeeCharacter**: WebView 内に表示される AI 社員のアバター。アニメーション状態 (`AnimationState`)、位置 (`position`)、向き (`facingRight`)、表示状態 (`isVisible`)、社員名 (`name`) を属性として持つ。アニメーション状態は CopilotState の推定値に応じて遷移する
- **InferenceEngine**: Phase 1 で新規導入するコンポーネント。エディタイベントバッファリング分析 + ChatParticipant ライフサイクル + InlineCompletion 補完頻度を組み合わせて Copilot 状態を推定する。内部状態として編集バッファ履歴（最大 200 エントリ、直近 30 秒保持）、最終アクティビティ時刻、現在の推定状態と信頼度を管理する
- **PanelManager**: WebView パネルのライフサイクル管理（作成、表示、非表示、破棄）と Extension ↔ WebView 間のメッセージパッシングを責務とする。Phase 1 ではパネルサイズ切替、アニメーション速度制御、reducedMotion 対応を追加する
- **AnimationEngine**: WebView 内の Canvas 描画を司る。Phase 1 では Phase 0 のプログラム描画に加え、Spritesheet 描画モードを選択可能にする。`requestAnimationFrame` ループ、フレーム制御、状態遷移管理を責務とする
- **NameGenerator**: 日本企業風の社員名をランダム生成する。Phase 1 で有効化し、初回起動時のデフォルト名として使用する

## Success Criteria

### Measurable Outcomes

- **SC-101**: ユーザーが Copilot Chat でタスクを依頼してから、社員のアニメーション状態が変化するまでの遅延が 3 秒以内である（推論エンジンの応答性）
- **SC-102**: 9 種類のアニメーション状態全てが途切れなく滑らかに再生される（60fps 維持）
- **SC-103**: パネル表示/非表示トグルが 1 秒以内に応答する
- **SC-104**: エッジケース（Copilot 未インストール、reduced motion、起動直後）の全てで拡張機能がエラーなく動作する
- **SC-105**: WebView メモリ使用量が 30MB 以下、アイドル時 CPU ほぼ 0%、アニメーション時 CPU 3% 以下であることを実測で確認できる
- **SC-106**: 5 つの設定項目（panelVisible, characterName, animationSpeed, panelSize, debugLogging）が VS Code 設定 UI に正しく表示され、変更が即座にパネルに反映される
- **SC-107**: 推論エンジンが信頼度 0.6 以上の状態推定を出力し、状態変化をパネルマネージャーに通知できる
- **SC-108**: 全ソースコードが `tsc --noEmit` で 0 エラーでコンパイル可能である
- **SC-109**: 3 層テスト（単体テスト・統合テスト・E2E テスト）が確立され、ラインカバレッジが 70% 以上である。カバレッジ計測対象は `src/` 配下の全 TypeScript ファイルとし、`node_modules/`, `media/`, `tests/` は除外する

## Definition of Done

Phase 1（MVP）の完了条件は以下の通りとする。

- **DoD-001**: User Story 1 の全 Acceptance Scenarios（8 件）が検証済みであり、全て ✅ PASS している
- **DoD-002**: User Story 2 の全 Acceptance Scenarios（4 件）が検証済みであり、全て ✅ PASS している
- **DoD-003**: User Story 3 の全 Acceptance Scenarios（5 件）が検証済みであり、全て ✅ PASS している
- **DoD-004**: Edge Cases（7 件）が全て検証済みであり、拡張機能がエラーなく動作することを確認している
- **DoD-005**: Success Criteria SC-101〜SC-109 の測定可能指標が全て目標値を達成している
- **DoD-006**: 全ソースコードが `tsc --noEmit` で 0 エラーである
- **DoD-007**: 3 層テスト（単体・統合・E2E）の主要パスが実装され、ラインカバレッジ 70% 以上を達成している

## Clarifications

### Session 2026-07-06

- Q: Phase 1 のアニメーション描画方式は Spritesheet に差し替えるか、プログラム描画を維持するか？ → A: Phase 1 で Spritesheet に差し替え (A)。Phase 0 のプログラム描画コードは段階的に削除し、アニメーション品質を向上する
- Q: 推論エンジンの編集バッファサイズと履歴保存期間は？ → A: 最大 200 エントリ、直近 30 秒保持 (A)
- Q: 推論エンジンのデバッグログ出力先と保持期間は？ → A: 開発者コンソールのみ、error/warn/info の 3 段階、メモリ上に直近 50 行保持 (B)
- Q: Phase 1 の完了条件 (Definition of Done) は？ → A: 全 Acceptance Scenarios (20 件) が ✅ PASS した時点で完了とみなす (A)

## Assumptions

- **Phase 0 成果物の継承**: Phase 0 で実装したプロトタイプ拡張（extension.ts, panel.ts, statusProvider.ts, nameGenerator.ts, canvas.js, style.css, index.html）を Phase 1 のベースとして使用する。コードの全面的な書き直しは行わず、必要な機能を追加・改良する形を取る
- **Spritesheet アセット**: Phase 1 で Aseprite による Spritesheet を正式に作成し、プログラム描画から置き換える。Phase 0 のプログラム描画コードは段階的に削除する。コミュニティからの Spritesheet コントリビューションも受け付ける
- **推論エンジンの精度限界**: Copilot 状態の確定的検知は不可能なため、推論エンジンの精度は 100% にならないことを前提とする。エンターテインメント性を重視し、誤推定があってもユーザー体験を損なわない設計（アニメーションは「社員の行動」として意味のあるもののみ実装）を維持する
- **単一 OS 検証**: プロトタイプ検証は Linux（開発環境）のみで行う。macOS/Windows での検証は Phase 2 以降で実施する。ただし、クロスプラットフォームで問題が発生しないよう、プラットフォーム固有の API への依存は避ける
- **VS Code 最小バージョン**: VS Code 1.127.0 を対象とする。Proposed API (`languageModelProxy` 等）は安定化後に再評価する
- **単一社員**: MVP では 1 体の社員のみ表示する。複数社員対応は Phase 2 以降
- **単一の AI アシスタント**: GitHub Copilot（Chat + インライン補完）のみを状態検知の対象とする。他の AI アシスタントは対象外
- **テスト自動化**: 単体テストは `vitest` または同等のテストフレームワークで実装する。統合テストは Extension Host 上でのメッセージパッシング検証を含む。E2E テストは Phase 1 終盤に手動検証で実施し、自動化は Phase 2 以降で検討
