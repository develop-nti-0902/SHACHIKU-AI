# Implementation Plan: Phase 1 — MVP（最小 viable 製品）

**Branch**: `002-phase1-mvp` | **Date**: 2026-07-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-phase1-mvp/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

社畜AI Phase 1 (MVP) は、Phase 0 で検証済みのプロトタイプ拡張を本番品質に引き上げる。コア機能は「オフィス表示 (WebView) + 単一社員 + 基本状態遷移 (7状態＋マウスクリック反応) + 表示/非表示トグル」。Copilot 状態検知はハイブリッド推論方式（`lm.selectChatModels` + エディタイベントバッファリング + ChatParticipant + InlineCompletion）を採用し、新規 `InferenceEngine` コンポーネントで統合する。アニメーション描画は Phase 0 のプログラム描画から Aseprite Spritesheet に移行する。テスト基盤として `vitest` + `@vscode/test-electron` を導入し、Constitution の 3 層テスト要件を満たす。

## Technical Context

**Language/Version**: TypeScript (VS Code 1.127.0, `@types/vscode` ^1.125.0)

**Primary Dependencies**: `@types/vscode`, WebView API (HTML/Canvas API), CSS Spritesheet + requestAnimationFrame, VS Code GlobalState (設定保存), Pixel Art PNG Spritesheet (Aseprite 作成), vitest + @vscode/test-electron

**Storage**: VS Code GlobalState で設定・社員名を保存。推論エンジンの編集バッファはメモリ上 (最大 200 エントリ / 直近 30 秒保持)

**Testing**: vitest (単体テスト) + `@vscode/test-electron` (統合テスト) + 手動 E2E (quickstart.md 検証)。カバレッジ目標 70%

**Target Platform**: VS Code Extension (Linux デスクトップ, 現環境のみ。macOS/Windows は Phase 2 以降)

**Project Type**: VS Code Extension (WebView ベースのカスタムパネル)

**Performance Goals**: TECHNICAL_SPEC.md Section 3 に準拠 — Webview メモリ 30MB以下, アイドル時CPU ほぼ0%, アニメーション時CPU 3%以下, インストールサイズ 3MB以下, フレームレート 60fps

**Constraints**: 
- VS Code 公開 API のみ使用（非公開 API 非依存 — Constitution II）
- プロンプト内容・生成コードのキャプチャ禁止 (FR-011, FR-501, Constitution II)
- 単一 OS (Linux) でのみ検証
- `retainContextWhenHidden: true` の維持 (Constitution II)
- reduced-motion 設定の尊重 (Constitution IV, FR-304)
- 推論エンジン編集バッファ: 最大 200 エントリ / 直近 30 秒
- デバッグログ: コンソールのみ / error/warn/info 3 段階 / 直近 50 行 (Clarification Q3)

**Scale/Scope**: 単一拡張機能・単一社員・単一 Copilot クライアント。Phase 1 のスコープは spec.md の 3 User Stories + 7 Edge Cases + Definition of Done 7 項目

## Constitution Check

*GATE: Must pass before research. Re-check after design.*

### Pre-Research (Phase 1 設計前) — 現在地

Constitution v1.0.0 に基づく評価:

| 原則 | 評価 | 根拠 |
|------|------|------|
| I. プロジェクトアイデンティティ | ✅ PASS | 「AI状態連動 × エンタメ」のコア不変。Phase 1 は MVP としてその具現化 |
| II. 技術的非交渉事項 | ✅ PASS | 公開 API のみ (FR-101〜107 は全公開 API)。プロンプト非キャプチャ (FR-501)。パフォーマンス目標 (FR-401〜405)。retainContextWhenHidden 維持 |
| III. アーキテクチャ原則 | ✅ PASS | メッセージパッシングは Phase 0 継承。描画方式は Spritesheet 移行 (Clarification Q1/A)。ハイブリッド推論方式。疎結合 (InferenceEngine 新設) |
| IV. 設計・UX 原則 | ✅ PASS | 表示位置/サイズ継承。アニメーションは意味論遵守。ユーザーコントロール最優先 (F-04)。reducedMotion 対応 (FR-304)。インクルーシブデザイン |
| V. テスト品質保証 | ✅ PASS | 3 層テスト導入予定 (vitest + @vscode/test-electron)。カバレッジ目標 70% |

**判定: ✅ PASS** — Constitution 違反なし。ゲート通過。

### Post-Design (Phase 1 設計後)

設計成果物（data-model.md, contracts/, quickstart.md 生成後）に再評価する。
現時点では違反の見込みなし。

## Project Structure

### Documentation (this feature)

```text
specs/002-phase1-mvp/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command) — 技術詳細調査
├── spec.md              # フィーチャー仕様 (3 User Stories, 20 Acceptance Scenarios)
├── data-model.md        # Phase 1 output (/speckit.plan command) — 本番データモデル
├── quickstart.md        # Phase 1 output (/speckit.plan command) — 検証ガイド
├── contracts/           # Phase 1 output (/speckit.plan command) — メッセージプロトコル更新
│   └── message-protocol.md
├── checklists/
│   └── requirements.md  # 仕様品質チェックリスト
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
extensions/shachiku-ai/          # VS Code Extension (単一プロジェクト)
├── .vscode/
│   ├── launch.json              # Extension Host launch config (更新: テスト設定追加)
│   └── tasks.json               # Build tasks
├── media/
│   ├── index.html               # WebView HTML (更新: 設定項目表示対応)
│   ├── style.css                # WebView styles (更新: panelSize 切替対応)
│   ├── canvas.js                # Canvas 描画 + Spritesheet 対応に更新
│   └── sprites/
│       └── shachiku-employee-spritesheet.png  # [NEW] Aseprite 製 Spritesheet
├── src/
│   ├── extension.ts             # Extension entry point (更新: InferenceEngine 統合)
│   ├── panel.ts                 # WebViewPanel manager (更新: 設定反映・サイズ切替)
│   ├── inferenceEngine.ts       # [NEW] 状態推論エンジン
│   ├── statusProvider.ts        # Phase 0 調査コード → 段階的削除対象
│   ├── nameGenerator.ts         # 社員名生成 (Phase 1 で有効化)
│   └── animator.ts              # [NEW] アニメーション状態管理・遷移制御
├── tests/                       # [NEW] テストディレクトリ
│   ├── unit/
│   │   ├── nameGenerator.test.ts
│   │   ├── inferenceEngine.test.ts
│   │   └── animator.test.ts
│   └── integration/
│       └── messageProtocol.test.ts
├── package.json                 # Extension manifest (更新: 新設定・テスト依存追加)
├── tsconfig.json                # TypeScript config (更新: tests/ 含む)
└── vitest.config.ts             # [NEW] vitest 設定
```

**Structure Decision**: 単一プロジェクト構成を継続。`extensions/shachiku-ai/` にソースコードを集約し、`specs/002-phase1-mvp/` に設計成果物を配置する（設計と実装の分離 = Constitution プロセスルール準拠）。Phase 1 では以下の新規ファイルを追加: `inferenceEngine.ts`, `animator.ts`, `tests/` ディレクトリ, `vitest.config.ts`, `sprites/` ディレクトリ。

## Complexity Tracking

Constitution Check は PASS のため、複雑性の正当化は不要。Phase 1 で導入する新規コンポーネント (`InferenceEngine`, `animator.ts`) はいずれも単一責任の原則に従い、Phase 0 のプロトタイプコードからの自然な分割である。
