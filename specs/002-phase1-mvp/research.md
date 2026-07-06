# Phase 1 Research — MVP 技術詳細調査

**Created**: 2026-07-06 | **Spec**: [spec.md](./spec.md) | **Phase 0 Research**: [research.md](../001-phase0-feasibility-study/research.md)

## Topic 1: VS Code 拡張のテストフレームワーク

### 前提
Phase 1 では 3 層テスト（単体テスト・統合テスト・E2E テスト）が必須 (Constitution V)。
Phase 0 は手動検証のみで、テストフレームワークは未導入。

### 候補比較

| フレームワーク | VS Code 統合 | 速度 | Jest 互換 | 型安全 | 決定 |
|---------------|-------------|------|----------|--------|------|
| **vitest** | ✅ `@vscode/test-electron` で統合テスト可能 | ⚡ esbuild ベースで高速 | ✅ Jest API 互換 | ✅ TypeScript ネイティブ | **採用** |
| mocha | ✅ デファクトスタンダード | 🐢 遅い | ❌ | ⚠️ 別途 @types 必要 | 非採用 |
| jest | ❌ ESM 対応不完全 | 🐢 jsdom 依存 | — | ⚠️ ts-jest で transpile | 非採用 |

### 決定

| 項目 | 決定 |
|------|------|
| **単体テスト** | `vitest` — 型安全・高速・Jest API 互換。`src/` の各モジュール（nameGenerator, statusProvider, panel, inferenceEngine）を対象とする |
| **統合テスト** | `vitest` + `@vscode/test-electron` — Extension Host 上でメッセージパッシングの動作検証 |
| **E2E テスト** | 手動検証 (quickstart.md のシナリオ実施)。自動化は Phase 2 以降 |
| **カバレッジ** | `vitest --coverage` + `@vitest/coverage-v8` で計測。目標 70% |

### セットアップ手順

```bash
npm install -D vitest @vscode/test-electron @vitest/coverage-v8
```

`vitest.config.ts` で TypeScript の設定を繼承し、`@vscode/test-electron` の統合テストは別設定ファイルで管理する。

---

## Topic 2: Spritesheet アセット仕様

### 前提
Phase 1 でプログラム描画から Spritesheet に移行 (Clarification Q1 / 選択肢 A)。
Phase 0 のキャラクターサイズ・フレーム構造をベースに Spritesheet を設計する。

### Phase 0 のプログラム描画パラメータ

| パラメータ | 値 |
|-----------|-----|
| キャラクターサイズ (dots) | 24 × 32 ドット |
| 表示倍率 | 2x (1 dot = 2×2 px) |
| キャラクター描画サイズ | 48 × 64 px |
| フレーム数 (全 9 状態) | 17 フレーム |
| パレット色数 | 9 色 (透明含む) |

### アニメーション状態とフレーム数

| 状態 | フレーム数 | 種別 | ループ | 終了後 |
|------|-----------|------|-------|--------|
| `idle` | 2 | ループ | ✅ 連続 | — |
| `commuting_in` | 2 | 単発 | ❌ | → idle |
| `working` | 2 | ループ | ✅ 連続 | — |
| `coffee_break` | 2 | ループ | ✅ 連続 | — |
| `error` | 2 | 単発 | ❌ | → idle (2 秒後) |
| `celebrating` | 2 | 単発 | ❌ | → idle (1.2 秒後) |
| `overtime` | 2 | ループ | ✅ 連続 | — |
| `commuting_out` | 2 | 単発 | ❌ | → idle (1.5 秒後) |
| `react_click` | 2 | 単発 | ❌ | → 直前状態 (0.8 秒後) |
| **合計** | **18 フレーム** | | | |

### Spritesheet レイアウト設計

```text
Spritesheet 1枚 (PNG, Indexed Color, 48px × 64px × 18frames)

レイアウト方式: 横 1 列 (48×18 = 864px) × 縦 64px

┌────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┐
│idle│idle│com │com │work│work│ coff│coff│err │err │cele│cele│over│over│com │com │reac│reac│
│ 0  │ 1  │_in0│_in1│ 0  │ 1  │_br0│_br1│ 0  │ 1  │ br0│ br1│time│time│_out│_out│t_cl│t_cl│
│    │    │    │    │    │    │    │    │    │    │    │    │ 0  │ 1  │ 0  │ 1  │k 0  │k 1  │
└────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┘
 0    1    2    3    4    5    6    7    8    9   10   11   12   13   14   15   16   17
```

- **ファイル名**: `shachiku-employee-spritesheet.png`
- **保存先**: `extensions/shachiku-ai/media/sprites/`
- **形式**: PNG (Indexed Color / 8bit)
- **1 フレームサイズ**: 48 × 64 px
- **Spritesheet 全体**: 864 × 64 px
- **ファイルサイズ目安**: 3〜8KB (Indexed Color PNG 圧縮)
- **作成ツール**: Aseprite 推奨

### Phase 0 プログラム描画からの移行計画

1. Aseprite で Spritesheet を作成 (Phase 0 のドット絵パターンを参考に)
2. `canvas.js` に Spritesheet 読み込み・描画モードを追加
3. プログラム描画モードをフォールバックとして維持
4. Spritesheet の動作確認後、プログラム描画コードを削除

---

## Topic 3: 推論エンジン信頼度閾値

### 前提
FR-104 で信頼度閾値のデフォルト 0.6 を規定。
Clarification Q2 で編集バッファ 200 エントリ / 30 秒を確定。

### 閾値設計

| 閾値 | 挙動 | メリット | デメリット |
|------|------|---------|-----------|
| 0.4 | 低め — より敏感に反応 | 状態遷移の遅延が少ない | 誤検知 (false positive) 増加 |
| **0.6** | **標準 — バランス型** | **誤検知と検知遅延のバランス最適** | **Phase 1 で実測チューニングが必要** |
| 0.8 | 高め — 確実な時のみ反応 | 誤検知が少ない (false positive 減) | 検知遅延増加・未検知リスク |

### 決定

**デフォルト閾値 0.6 を維持。**

Phase 1 では以下の検証を行い、必要に応じて調整する:
1. 実使用での false positive / false negative 率を計測
2. 閾値を 0.4 / 0.6 / 0.8 に変更した際の挙動を A/B 比較
3. 結果を SPECIFICATION.md または別途設計メモに記録

### 状態推定ルール

| 観測パターン | 推定状態 | 信頼度 | 備考 |
|-------------|---------|--------|------|
| 30 秒以上編集なし → 突然 200 文字以上の変更 | `working` | 0.7〜0.9 | Copilot 補完/生成の典型的パターン |
| 断続的な小変更 (10〜50 文字/回) | `working` | 0.4〜0.6 | ユーザー入力との区別が困難 |
| 100 文字/秒以上の継続的変更が 5 秒以上 | `working` | 0.8〜0.9 | ほぼ確定的に Copilot 生成 |
| 変更急停止 + エラーダイアログ検知 | `error` | 0.5〜0.7 | エラー検知は信頼度低め |
| 変更急停止 (正常) | `complete` | 0.5〜0.6 | 変更停止のみでは不完全 |
| 10 分以上編集なし | `idle` | 0.9 | 確定的 |
| InlineCompletion トリガー後に高頻度変更 | `working` | +0.1 補正 | 補完トリガーを補助指標として加算 |

---

## Topic 4: 推論エンジンアーキテクチャ (新規コンポーネント設計)

### 責務
Phase 0 の `StatusProvider` は「調査用の全アプローチ実装」だった。
Phase 1 ではこれを再構成し、実運用向けの `InferenceEngine` として分離する。

### コンポーネント構成

```
StatusProvider (Phase 0 から継承・整理)
├── CopilotAccessChecker     ── lm.selectChatModels ラッパー
├── EditorActivityMonitor    ── onDidChangeTextDocument + バッファリング
├── CompletionTriggerMonitor ── InlineCompletionItemProvider
├── TaskStateMonitor         ── onDidStartTask/EndTask
└── ChatParticipantMonitor   ── createChatParticipant

InferenceEngine (Phase 1 新規)
├── state: CopilotStatus (idle/working/complete/error)
├── confidence: number (0.0-1.0)
├── buffer: EditBufferEntry[] (max 200, 30s window)
├── estimate(): CopilotStatus     ← 各モニターの入力を統合
├── onStateChange(callback)       ← 信頼度が閾値を超えた時のみ発火
└── reset(): void                 ← クリーンアップ時
```

### StatusProvider → InferenceEngine 移行計画

1. `InferenceEngine` クラスを新規作成 (`src/inferenceEngine.ts`)
2. 各モニターを `StatusProvider` から `InferenceEngine` に移行
3. `StatusProvider` は後方互換のアダプターとして維持 (Phase 1 完了後削除)
4. `extension.ts` が `InferenceEngine` を直接利用するように変更
