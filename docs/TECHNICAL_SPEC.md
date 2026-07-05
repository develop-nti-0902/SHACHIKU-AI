# 社畜AI — 技術仕様書

> **Version**: 0.1.1 (Phase 0 調査結果反映)
> **Related**: [SPECIFICATION.md](./SPECIFICATION.md)（コンセプト・機能仕様）
> **Status**: Phase 0 調査完了 / Section 5 ・ 6 更新済

---

## 1. アーキテクチャ概要

```
┌─────────────────────────────────────────┐
│          VS Code Extension               │
│  ┌────────────┐  ┌────────────────────┐ │
│  │ Extension  │  │  Webview Panel     │ │
│  │ Host       │  │  (Office Render)   │ │
│  │  ┌──────┐  │  │  ┌──────────────┐ │ │
│  │  │State │──│─▶│  │ Canvas 描画  │ │ │
│  │  │Detect│  │  │  │ (Sprite+CSS) │ │ │
│  │  └──────┘  │  │  └──────────────┘ │ │
│  │  ┌──────┐  │  │  ┌──────────────┐ │ │
│  │  │Name  │  │  │  │ マウスイベント│ │ │
│  │  │Gen   │  │  │  │ 処理         │ │ │
│  │  └──────┘  │  │  └──────────────┘ │ │
│  └────────────┘  └────────────────────┘ │
│       │                                   │
│       ▼                                   │
│  ┌──────────────────────────────────────┐ │
│  │ VS Code API / Copilot Session Events │ │
│  └──────────────────────────────────────┘ │
└─────────────────────────────────────────────┘
```

| コンポーネント | 責務 |
|--------------|------|
| **Extension Host** | Copilot のセッション状態を購読し、状態変化を Webview にポストメッセージで送信 |
| **Webview (Office Render)** | 受け取った状態に応じて Canvas + CSS でアニメーションを描画 |
| **State Detector** | Copilot Chat の `chatSession` イベントや VS Code タスクイベントを監視 |
| **Name Generator** | 日本企業風の社員名をランダム生成（例：田中太郎、佐藤花子） |
| **Mouse Event Handler** | 社員クリックを検出し、対応するアニメーションを再生 |

---

## 2. 技術スタック（候補）

| レイヤー | 技術候補 | 備考 |
|----------|---------|------|
| **Extension Host** | TypeScript | VS Code 拡張の標準 |
| **Webview** | HTML + CSS + Canvas API | Canvas 描画方式を採用 |
| **Animation** | CSS Spritesheet + requestAnimationFrame | 軽量で60fps。GIFより制御性が高い |
| **State Detection** | VS Code API / Copilot Extension API | Copilot のセッション状態 `chatSession` を購読 |
| **Storage** | VS Code GlobalState | 設定・社員名の保存 |
| **Art Assets** | Pixel Art PNG Spritesheet | ドット絵でファイルサイズを最小化 |

### 2.1 採用判断の基準

- **Webview 方式**: VS Code 拡張でリッチなビジュアル表現をする場合の標準。DOM操作が可能でマウスイベント処理も容易。
- **Canvas + Spritesheet**: vscode-pets は GIF スプライト方式だが、GIF はフレーム制御が困難。Spritesheet + requestAnimationFrame でより細かい制御を実現する。
- **Pixel Art**: 描画コストが低く、ファイルサイズが小さく、拡張機能のインストールサイズを抑えられる。

---

## 3. パフォーマンス要件

| 指標 | 目標値 | 備考 |
|------|-------|------|
| Webview メモリ使用量 | 30MB 以下 | vscode-pets の実績値を参考に設定 |
| アイドル時 CPU 使用率 | ほぼ 0% | アニメーション停止＋Canvas 抑制 |
| アニメーション動作時 CPU | 3% 以下 | vscode-pets は1%未満を達成 |
| 拡張機能インストールサイズ | 3MB 以下 | アセット含む |
| フレームレート | 60fps | requestAnimationFrame に同期 |

---

## 4. アセット設計方針

- **ピクセルアート（ドット絵）** スタイルを採用。描画コスト低減とファイルサイズ最小化を両立
- vscode-pets の GIF + Canvas 方式に対し、**1枚の Spritesheet + requestAnimationFrame** でより制御性の高いアニメーションを実現
- アニメーションパターン: 7状態＋マウスインタラクション
- 社員アバターは性別・外見を固定しない汎用的なシルエット
- アセット作成ツール: Aseprite（ピクセルアートのデファクトスタンダード）を推奨

---

## 5. 状態検知の実装方式

### 5.1 検知対象と方式

| 連携対象 | 検知できる状態 | 実装方式 | 優先度 | Phase 0 評価 |
|----------|---------------|---------|--------|-------------|
| GitHub Copilot | リクエスト中／応答生成中／応答完了／エラー | **ハイブリッド推論** (1) `lm.selectChatModels` で利用可能性確認, (2) エディタイベントバッファリング分析によるヒューリスティック推論, (3) 自前 ChatParticipant のライフサイクル検知 | 1st | ⚠️ `chatSession` 購読は不可。公開 API のみでは確定的検知不可。複数の間接手法を組み合わせた推論が必要 |
| VS Code タスク | ビルド中／テスト実行中／完了／失敗 | VS Code Task API (`onDidStartTask`, `onDidEndTask`) | 2nd | ✅ Feasible。タスク開始・終了を確定的に検知可能 |
| Terminal | コマンド実行中／完了 | VS Code Terminal API (`onDidOpenTerminal`, `onDidCloseTerminal`) | 3rd | ✅ Feasible。ターミナル開閉を検知可能 |
| Git | コミット／プッシュ／マージ中 | VS Code Git Extension API | Future | — |

**Phase 0 調査結果の要点**:
- `chatSession` イベントは公開 Extension API として提供されていない
- `vscode.lm.selectChatModels({ vendor: 'copilot' })` で Copilot の利用有無は確認できる
- Copilot の動作状態（生成中／完了）は、エディタ変更パターンの統計的分析で推論する（確定的ではない）
- 代替として自前の ChatParticipant を実装し、そのリクエストライフサイクルを状態検知の参考指標とする
- Proposed API (`languageModelProxy`) は将来の選択肢として記録。Phase 1 で安定化状況を再評価

> **参照**: Phase 0 調査の詳細は [research.md](../specs/001-phase0-feasibility-study/research.md) を参照。

### 5.2 状態変化からアニメーションへのマッピング

| 検知イベント | 状態 | 再生するアニメーション |
|------------|------|---------------------|
| Copilot リクエスト開始 | 出勤 | 歩いて席へ |
| Copilot 応答生成中 | コード生成中 | タイピングモーション |
| Copilot エラー | エラー | 机に突っ伏す |
| テスト成功（タスク完了） | テスト成功 | ガッツポーズ |
| 処理が長引いている | 長い処理中 | コーヒーを飲む |
| 長時間タスク継続 | 残業 | 疲れた表情＋ため息 |
| 全タスク完了 | 完了・退勤 | 荷物をまとめて去る |

---

## 6. 技術リスク

| # | リスク | 影響 | 対策案 |
|---|--------|------|--------|
| TR-01 | Copilot がセッション状態を公開する API を提供していない | コア機能の実現不可 | 【Phase 0 確定】`chatSession` は非公開。対策: (1) `lm.selectChatModels` で利用可能性確認, (2) エディタイベントの統計的推論エンジンで代替, (3) 自前 ChatParticipant のライフサイクルを併用。確定的検知は不可能なため、エンターテインメント性を損なわない「推論ベースの状態推定」を前提に Phase 1 を設計する |
| TR-02 | Webview のパフォーマンス負荷が許容値を超える | 開発体験の低下 | Canvas + Spritesheet 採用、vscode-pets の1%未満を目標に最適化。必要に応じてフレームレートを30fpsに制限 |
| TR-03 | アニメーションアセットの作成コストが想定を超える | 開発期間の長期化 | ピクセルアートに特化、7状態＋1インタラクションに限定。OSS としてコミュニティからのアセットコントリビューションを受け付ける体制を整備 |

---

## 7. 付録：先行事例からの技術的学び

| 観点 | vscode-pets の知見 | 社畜AIへの適用 |
|------|-------------------|---------------|
| **描画方式** | Canvas + GIF スプライト。GIFはフレーム制御に難があり、アニメーションの切り替えに不向き | CSS Spritesheet + requestAnimationFrame でフレーム単位の制御を実現 |
| **テーマ実装** | 背景テーマごとに foreground / background の2層画像＋エフェクト（雪・星・落ち葉）を Canvas で重ね描き | オフィス内装テーマとして同様のレイヤー構成を採用。Phase 3 で対応 |
| **パフォーマンス** | アイドル時はアニメーションを完全停止して CPU 使用率をほぼ0%に抑制 | 同様の戦略を採用。requestAnimationFrame の停止／再開で制御 |
| **マルチプラットフォーム** | Webview 内で完結するため vscode.dev でも動作 | webpack 構成で Web 拡張としてもビルド可能にする |
| **ローカライズ** | Crowdin で翻訳管理。25言語以上に対応 | 吹き出しテキストなど言語リソースを外部 JSON に外出し。Phase 3 以降で対応 |

---

**© 2026 SHACHIKU-AI Project**
