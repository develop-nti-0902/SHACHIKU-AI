# Feature Specification: Phase 2 — オフィス再現 & Copilot 統合改善

**Feature Branch**: `003-phase2-office-copilot`

**Created**: 2026-07-06

**Status**: Draft

**Input**: User description: "Phase 2 として、オフィス再現（統合Canvas方式のピクセルアート背景 + ゾーン連動）と Copilot 統合改善（ChatParticipant 自動アタッチ + Status Bar 監視 + Task API 本格活用）を実施する。吹き出しコメントは Phase 3 に回す。"

## User Scenarios & Testing

### User Story 1 — 開発者がオフィス環境を通じて没入感を得る (Priority: P1)

開発者は社畜AI のオフィスパネルに、単なるキャラクター表示ではなく「オフィス」としての環境が再現されているのを目にする。窓・デスク・PC・書類・コーヒーカップ・給湯室・出口などがピクセルアートで描かれ、社員は状態に応じてオフィス内の適切な位置で行動する（デスクでタイピング、給湯室でコーヒーブレイク、入口から出退勤）。背景は時間帯（朝・昼・夕方・夜）に応じた色調変化も行う。

**Why this priority**: Phase 1 の「キャラクターのみ表示」から「オフィス環境の再現」への進化は、社畜AI の世界観を大きく深化させる。キャラクターだけでは伝わらなかった「会社の日常」が、背景とゾーン連動によって視覚的に伝わるようになる。Phase 1 仕様書 §3.2 で定義された「オフィス」「デスク」「給湯室」の要素を MVP として具現化する。

**Independent Test**: 拡張機能を起動すると、ピクセルアート調のオフィス背景（窓・デスク・給湯室・出口）が表示され、社員が「出勤→デスクで作業→給湯室で休憩→退勤」の行動に応じてオフィス内の位置を移動することを確認できる。

**Acceptance Scenarios**:

1. **Given** 拡張機能が起動したとき、**When** オフィスパネルが表示されたとき、**Then** ピクセルアート調のオフィス背景（窓・デスク・PC・書類・コーヒーカップ・給湯室・出口）が Canvas に描画されている
2. **Given** 社員が待機状態（idle）のとき、**When** オフィスが表示されているとき、**Then** 社員がデスクの前に位置し、デスクの PC が画面に表示されている
3. **Given** 社員が working 状態のとき、**When** 状態遷移が発生したとき、**Then** 社員がデスクでタイピングモーションを行い、PC 画面にエディタ風の光が点滅する
4. **Given** 社員が coffee_break 状態のとき、**When** 状態遷移が発生したとき、**Then** 社員が給湯室ゾーンに移動し、コーヒーカップを持つアニメーションを再生する
5. **Given** 社員が commuting_in 状態のとき、**When** 状態遷移が発生したとき、**Then** 社員が画面左（入口）からデスクまで歩いて移動する
6. **Given** 社員が commuting_out 状態のとき、**When** 状態遷移が発生したとき、**Then** 社員がデスクから画面右（出口）へ歩いて移動し、退勤する
7. **Given** 社員が error 状態のとき、**When** 状態遷移が発生したとき、**Then** 社員がデスクで机に突っ伏すアニメーションを再生し、PC 画面が赤く点滅する
8. **Given** 社員が celebrating 状態のとき、**When** 状態遷移が発生したとき、**Then** 社員がデスクでガッツポーズをし、画面上に星エフェクトが表示される
9. **Given** 社員が overtime 状態のとき、**When** 状態遷移が発生したとき、**Then** 社員がデスクで疲れた表情＋ため息アニメーションを再生し、背景の窓の外が暗くなる

---

### User Story 2 — Copilot 統合改善により状態検知精度が向上する (Priority: P1)

開発者は社畜AI の社員が、従来のエディタ編集推論（Phase 1）よりも正確に Copilot の動作状態を反映するようになる。ChatParticipant の自動アタッチにより Copilot Chat のリクエスト開始・完了を捕捉し、Status Bar 監視により Copilot の生成中状態を確定的に検知し、Task API によりビルド/テストの実行状態も社員の行動に反映される。

**Why this priority**: Phase 1 の最大の課題は「エディタ編集バッファのみの推論精度の限界」。マルチシグナル統合（ChatParticipant + Status Bar + Task API）により、従来より格段に正確な状態検知を実現する。これは社畜AI のコアバリュー「AI 状態連動」の品質を直接向上させる。

**Independent Test**: Copilot Chat でコード生成を依頼すると、社員が即座に working 状態に遷移し、生成完了と同時に celebrating に遷移することを確認できる（Phase 1 では編集開始まで反応しなかった）。ビルドタスクを実行すると、社員が working（ビルド中）→celebrating（ビルド成功）/error（ビルド失敗）のアニメーションを再生することを確認できる。

**Acceptance Scenarios**:

1. **Given** 拡張機能がアクティブな状態で、**When** ユーザーが Copilot Chat で @shachiku-ai.monitor を指定せずにチャットを送信したとき、**Then** ChatParticipant が自動的にリクエストを傍受し、社員が working 状態に遷移する
2. **Given** 社員が working 状態のとき、**When** Copilot Chat の応答生成が完了したとき、**Then** ChatParticipant が完了を検知し、社員が celebrating 状態に遷移する
3. **Given** 拡張機能がアクティブな状態で（かつ Status Bar 公開 API が利用可能な場合）、**When** Copilot がインライン補完を生成中のとき、**Then** Status Bar 監視により生成状態が検知され、社員が working 状態に遷移する
4. **Given** Status Bar 公開 API が利用可能な状態で、インライン補完が完了したとき、**When** Status Bar が待機状態に戻ったとき、**Then** 社員が idle 状態に遷移する
5. **Given** 拡張機能がアクティブな状態で、**When** VS Code タスク（ビルド/テスト）が開始されたとき、**Then** Task API がタスク開始を検知し、社員が working 状態に遷移する
6. **Given** 社員がタスク working 状態のとき、**When** タスクが正常終了したとき、**Then** 社員が celebrating 状態に遷移する
7. **Given** 社員がタスク working 状態のとき、**When** タスクがエラー終了したとき、**Then** 社員が error 状態に遷移する
8. **Given** 複数のモニター（ChatParticipant / Status Bar / Task API / エディタ推論）が同時に異なる状態を報告したとき、**When** InferenceEngine が状態を統合するとき、**Then** 最も信頼度の高いモニターの状態を採用し、信頼度を加重平均で計算する

---

### User Story 3 — システムが Lessons Learned に基づき堅牢化される (Priority: P1)

社畜AI は Phase 1 で発見された Lessons Learned（SPECIFICATION.md §11）に基づき、WebView 結合テスト・定期処理テスト・初期状態通知・パネルライフサイクルのテストが整備される。さらに macOS/Windows での動作検証も実施し、クロスプラットフォーム対応の基盤を確立する。

**Why this priority**: Phase 1 完了時の検証ログで「統合テスト未実装」「E2E 未実施」「カバレッジ未達」が明確な課題として記録されている。Phase 2 の新機能実装前にこれらの品質基盤を固めることは、Constitution V（テスト品質保証）の要求に応えるだけでなく、Phase 2 の開発を安全に進めるための必須条件である。

**Independent Test**: 全テストスイート（単体＋統合＋E2E）が PASS し、カバレッジが 80% 以上であることを CI で自動確認できる。macOS/Windows でも拡張機能が正常に動作することを手動検証で確認できる。

**Acceptance Scenarios**:

1. **Given** 拡張機能の開発環境で、**When** `npm run test` を実行したとき、**Then** 全テスト（単体＋統合）が PASS し、ラインカバレッジが 80% 以上であることが報告される
2. **Given** `tests/integration/` ディレクトリが存在するとき、**When** 統合テストが実行されたとき、**Then** WebView リソースパスの `asWebviewUri()` 解決テスト、ready メッセージハンドシェイクテスト、パネル hide→show ライフサイクルテストが含まれている
3. **Given** InferenceEngine が setInterval を使用するとき、**When** 単体テストが実行されたとき、**Then** 定期処理の開始・解放・初期状態通知のテストが含まれている（fake timers 利用）
4. **Given** 拡張機能がアクティブな状態で、**When** macOS または Windows で VS Code を起動したとき、**Then** 拡張機能がエラーなく動作し、Linux と同じ UI/アニメーションが表示される（Phase 2 時点での手動検証。自動クロスプラットフォームテストは Phase 3 以降）

---

### Edge Cases

- **Copilot Status Bar が非表示設定の場合**: ユーザーが Copilot のステータスバーアイコンを非表示にしている場合、監視ができない。InferenceEngine は静かにフォールバックし、他のモニター（ChatParticipant / エディタ推論 / Task API）で状態を推定する
- **複数の Copilot Chat セッション競合**: Chat パネルが複数開かれている場合、ChatParticipant は各セッションからのリクエストを独立して捕捉する。最初のリクエストから最後の応答完了までを working 状態とみなす
- **ビルドタスクと Copilot 生成の同時実行**: Task API がビルド中を報告している最中に Copilot Chat がリクエストを受けた場合、両方のモニターが working を報告する → 問題なし。片方が error の場合も、優先度に基づいて最終状態を決定する
- **Status Bar 監視 API の非互換**: VS Code のバージョンによっては、Copilot Status Bar の状態を取得する API が利用不可の場合がある。その場合、InferenceEngine は静かに Status Bar モニターを無効化し、残りのモニターで動作を継続する
- **オフィス背景のレイヤー描画パフォーマンス**: 背景レイヤー＋キャラクターレイヤーの 2 層 Canvas 描画により、Phase 1 比で描画負荷が増加する。60fps 維持と CPU 3% 以下を目標とし、アイドル時は背景のみ（キャラクターは非描画）で rAF を継続するなどの最適化を行う
- **時間帯演出の初回表示**: 初回表示時に現在時刻に基づいた時間帯（朝/昼/夕方/夜）を自動選択する。ユーザーが長時間 VS Code を開き続けた場合も、時間帯の再計算は行わない（表示の一貫性のため）。VS Code 再起動時に再計算する

## Requirements

### Functional Requirements

**オフィス背景描画 (FR-600 系)**

- **FR-601**: 拡張機能は、ピクセルアート調のオフィス背景を Canvas に描画しなければならない。背景レイヤーはキャラクターレイヤーとは独立したレイヤーとして管理し、背景のみの再描画が可能でなければならない
- **FR-602**: オフィス背景は以下の要素を含まなければならない:
  - 窓（外の景色が見える、時間帯により色調変化）
  - デスクと PC（社員の作業位置）
  - 書類・コーヒーカップなどの小物（デスク上）
  - 給湯室ゾーン（コーヒーブレイク時の移動先）
  - 入口/出口ゾーン（出退勤時の移動経路）
  - 観葉植物（装飾要素）
- **FR-603**: 社員は状態に応じてオフィス内の適切なゾーンに位置しなければならない:
  - `idle` / `working` / `error` / `celebrating` / `overtime`: デスクゾーン
  - `coffee_break`: 給湯室ゾーン
  - `commuting_in`: 入口 → デスク（移動アニメーション）
  - `commuting_out`: デスク → 出口（移動アニメーション）
  - `react_click`: 現在位置から振り返り
- **FR-604**: 背景は時間帯（朝・昼・夕方・夜）に応じて色調を変化させなければならない:
  - 朝 (5:00-11:59): 暖かな日差し、薄い影
  - 昼 (12:00-16:59): 明るい白色光、最大彩度
  - 夕方 (17:00-18:59): オレンジ色の夕日、長い影
  - 夜 (19:00-4:59): 暗色調、デスクライトのみの照明
- **FR-605**: 背景要素のうち、時間帯演出はオプション機能とし、`shachiku-ai.timeBasedLighting` 設定で ON/OFF を切り替えられなければならない（デフォルト: true）
- **FR-606**: 背景描画はハイブリッド方式で実装する。デスク・PC・書類・コーヒーカップ等の基本要素は Canvas 2D API（fillRect, arc, lineTo 等）のプログラム描画で実装し、時間帯による色調変更を HSL 変換で一括適用できるようにする。窓の外の景色・観葉植物など複雑な装飾要素は `media/bg/` 配下に画像アセット（PNG）として配置し、`webview.asWebviewUri()` で解決する。背景用 Spritesheet は追加しない

**Copilot 統合改善 (FR-700 系)**

- **FR-701**: ChatParticipant の自動アタッチは 2 トラックで進める。**Track 1（Phase 2 本実装）**: `@shachiku-ai.monitor` の @mention 方式を前提とし、ユーザーが簡単に呼び出せる UX を実装する（ステータスバー常駐アイコンクリックで自動挿入、コマンドパレットからのショートカット等）。**Track 2（調査）**: @mention 不要でリクエストを傍受できる非公開 API の有無を調査し、存在が確認できた場合のみ Phase 3 以降での導入を検討する。Track 2 の調査結果に関わらず Phase 2 の出荷を遅延させない
- **FR-702**: 拡張機能は、Copilot のリクエスト状態を検知するモニターを実装しなければならない。第一アプローチとして VS Code の公開 API で Copilot Status Bar の状態が取得可能かを調査し、可能な場合は Status Bar 監視を最優先モニター（信頼度 0.9）として実装する。公開 API が存在しない場合は、ChatParticipant のリクエスト転送シグナルを強化し、ユーザーが `@shachiku-ai.monitor` を利用しやすくする UI ヒント（ステータスバー常駐アイコン等）を実装することで代替する。非公開 API への依存は一切行ってはならない（Constitution II）
- **FR-703**: Status Bar 監視モニターは、Copilot の状態を以下のマッピングで推論エンジンに提供する:
  - ステータスバーに生成中アイコン表示 → `working`
  - ステータスバーが通常表示 → `idle`
  - エラーアイコン表示 → `error`
- **FR-704**: 拡張機能は、Task API（`onDidStartTask` / `onDidEndTask`）を本格活用し、タスクの状態を直接社員アニメーションにマッピングしなければならない。Phase 1 のイベント記録（FR-107）から拡張し、タスク種別に応じたアニメーションと状態テキストを表示する
- **FR-705**: タスク状態のアニメーションマッピングは以下の通りとする:
  - タスク開始 → `working`（状態テキスト: `"ビルド中…"` / `"テスト実行中…"`）
  - タスク正常終了 → `celebrating`（状態テキスト: `"ビルド成功！"` / `"テスト通過！"`）
  - タスクエラー終了 → `error`（状態テキスト: `"ビルド失敗…"` / `"テスト失敗…"`）
- **FR-706**: InferenceEngine のマルチシグナル統合ロジックを拡張し、以下の優先度と信頼度加重平均で最終状態を決定しなければならない:
  - Status Bar 監視: 信頼度 0.9（確定的検知に近い）
  - Task API: 信頼度 0.85（確定的検知）
  - ChatParticipant: 信頼度 0.7（自前リクエストのみ確定的）
  - エディタ編集バッファ推論: 信頼度 0.6（従来のヒューリスティック、Phase 1 から継承）
- **FR-707**: 各モニターは独立して状態を推定し、InferenceEngine は全モニターの状態を加重平均して最終状態を決定する。1 つのモニターが利用不可でも他のモニターで動作を継続しなければならない
- **FR-708**: ChatParticipant のリクエスト傍受成功率を測定する内部メトリクスを実装しなければならない（ユーザー表示はしない、開発者ログ出力用）

**テスト基盤改善 (FR-800 系)**

- **FR-801**: `tests/integration/` に以下を含む統合テストを作成しなければならない:
  - WebView HTML のレンダリングテスト（HTML がパース可能か、必須要素が存在するか）
  - `window.__spritesheetUri` が正しく注入されるかのテスト
  - `ready` → `_syncAllSettings` のシーケンステスト
  - パネル hide → show のライフサイクルで状態が復元されるかのテスト
  - メッセージパッシングプロトコルの送受信テスト
- **FR-802**: `setInterval` / `setTimeout` を使用する全コンポーネント（InferenceEngine, Animator, PanelManager）に以下をテストとして追加しなければならない:
  - 起動時に定期処理が開始されること（fake timers 利用）
  - `dispose()` 時に定期処理が解放されること
  - 定期処理発火前に初期状態が通知されること
  - 二重 `dispose()` がエラーなく動作すること
- **FR-803**: カバレッジ目標を Phase 1 の 70% から 80% に引き上げなければならない。計測対象は `src/` 配下の全 TypeScript ファイルとし、`node_modules/`, `media/`, `tests/` は除外する
- **FR-804**: 統合テストは `@vscode/test-electron` を用いて Extension Host 上で実行しなければならない

**設定・コマンド拡張 (FR-900 系)**

- **FR-901**: 拡張機能は、以下の設定項目を追加しなければならない:
  - `shachiku-ai.timeBasedLighting` (boolean, デフォルト true): 時間帯演出の有効/無効
  - `shachiku-ai.officeTheme` (enum: "default" / "night" / "retro", デフォルト "default"): オフィス背景テーマ [オプション: Phase 2 では "default" のみ実装、"night"/"retro" は将来拡張用]
- **FR-902**: `shachiku-ai.panelSize` 設定変更時に、背景描画が正しくリサイズされることを保証しなければならない

**プライバシー・コンプライアンス (FR-500 系、Phase 1 から継承)**

- **FR-501**: プロンプト内容・生成コード・エディタ内容の保存・外部送信を一切行ってはならない（Constitution II）
- **FR-502**: ChatParticipant のリクエスト傍受においても、傍受するデータはリクエストの有無・タイムスタンプ・成否（メタデータ）のみに限定し、プロンプト内容は保存してはならない
- **FR-503**: Status Bar 監視においても、監視するのはアイコンの表示状態のみとし、Copilot の応答内容には一切アクセスしない

### Key Entities

- **OfficeBackground**: キャラクターの背後に描画されるオフィス環境。ピクセルアート調の背景要素（窓・デスク・PC・給湯室・出口・観葉植物等）と時間帯に応じた色調を持つ。背景レイヤーとしてキャラクターレイヤーと分離して管理される
- **Zone**: 社員が位置するオフィス内のエリア。`desk`（デスクゾーン）・`break_area`（給湯室）・`entrance`（入口）・`exit`（出口）の 4 ゾーンを持つ。各ゾーンはキャンバス上の座標範囲として定義される
- **TimeOfDay**: 現在時刻に基づく時間帯。`morning` / `afternoon` / `evening` / `night` の 4 値。色調フィルターの適用に使用される
- **MonitorSignal**: InferenceEngine の各モニターが出力する状態シグナル。モニター種別（`MonitorKind`）、推定状態（`CopilotStatus`）、信頼度（0.0〜1.0）を持つ。複数シグナルは加重平均で統合される
- **MonitorKind（拡張）**: Phase 1 の 5 種に加え、`status_bar`（Status Bar 監視）を追加。合計 6 種のモニター

## Success Criteria

### Measurable Outcomes

- **SC-601**: オフィス背景（窓・デスク・PC・給湯室・出口・観葉植物）が統合 Canvas に描画され、社員が状態に応じたゾーンに正しく配置されていることを目視確認できる
- **SC-602**: 時間帯演出が有効な場合、朝/昼/夕方/夜の 4 パターンの色調が現在時刻に基づいて正しく適用されていることを確認できる
- **SC-603**: ChatParticipant のリクエスト傍受成功率が 90% 以上である。**測定方法**: テスト用 ChatParticipant 経由で 100 件のテストリクエスト（`@shachiku-ai.monitor` 付き）を送信し、InferenceEngine が傍受ログに記録した割合を算出する。24 時間以内の連続測定で評価
- **SC-604**: Status Bar 監視により、Copilot のインライン補完生成中を 3 秒以内に検知し、社員が working 状態に遷移する（Status Bar 公開 API が利用可能な場合のみ評価可能）。**測定方法**: Chrome DevTools Performance タブでインライン補完トリガーから `working` 状態メッセージ送信までのレイテンシを計測、10 回平均
- **SC-605**: Task API により、ビルド/テストタスクの開始・成功・失敗が 1 秒以内にアニメーションに反映される。**測定方法**: `onDidStartTask` / `onDidEndTask` イベント受信から `postMessage` による状態通知送信までの処理時間を計測、10 回平均
- **SC-606**: 全テスト（単体＋統合）が PASS し、ラインカバレッジが 80% 以上である
- **SC-607**: `tests/integration/` に Phase 1 Lessons Learned で要求された 6 項目のテストが全て含まれている
- **SC-608**: macOS および Windows で拡張機能が正常に動作することを手動検証で確認できる（Phase 2 時点）
- **SC-609**: 新規追加した設定 2 項目（`timeBasedLighting`, `officeTheme`）が VS Code 設定 UI に正しく表示され、変更が即座にパネルに反映される
- **SC-610**: マルチシグナル統合時、各モニターの信頼度加重平均が正しく計算され、最も信頼度の高いモニターの状態が優先採用されることをテストで確認できる
- **SC-611**: Phase 1 比でアニメーション時の CPU 使用率上昇が 2% 以内に収まる（背景描画追加による負荷増加を最小限に抑える）。**測定方法**: Chrome DevTools Performance タブで 30 秒間の Scripting + Rendering 時間を計測。背景描画有効時と無効時を比較し、差が 2% 以内であることを確認する。Linux 環境で 3 回測定の中央値を採用

## Definition of Done

Phase 2（オフィス再現 & Copilot 統合改善）の完了条件は以下の通りとする。

- **DoD-001**: User Story 1 の全 Acceptance Scenarios（9 件）が検証済みであり、全て ✅ PASS している
- **DoD-002**: User Story 2 の全 Acceptance Scenarios（8 件）が検証済みであり、全て ✅ PASS している
- **DoD-003**: User Story 3 の全 Acceptance Scenarios（4 件）が検証済みであり、全て ✅ PASS している
- **DoD-004**: Edge Cases（6 件）が全て検証済みであり、拡張機能がエラーなく動作することを確認している
- **DoD-005**: Success Criteria SC-601〜SC-611 の測定可能指標が全て目標値を達成している
- **DoD-006**: 全ソースコードが `tsc --noEmit` で 0 エラーである
- **DoD-007**: 全テスト（単体＋統合）が PASS し、ラインカバレッジ 80% 以上を達成している
- **DoD-008**: Phase 1 Lessons Learned（SPECIFICATION.md §11）の全必須措置（1〜6）が実装・テストされている
- **DoD-009**: macOS および Windows での手動検証が完了している（既知のプラットフォーム非互換がないこと）

## Clarifications

## Clarifications

### Session 2026-07-06

- **Q1: オフィス背景の方式** → A: 統合 Canvas 方式、ハイブリッド描画（複雑要素は画像アセット、基本要素はプログラム描画）。背景は Canvas 内に 2 層（背景レイヤー + キャラクターレイヤー）で管理
- **Q2: Copilot 統合の深さ** → A: アプローチ 1（ChatParticipant 自動アタッチ）+ 2（Status Bar 監視）+ 6（Task API 本格活用）の組み合わせ
- **Q3: 吹き出しコメント** → A: Phase 3 に回す。Phase 2 では実装しない

### Session 2026-07-07

- Q: オフィス背景の描画方式（複雑な要素の扱い）→ A: ハイブリッド方式 (B)。窓の外の景色・観葉植物などの複雑な装飾要素は `media/bg/` に画像アセット（PNG）として配置し、webview.asWebviewUri() で解決する。デスク・PC・書類・コーヒーカップ等の基本要素は Canvas 2D API のプログラム描画で実装する
- Q: Status Bar 監視 API 不在時のフォールバック動作 → A: ChatParticipant 転送シグナル強化 (B)。API 不在時は ChatParticipant の利用率を高める UI ヒント（ステータスバーへの常駐アイコン表示など）を実装し、リクエスト捕捉率を向上させる。非公開 API への依存は一切行わない
- Q: ChatParticipant 自動アタッチの実現方式 → A: 両方準備 (C)。Phase 2 では @mention + UX 強化（ステータスバー常駐アイコンからのショートカット等）で進める。並行して非公開 API の有無を調査し、存在が確認できた場合のみ Phase 3 以降での導入を検討する（Constitution II の範囲内で）

## Assumptions

- **Phase 1 成果物の継承**: Phase 1 で実装した全コード（extension.ts, panel.ts, inferenceEngine.ts, animator.ts, nameGenerator.ts, canvas.js, style.css, index.html, package.json）を Phase 2 のベースとして使用する。コードの全面的な書き直しは行わず、必要な機能を追加・改良する形を取る
- **Status Bar 監視の API 制約と代替**: Copilot Status Bar の状態取得は、VS Code の公開 API として提供されていない可能性が高い。公開 API 不在が確認された場合、StatusBarMonitor は実装せず、ChatParticipant 転送シグナル強化（ユーザーに `@shachiku-ai.monitor` の利用を促す UI ヒント）で代替する。非公開 API への依存は一切行わない
- **ChatParticipant 自動アタッチの 2 トラック方針**: 自動アタッチは 2 トラックで進める。Track 1（Phase 2 本実装）: @mention 方式を前提とし、ステータスバー常駐アイコン等の UX 強化で呼び出しやすくする。Track 2（調査）: @mention 不要の非公開 API の有無を調査し、存在確認できた場合のみ Phase 3 以降で導入を検討する。Constitution II に基づき、非公開 API が存在しても Phase 2 では使用しない
- **オフィス背景のハイブリッド描画**: 背景はハイブリッド方式で実装する。基本要素（デスク・PC・書類・コーヒーカップ等）は Canvas 2D API のプログラム描画とし、複雑な装飾要素（窓の外の景色・観葉植物等）は `media/bg/` に画像アセット（PNG）として配置する。画像アセットは必ず `webview.asWebviewUri()` で解決し、相対パスは使用しない。時間帯による色調変更はプログラム描画部分に HSL 変換を適用し、画像アセット部分は CSS フィルターまたは Canvas のグローバルアルファで対応する
- **単一オフィスレイアウト**: Phase 2 では 1 種類のオフィスレイアウト（デフォルト）のみを実装する。`officeTheme` 設定はデフォルト値のみ有効で、"night"/"retro" は設定値の受け皿としてのみ用意し、実際のテーマ切替は Phase 3 以降で実装する
- **単一社員の維持**: Phase 2 でも 1 体の社員のみ表示する。複数社員対応は Phase 3 以降で検討する
- **クロスプラットフォーム検証の範囲**: macOS/Windows の検証は手動で行い、自動クロスプラットフォーム CI/CD は構築しない。ただし、プラットフォーム固有の API 依存は引き続き禁止する
- **パフォーマンス目標の維持**: Phase 2 の背景描画追加によるパフォーマンス影響を監視する。アイドル時 CPU ほぼ 0%、アニメーション時 CPU 3% 以下、WebView メモリ 30MB 以下の目標を維持する。背景描画が目標を超過する場合は、背景レイヤーの解像度低下やフレームレート調整で対応する
