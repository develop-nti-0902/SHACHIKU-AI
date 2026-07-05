# Implementation Plan: Phase 0 — 技術フィージビリティ調査

**Branch**: `001-phase0-feasibility-study` | **Date**: 2026-07-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-phase0-feasibility-study/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Phase 0 は社畜AI VS Code 拡張の技術フィージビリティ調査である。既存技術仕様 [TECHNICAL_SPEC.md](../../docs/TECHNICAL_SPEC.md) で仮定された「Copilot Extension API (`chatSession`) による状態検知」の現実可行性を検証し、同時に WebView ベースのプロトタイプ拡張を実装して CSS Spritesheet + requestAnimationFrame 方式によるアニメーション描画の可行性を確認する。調査結果は技術フィージビリティレポートとして文書化し、Phase 1（MVP）への移行判断を行う。

## Technical Context

**Language/Version**: TypeScript (VS Code 1.127.0)

**Primary Dependencies**: VS Code Extension API (`@types/vscode`), WebView API (HTML/CSS/Canvas API), CSS Spritesheet + requestAnimationFrame, VS Code GlobalState (設定保存), Pixel Art PNG Spritesheet (Aseprite 推奨)

**Storage**: VS Code GlobalState で設定・社員名の保存。Phase 0 プロトタイプでは調査結果は Markdown 文書として管理

**Testing**: 手動検証（VS Code 上で拡張機能を起動し、WebView 表示・アニメーション・状態検知を確認）。自動テストは Phase 1 以降

**Target Platform**: VS Code Extension (Linux デスクトップ, 現環境のみ)

**Project Type**: VS Code Extension (WebView ベースのカスタムパネル)

**Performance Goals**: TECHNICAL_SPEC.md に準拠 — Webview メモリ 30MB以下, アイドル時CPU ほぼ0%, アニメーション時CPU 3%以下, インストールサイズ 3MB以下, フレームレート 60fps

**Constraints**: VS Code 公開 API のみ使用（非公開 API 非依存）。Copilot のプロンプト内容・生成コードをキャプチャ禁止 (FR-011)。単一 OS (Linux) でのみ検証

**Scale/Scope**: 単一拡張機能・単一社員・単一の Copilot クライアント。Phase 0 のスコープは Copilot 状態検知調査 + プロトタイプ実装 + 技術フィージビリティレポート作成

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Pre-Research (Phase 0 開始前)**: ✅ PASS — Constitution はプロジェクトテンプレート状態であり、具体的な制約原則が定義されていない。

**Post-Design (Phase 1 設計後)**: ✅ PASS — 設計成果物（data-model.md, contracts/, quickstart.md）はプロジェクトの Constition に反していない。Phase 0 は調査フェーズであり、永続ストレージや複雑なアーキテクチャを導入しないため。

**注意**: Constitution が今後更新された場合、Phase 1 開始前に再評価が必要。

## Project Structure

### Documentation (this feature)

```text
specs/001-phase0-feasibility-study/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 0 output (/speckit.plan command)
├── quickstart.md        # Phase 0 output (/speckit.plan command)
├── contracts/           # Phase 0 output (/speckit.plan command)
└── tasks.md             # Phase 0 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
# VS Code Extension (Phase 0 prototype)
.vscode/
├── launch.json          # Extension Host launch config
└── tasks.json           # Build tasks

src/
├── extension.ts         # Extension entry point (activate/deactivate)
├── panel.ts             # WebViewPanel manager
├── statusProvider.ts    # Copilot state detection logic (調査対象)
└── nameGenerator.ts     # 日本企業風の社員名ランダム生成

media/
├── index.html           # WebView HTML
├── style.css            # WebView styles
├── canvas.js            # Character rendering & animation (rAF + Canvas)
└── sprites/             # Phase 1 以降で正式な Spritesheet を配置

package.json             # Extension manifest
tsconfig.json            # TypeScript config
```

**Structure Decision**: 標準的な VS Code Extension 構造（単一プロジェクト）。`yo generator-code` または同等のスキャフォールディングで生成。Phase 0 では最小構成に留める。

## Complexity Tracking

> Constitution Check は PASS のため、複雑性の正当化は不要。
