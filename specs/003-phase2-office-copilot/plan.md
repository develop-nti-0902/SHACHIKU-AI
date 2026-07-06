# Implementation Plan: Phase 2 — オフィス再現 & Copilot 統合改善

**Branch**: `003-phase2-office-copilot` | **Date**: 2026-07-06 | **Spec**: [spec.md](./spec.md)

---

## Summary

社畜AI Phase 2 は、Phase 1 の「単一キャラクター表示 + 編集バッファ推論」から、「統合 Canvas によるオフィス背景再現 + マルチシグナル統合による Copilot 状態検知精度向上」へと進化する。

3 つの柱:
1. **オフィス再現**: 統合 Canvas 2 層レンダリング（背景レイヤー + キャラクターレイヤー）、ピクセルアート調オフィス背景、ゾーン連動移動、時間帯演出
2. **Copilot 統合改善**: ChatParticipant 自動アタッチ、Status Bar 監視、Task API 本格活用、マルチシグナル加重平均統合
3. **品質基盤の強化**: Phase 1 Lessons Learned の全必須措置実施、統合テスト整備、カバレッジ 80%、クロスプラットフォーム検証

---

## Technical Context

**Language/Version**: TypeScript (VS Code 1.127.0, `@types/vscode` ^1.125.0)

**Primary Dependencies**:
- Phase 1 依存関係を継承（@types/vscode, vitest, @vscode/test-electron, @vitest/coverage-v8）
- 新規依存は追加しない（全機能を既存 API + Canvas 2D で実装）

**Storage**: VS Code GlobalState（設定保存）+ メモリ（編集バッファ、シグナル履歴）

**Testing**:
- vitest（単体テスト）— 継続
- `@vscode/test-electron`（統合テスト）— **Phase 2 で本格整備**
- 手動 E2E — Phase 1 から継続、Quickstart 更新
- **新規テスト項目**:
  - 背景描画レンダリングテスト
  - ゾーン移動ロジックテスト
  - マルチシグナル統合テスト
  - StatusBarMonitor テスト（mock 利用）
  - 定期処理の開始・解放テスト（fake timers）

**Target Platform**: VS Code Extension（Linux デスクトップ + macOS/Windows 手動検証）

**Project Type**: VS Code Extension（WebView ベースのカスタムパネル、Canvas 2 層レンダリング）

**Performance Goals**: Phase 1 目標を継承。背景描画追加による CPU 増加を 2% 以内に抑制

**Constraints**:
- Phase 1 全制約を継承
- 公開 API のみ（Constitution II）
- プロンプト非キャプチャ（FR-501, FR-502）
- **Status Bar 監視**: 公開 API 存在確認後、利用可能なら実装（信頼度 0.9）。不可の場合は ChatParticipant 転送シグナル強化（ステータスバー常駐アイコン + @mention UX 強化）で代替
- **ChatParticipant 自動アタッチ**: 2 トラック方式。Track 1（本実装）: @mention + UX 強化。Track 2（調査）: 非公開 API の有無確認（Phase 3 以降で再評価）
- **オフィス背景**: ハイブリッド方式。基本要素はプログラム描画、複雑要素は画像アセット（`media/bg/`）+ `webview.asWebviewUri()`

**Scale/Scope**: 単一拡張機能・単一社員・単一オフィスレイアウト。Phase 2 のスコープは spec.md の 3 User Stories + 6 Edge Cases + Definition of DoD 9 項目

---

## Constitution Check

### Pre-Research (Phase 2 設計前)

Constitution v1.1.0 に基づく評価:

| 原則 | 評価 | 根拠 |
|------|------|------|
| I. プロジェクトアイデンティティ | ✅ PASS | 「AI状態連動 × エンタメ」のコア不変。「オフィス」の具現化で世界観を深化 |
| II. 技術的非交渉事項 | ✅ PASS | 公開 API のみ（FR-701〜707 は調査ベースで非公開 API 非依存）。`asWebviewUri()` ルール継承。プロンプト非キャプチャ維持 |
| III. アーキテクチャ原則 | ✅ PASS | メッセージパッシング継承。マルチシグナル統合は InferenceEngine の拡張で対応。背景レイヤー分離は疎結合を維持 |
| IV. 設計・UX 原則 | ✅ PASS | オフィス表示は社員行動の意味論を強化。時間帯演出はオプション設定可能。reducedMotion 継続対応 |
| V. テスト品質保証 | ✅ PASS | 統合テスト整備（FR-801）・定期処理テスト（FR-802）・カバレッジ80%（FR-803）は Lessons Learned の直接対応 |

**判定: ✅ PASS** — Constitution 違反なし。ゲート通過。

### Post-Design (Phase 2 設計後 — 2026-07-07)

設計成果物（research.md, data-model.md, contracts/, quickstart.md 生成後）の再評価。

| 原則 | 評価 | 根拠 |
|------|------|------|
| I. プロジェクトアイデンティティ | ✅ PASS | 変更なし。オフィス背景再現により「会社の日常」表現が強化された |
| II. 技術的非交渉事項 | ✅ PASS | Status Bar 監査 API 不在時のフォールバックを ChatParticipant 転送シグナル強化に決定（非公開 API 非依存を確認）。ChatParticipant 自動アタッチは 2 トラック方式（Track 1: @mention + UX / Track 2: 調査のみ、Phase 2 では非公開 API 不使用）。背景アセットは `webview.asWebviewUri()` 必須ルール継承 |
| III. アーキテクチャ原則 | ✅ PASS | 背景レイヤー分離（OfficeBackground ↔ CharacterLayer）は疎結合を維持。マルチシグナル統合は InferenceEngine の拡張として追加。2 層 Canvas は描画責務を明確に分離 |
| IV. 設計・UX 原則 | ✅ PASS | 時間帯演出は設定で ON/OFF 可能。ゾーン移動は社員行動の意味論を強化。吹き出しコメントは Phase 3 に延期（Phase 2 のスコープ明確化） |
| V. テスト品質保証 | ✅ PASS | 統合テスト整備（FR-801）、定期処理テスト（FR-802）、カバレッジ 80%（FR-803）を計画に反映。research.md Topic 6 でパフォーマンス目標を再確認 |

**判定: ✅ PASS** — Post-Design でも Constitution 違反なし。設計は完了。

---

## Project Structure

### Documentation (this feature)

```text
specs/003-phase2-office-copilot/
├── plan.md              # This file (/speckit.plan command output)
├── spec.md              # フィーチャー仕様 (3 User Stories, 21 Acceptance Scenarios)
├── research.md          # 技術調査・Clarifications 決定事項の集約
├── data-model.md        # Phase 2 データモデル（Phase 1 からの拡張）
├── quickstart.md        # 手動検証ガイド
├── contracts/           # メッセージプロトコル更新
│   └── message-protocol.md
├── checklists/
│   └── requirements.md  # 仕様品質チェックリスト
└── tasks.md             # Phase 2 実装タスク (予定)
```

### Source Code (repository root) — 変更計画

```text
extensions/shachiku-ai/
├── media/
│   ├── index.html               # 更新: 背景レイヤー用 CSS クラス追加
│   ├── style.css                # 更新: 背景レイヤースタイル追加
│   ├── canvas.js                # 【大規模更新】2 層レンダリング・背景描画・ゾーン移動・時間帯演出
│   └── sprites/
│       └── shachiku-employee-spritesheet.png  # 継続利用
├── src/
│   ├── extension.ts             # 更新: StatusBarMonitor 初期化・Task API 拡張
│   ├── panel.ts                 # 更新: 新設定送信メソッド追加
│   ├── inferenceEngine.ts       # 【大規模更新】マルチシグナル統合・加重平均・StatusBarMonitor
│   ├── officeBackground.ts      # 【NEW】オフィス背景描画クラス
│   ├── zoneManager.ts           # 【NEW】ゾーン定義・移動管理
│   ├── animator.ts              # 小幅更新: ゾーン移動トリガー追加
│   ├── statusProvider.ts        # Phase 1 継続・修正不要
│   └── nameGenerator.ts         # 変更なし
├── tests/
│   ├── unit/
│   │   ├── nameGenerator.test.ts            # 変更なし
│   │   ├── inferenceEngine.test.ts          # 大規模更新: マルチシグナル統合テスト追加
│   │   ├── animator.test.ts                 # 更新: ゾーン移動テスト追加
│   │   ├── officeBackground.test.ts         # 【NEW】背景描画テスト
│   │   └── zoneManager.test.ts              # 【NEW】ゾーン管理テスト
│   └── integration/
│       ├── messageProtocol.test.ts           # Phase 1 から継承・拡張
│       ├── webViewRendering.test.ts          # 【NEW】WebView レンダリングテスト
│       └── lifecycle.test.ts                 # 【NEW】パネルライフサイクルテスト
├── package.json                 # 更新: 新設定追加（timeBasedLighting, officeTheme）
└── tsconfig.json                # 変更なし
```

---

## Implementation Phases

### Phase 2-A: Lessons Learned 対応（基盤整備）

**期間**: 1 週間 | **優先度**: P0（新機能着手前に完了必須）

| タスク | 内容 | 関連要件 |
|--------|------|---------|
| A-01 | `tests/integration/` に WebView レンダリングテスト作成 | FR-801 |
| A-02 | ready → syncAllSettings シーケンスの統合テスト作成 | FR-801 |
| A-03 | パネル hide → show ライフサイクルテスト作成 | FR-801 |
| A-04 | メッセージパッシングプロトコル送受信テスト拡充 | FR-801 |
| A-05 | 定期処理（setInterval）の開始・解放テスト追加 | FR-802 |
| A-06 | 初期状態通知テスト追加 | FR-802 |
| A-07 | 二重 dispose() テスト追加 | FR-802 |
| A-08 | カバレッジ目標 80% 達成のためのテスト拡充 | FR-803 |
| A-09 | macOS/Windows での手動検証（**Phase 2 終了時に実施** — tasks.md Phase 5 T044/T045 相当） | SC-608 |

### Phase 2-B: マルチシグナル統合（Copilot 統合改善）

**期間**: 2-3 週間 | **優先度**: P1

| タスク | 内容 | 関連要件 |
|--------|------|---------|
| B-01 | StatusBarMonitor の調査・実装（Copilot Status Bar 監視 API 有無確認） | FR-702, FR-703 |
| B-01b | Status Bar 監視 API 不在時のフォールバック: ChatParticipant 転送シグナル強化（ステータスバー常駐アイコン、ツールチップ表示） | FR-702 (fallback) |
| B-02 | ChatParticipant Track 1: @mention + UX 強化（常駐アイコンクリックで自動挿入、コマンドショートカット追加） | FR-701 |
| B-02b | ChatParticipant Track 2: 非公開 API（@mention 不要方式）の有無を調査、結果を記録（Phase 3 以降で再評価） | FR-701 (track 2) |
| B-03 | Task API の本格活用（タスク種別判定 + アニメーションマッピング拡張） | FR-704, FR-705 |
| B-04 | InferenceEngine にマルチシグナル収集・加重平均統合ロジック実装 | FR-706, FR-707 |
| B-05 | MonitorSignal 型定義・SignalHistory 管理実装 | FR-706 |
| B-06 | モニター自動フォールバック機構実装（各モニターの死活監視） | FR-707 |
| B-07 | ChatParticipant 傍受成功率メトリクス実装 | FR-708 |
| B-08 | マルチシグナル統合の単体テスト（fake timers + mock monitors） | FR-802, SC-610 |

### Phase 2-C: オフィス背景再現（統合 Canvas）

**期間**: 2-3 週間 | **優先度**: P1

| タスク | 内容 | 関連要件 |
|--------|------|---------|
| C-01 | OfficeBackground クラス設計・実装（背景要素定義・描画メソッド） | FR-601 |
| C-02 | ピクセルアート背景要素の Canvas 2D 描画実装（窓・デスク・PC・書類・コーヒーカップ・給湯室・出口・観葉植物） | FR-602 |
| C-03 | ZoneManager クラス実装（ゾーン定義・座標管理） | FR-603 |
| C-04 | 社員のゾーン間移動アニメーション実装（線形補間 Lerp + 歩行モーション） | FR-603 |
| C-05 | 時間帯演出（TimeOfDay 判定 + 色調フィルター）実装 | FR-604, FR-605 |
| C-06 | Canvas.js の 2 層レンダリング対応（背景レイヤー + キャラクターレイヤー） | FR-601 |
| C-07 | 背景ダーティフラグ管理（背景変更時のみ再描画） | SC-611 |
| C-08 | PC 画面の状態連動エフェクト（作業中はエディタ光点滅、エラー時は赤点滅） | FR-603 AS3, AS7 |
| C-09 | 背景描画パフォーマンス測定・最適化 | SC-611 |
| C-10 | 設定 `timeBasedLighting`・`officeTheme` の追加とパネル反映 | FR-901, FR-902 |
| C-11 | ゾーン移動・背景描画の単体テスト作成 | FR-801 |
| C-12 | オフィス背景の統合テスト作成（WebView 上の Canvas 描画検証） | FR-801 |
