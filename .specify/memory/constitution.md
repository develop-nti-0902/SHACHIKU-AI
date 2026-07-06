<!--
  ============================================================================
  Sync Impact Report — Constitution v1.0.0
  ============================================================================
  Version change: template (unversioned) → 1.0.0
  This is the initial constitution definition for the SHACHIKU-AI (社畜AI)
  project, transitioning from the generic speckit template to a project-specific
  governance document.

  Principles:
    - I.   プロジェクトアイデンティティ (NEW)
    - II.  技術的非交渉事項 (NEW)
    - III. アーキテクチャ原則 (NEW)
    - IV.  設計・UX 原則 (NEW)
    - V.   テスト品質保証（最優先事項）(NEW)

  Added sections:
    - プロセスルール（開発フロー）
    - プライバシーと倫理
    - ガバナンス

  Removed sections: なし

  Templates requiring updates:
    - .specify/templates/plan-template.md — ✅ 更新不要
      （Constitution Check セクションは汎用的）
    - .specify/templates/spec-template.md — ✅ 更新不要
    - .specify/templates/tasks-template.md — ✅ 更新不要
    - .specify/templates/checklist-template.md — ✅ 更新不要
    - .specify/templates/constitution-template.md — ✅ 更新不要
      （本ファイルはテンプレートの具現化であり、テンプレート自体は維持）

  Follow-up TODOs:
    - なし（全プレースホルダーを解決済み）
  ============================================================================
-->

# SHACHIKU-AI (社畜AI) Constitution

## Core Principles

### I. プロジェクトアイデンティティ

社畜AI は「AI エージェントの状態にリアルタイム連動する世界初の
VS Code 拡張」である。単なるデスクトップマスコットではなく、
AI 開発という行為そのものをエンターテインメントに変換する。

- AI エージェントの待ち時間を「会社の日常」として
  直感的かつユーモラスに表現する。
- ブラック企業のパロディは「共感性のあるユーモア」の範囲に
  留め、過度なブラックジョークや特定集団を貶める表現は禁止する。
- パフォーマンス可視化・分析ツールにはならない。
  UI はエンタメ表現に徹し、数値やグラフは表示しない。

### II. 技術的非交渉事項

以下の制約はプロジェクトの根幹に関わるため、いかなる状況でも
遵守しなければならない。

- **公開 API のみ使用**: VS Code の非公開 API
  (Copilot 内部の `chatSession` 等) への依存は禁止する。
  Copilot の内部実装に踏み込まない。
- **プロンプト/コードのキャプチャ禁止 (FR-011)**:
  プロンプト内容・生成コード・エディタ内容の保存・外部送信は
  一切行わない。状態メタデータ（変化の有無、タイムスタンプ）のみ
  収集対象とする。
- **パフォーマンス目標の遵守**:
  WebView メモリ使用量 30MB 以下、アイドル時 CPU ほぼ 0%、
  アニメーション時 CPU 3% 以下、インストールサイズ 3MB 以下、
  フレームレート 60fps を目標とし、ユーザーの開発体験を損なわない。
- **`retainContextWhenHidden: true` の維持**:
  パネル非表示→再表示時の状態消失を防ぐ。

### III. アーキテクチャ原則

設計上の統一された判断基準。

- **メッセージパッシングアーキテクチャ**:
  Extension Host ⇄ WebView 間の双方向通信は
  `MessageEnvelope` (`command` + `data` + `error`) 形式に従う。
- **描画方式**: CSS Spritesheet + `requestAnimationFrame`
  を標準とする。Phase 0 のプログラム描画は暫定対応とし、
  Phase 1 以降で正式な Spritesheet に差し替える。
- **Copilot 状態検知**: 「ハイブリッド推論方式」を標準とする。
  確定的検知が不可能であることを前提に、
  `lm.selectChatModels` + エディタイベント推論 +
  自前 ChatParticipant の組み合わせで状態を推定する。
- **疎結合**: `StatusProvider` は検知・推論に専念し、
  `PanelManager` が受け取った状態を WebView に伝達する。
  状態検知とアニメーション制御を疎結合に保つ。

### IV. 設計・UX 原則

一貫したユーザー体験を提供するための設計指針。

- **表示位置とサイズ**:
  デフォルト表示位置は VS Code 右下、
  デフォルトサイズは 240×160px とし、ユーザーの編集領域を
  極力妨げない。
- **アニメーションの意味論**:
  アニメーションは「社員の行動」として意味のあるもののみ
  実装する。意味のない装飾アニメーションは追加しない。
- **ユーザーコントロールの最優先**:
  表示/非表示のトグル機能 (F-04) を必ず提供し、
  ユーザーが常に表示を制御できるようにする。
- **アクセシビリティ**:
  VS Code の `reducedMotion` 設定を尊重し、
  アニメーションを無効化できるようにする。
- **インクルーシブデザイン**:
  社員アバターは汎用的なシルエットとし、
  性別・人種・特定個人を連想させないデザインとする。

### V. テスト品質保証（最優先事項）

このプロジェクトにおいて、品質保証は全ての開発活動の基盤である。
いかなる機能追加・改修も、対応するテストなしで完了とみなさない。

- **3 層のテスト必須**:
  (1) **単体テスト**: 個々の関数・クラスのロジックを網羅する。
  (2) **統合テスト**: Extension Host と WebView 間の
  メッセージパッシング・状態連動の正しさを検証する。
  (3) **E2E テスト**: VS Code Extension Development Host 上で
  実際の UI 表示・アニメーション・コマンド動作を確認する。
- **「実際に動くこと」が最高の価値基準**:
  設計の美しさより、拡張機能が VS Code 上で正常に動作し、
  期待通りのユーザー体験を提供することを最優先する。
- **自動化の推進**:
  テストは自動化可能なものから順に自動化する。
  単体テスト → 統合テストの順に CI へ組み込み、
  E2E テストは手動検証を前提としつつ自動化の feasibility を
  継続評価する。
- **Test-Driven Debugging**:
  バグ発見時は、修正前に再現テストを先に書く。
  再発防止のためのテストを必ず追加する。

## プロセスルール（開発フロー）

### 開発ワークフロー

- 全機能開発は speckit ワークフローに従う。
  自然言語による要求定義 → `speckit.specify` →
  `speckit.clarify` → `speckit.plan` → `speckit.tasks` →
  `speckit.implement` → `speckit.converge` の順で進める。
- 設計成果物は必ず `specs/<feature-branch>/` 配下に配置する。
  `spec.md`, `plan.md`, `tasks.md`, `data-model.md`,
  `contracts/` を含む。

### 品質ゲート

- **Constitution Check**: Phase 移行判定には必ず
  Constitution Check を実施する。Phase N 開始前と
  Phase N 設計後に Gate を設け、憲章違反がないことを確認してから
  次フェーズに進める。

### リポジトリ構造

- VS Code 拡張のソースコードは `extensions/shachiku-ai/` に
  集約する。`specs/`（設計成果物）と `extensions/`（実装コード）
  の分離を厳守する。

### 命名規則

| カテゴリ | ルール |
|----------|--------|
| コマンド ID | `shachiku-ai.<action>`（スネークケース） |
| 設定キー | `shachiku-ai.<propertyName>`（キャメルケース） |
| アニメーション状態 | 動詞の現在分詞または過去形で統一 |
| メッセージコマンド | `set<Entity>` / `<event>` 形式 |
| TypeScript クラス | PascalCase、責務を明示 |

## プライバシーと倫理

- **データ収集の禁止**:
  Copilot のプロンプト内容・生成コード・エディタ内容の
  保存・外部送信は一切行わない。状態メタデータのみを扱う。
- **テレメトリー**:
  利用状況の収集は行わない
  （VS Code の標準テレメトリー設定に従う）。
- **オープンソース**:
  MIT ライセンスを維持し、他者がコントリビュートしやすい
  環境を整備する。

## Governance

### 憲章の位置づけ

本憲章 (Constitution) は、SHACHIKU-AI プロジェクトの全ての
開発活動における最上位の規範である。全ての設計・実装・レビューは
本憲章に準拠しなければならない。

### 改正手続き

1. 改正案は Pull Request として提案する。
2. 改正内容は Sync Impact Report とともに Constitution ファイルに
   反映する。
3. 承認にはプロジェクトメンテナーによるレビューと承認が必要。
4. 改正後は直ちに効力を持ち、全メンバーは改正後の憲章に従う。

### バージョニング方針

Constitution のバージョンは Semantic Versioning に従う。

- **MAJOR**: 後方互換性のないガバナンス変更・原則の削除・再定義。
- **MINOR**: 新たな原則・セクションの追加またはガイダンスの拡充。
- **PATCH**: 明確化・文言修正・タイポ修正・非意味的な改善。

### コンプライアンスレビュー

- 全 Pull Request は憲章準拠のレビューを受ける。
- 複雑性（アーキテクチャ、依存関係、スコープ）は
  憲章の各原則との整合性を考慮し正当化されなければならない。
- Phase 移行時の Constitution Check では、
  該当 Phase の設計成果物が憲章に反していないことを確認する。

**Version**: 1.0.0 | **Ratified**: 2026-07-06 | **Last Amended**: 2026-07-06
