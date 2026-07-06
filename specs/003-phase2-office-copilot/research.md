# Phase 2 Research — オフィス再現 & Copilot 統合改善 技術調査

**Created**: 2026-07-07 | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

---

## Topic 1: オフィス背景描画方式 — 統合 Canvas ハイブリッド方式

### 前提
Phase 2 では Phase 1 の単一キャラクター表示から、オフィス環境の再現に拡張する。
仕様書 FR-601〜FR-606 で定義された要件を実現するための描画方式を評価した。

### 候補比較

| 方式 | 柔軟性 | パフォーマンス | 時間帯演出 | メモリ使用量 | アセット管理 |
|------|--------|---------------|-----------|-------------|-------------|
| **統合 Canvas プログラム描画** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐（HSL一括変換） | 低（コードのみ） | 不要 |
| **統合 Canvas ハイブリッド（採用）** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐（画像はCSS filter併用） | 中（+画像数枚） | `media/bg/` に PNG 数枚 |
| CSS レイヤー + Canvas | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ | 低 | 背景画像 + CSS |
| Spritesheet 背景 | ⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐ | 中 | Spritesheet 別途必要 |

### 決定

| 項目 | 決定 |
|------|------|
| **方式** | **統合 Canvas ハイブリッド方式** — 基本要素（デスク・PC・書類・コーヒーカップ等）は Canvas 2D API（fillRect, arc, lineTo 等）のプログラム描画。複雑な装飾要素（窓の外の景色・観葉植物等）は `media/bg/` 配下に画像アセット（PNG）として配置し、`webview.asWebviewUri()` で解決する |
| **レイヤー構成** | Canvas 内 2 層: (1) 背景レイヤー — オフィス背景全体、時間帯色調フィルター適用, (2) キャラクターレイヤー — 社員 Spritesheet + ゾーン移動 |
| **時間帯演出** | プログラム描画部分: HSL 変換で一括色調変更。画像アセット部分: Canvas グローバルアルファ + 色調フィルターオーバーレイ |
| **背景用 Spritesheet** | 追加しない。Spritesheet は社員キャラクター用のみ維持 |
| **ダーティフラグ** | 背景レイヤーにダーティフラグを導入。背景要素の変更（時間帯切替・テーマ変更）があった場合のみ再描画 |

### 根拠

1. **プログラム描画の優位性**: 時間帯による色調変更を HSL 変換で一括適用できる。デスク・PC などの基本形状は fillRect 数回で描画可能で、画像アセットより軽量
2. **ハイブリッドの理由**: 窓の外の景色（空・雲・ビル群）や観葉植物はプログラム描画では表現が困難かつコード量が増大する。数枚の PNG で品質と実装コストのバランスを取る
3. **`webview.asWebviewUri()` 遵守**: 画像アセットは必ず `panel.ts` で URI 解決し `window.__bgUris` として注入する。相対パス禁止（Phase 1 Lessons Learned）
4. **ファイルサイズ**: 背景用 PNG は 3-5 枚で合計 10-50KB 程度に収まる見込み

### 背景要素設計

| 要素 | 種別 | 描画方式 | 時間帯影響 |
|------|------|---------|-----------|
| 床 | 基本要素 | programmatic (fillRect, gradient) | ✅ 色調変化 |
| 壁 | 基本要素 | programmatic (fillRect, gradient) | ✅ 色調変化 |
| 窓（外の景色） | 装飾要素 | PNG asset (`media/bg/window.png`) | ✅ オーバーレイ色調 |
| デスク | 基本要素 | programmatic (fillRect, lineTo) | ✅ 色調変化 |
| PC（本体・画面） | 基本要素 | programmatic (fillRect + 状態エフェクト) | ✅ 画面輝度調整 |
| 書類 | 基本要素 | programmatic (fillRect 積層) | ✅ 色調変化 |
| コーヒーカップ | 基本要素 | programmatic (arc + rect) | ✅ 色調変化 |
| 給湯室カウンター | 基本要素 | programmatic (fillRect) | ✅ 色調変化 |
| 出口扉 | 基本要素 | programmatic (fillRect + lineTo) | ✅ 色調変化 |
| 入口扉 | 基本要素 | programmatic (fillRect + lineTo) | ✅ 色調変化 |
| 観葉植物 | 装飾要素 | PNG asset (`media/bg/plant.png`) | ✅ 暗色フィルター |
| 時計（壁掛け） | 基本要素 | programmatic (arc + lineTo) | ❌ 常に表示 |

---

## Topic 2: Status Bar 監視 API 有無

### 前提
FR-702 で Status Bar 監視による Copilot 状態の確定的検知を要件として定義。
Phase 0 調査で `vscode.lm.selectChatModels` による Copilot 利用確認は可能だが、生成中状態を
リアルタイム取得する API は未確認。

### 調査結果

| アプローチ | API 種別 | 利用可否 | 信頼度 | 備考 |
|-----------|---------|---------|--------|------|
| `vscode.lm.selectChatModels({ vendor: 'copilot' })` | 公開 API | ✅ 利用可能 | 0.5（利用可/不可のみ） | Phase 1 で確認済み |
| Copilot Status Bar の状態読取 | 非公開（推定） | ❌ 不可の可能性大 | 0.9（できれば理想的） | 公開 API として提供されている形跡なし |
| `vscode.extensions.getExtension('github.copilot')` | 公開 API | ✅ 利用可能 | 0.3（有効/無効のみ） | Copilot 拡張の有無は確認できるが、動作状態は不明 |
| `vscode.commands.executeCommand` 経由の状態取得 | 非公開（推定） | ❌ 未確認 | 不明 | 非公開 API 依存のリスク |

### 決定

| 項目 | 決定 |
|------|------|
| **Status Bar 監視 API** | 公開 API としての存在は確認できず。Phase 2 の調査フェーズで改めて確認するが、**期待しない** 方針 |
| **API 存在時の対応** | 最優先モニター（信頼度 0.9）として実装 |
| **API 不在時のフォールバック** | **ChatParticipant 転送シグナル強化** (Option B)。ステータスバー常駐アイコン + @mention UX 強化 |
| **非公開 API の不使用** | Constitution II に基づき、非公開 API への依存は一切行わない |

### フォールバック時の期待精度

| モニター | 信頼度 | 状態 |
|---------|--------|------|
| Task API | 0.85 | ✅ 確定的検知（ビルド/テスト） |
| ChatParticipant (強化後) | 0.7 | ✅ @mention UX 強化で捕捉率向上 |
| エディタ編集バッファ推論 | 0.6 | ⚠️ 従来のヒューリスティック |
| Status Bar 監視 | — | ❌ 不在 |

→ Status Bar 監視がなくても、Task API + ChatParticipant 強化で Phase 1 比の精度向上は見込める。

---

## Topic 3: ChatParticipant 自動アタッチ — 2 トラック方式

### 前提
FR-701 で ChatParticipant による Copilot Chat リクエスト傍受を要件として定義。
Phase 1 では `@shachiku-ai.monitor` の明示的 @mention 方式で実装済み。

### 調査結果

| アプローチ | 実現性 | Constitution 適合 | 備考 |
|-----------|--------|------------------|------|
| @mention 必須（現状） | ✅ 実現済み | ✅ 公開 API | Phase 1 で動作確認済み |
| @mention 不要（自動傍受） | ❌ 非公開 API | ❌ 違反リスク | `createChatParticipant` の仕様上、@mention は必須 |
| リクエスト転送（仲介） | ✅ 実現可能 | ✅ 公開 API | リクエスト受信 → Copilot に転送 → 応答をユーザーに返す。転送の有無でリクエスト発生を検知可能 |

### 決定

| 項目 | 決定 |
|------|------|
| **Track 1（Phase 2 本実装）** | @mention 方式を前提 + UX 強化。ステータスバー常駐アイコンクリックで `@shachiku-ai.monitor` を自動挿入した Copilot Chat を開く |
| **Track 2（調査のみ）** | @mention 不要の非公開 API の有無を調査。存在確認できた場合のみ Phase 3 以降での導入を検討 |
| **リクエスト転送の活用** | ChatParticipant のリクエスト転送機能を使い、受信→転送→応答のライフサイクルを監視。これにより「リクエスト開始」「応答完了」「エラー」を検知 |

### UX 強化による実用性向上

| 強化策 | 説明 | 優先度 |
|--------|------|--------|
| ステータスバー常駐アイコン | 社畜AI のアイコンを常駐表示。クリックで `@shachiku-ai.monitor` 挿入済みの Copilot Chat を開く | P1 |
| コマンド追加 | 「社畜AI: Copilot に監視付きで質問」コマンドを追加 | P1 |
| ツールチップ | アイコンホバー時に「@shachiku-ai.monitor で状態連動！」と表示 | P2 |
| 初回案内 | 拡張機能初回起動時に `@shachiku-ai.monitor` の使い方を通知 | P2 |

---

## Topic 4: 背景要素 — アセット仕様

### アセット一覧

| ファイル名 | サイズ目安 | 内容 | 備考 |
|-----------|-----------|------|------|
| `media/bg/window.png` | 5-10KB | 窓の外の景色（空・雲・ビル遠景） | 透過 PNG、Indexed Color |
| `media/bg/plant.png` | 3-5KB | 観葉植物（机の横に配置） | 透過 PNG、Indexed Color |
| `media/bg/desk-items.png` | 2-3KB | デスク上の小物（書類の山等）【オプション】 | プログラム描画が難しい場合のみ |

### 画像アセットルール

1. 全画像アセットは `media/bg/` 配下に配置
2. フォーマット: PNG (Indexed Color / 8bit)、透過対応
3. URI 解決: `panel.ts` で `webview.asWebviewUri()` を使用し、`window.__bgUris` として注入
4. 相対パス禁止（Phase 1 Lessons Learned — LL-01）
5. 時間帯演出: 画像アセットには Canvas のグローバルアルファオーバーレイを適用

### プログラム描画 色パレット（オフィス基本色）

| 要素 | 昼（基準） | 朝 | 夕方 | 夜 |
|------|-----------|-----|------|-----|
| 壁 | #E8E0D8 | #F0E8D8 | #E8D0B8 | #383038 |
| 床 | #C8B8A8 | #D0C0A8 | #C8A888 | #282028 |
| デスク | #A09888 | #A8A088 | #A08868 | #181018 |
| PC 画面(off) | #404048 | #404048 | #404048 | #182030 |
| PC 画面(作業中) | #88BBEE | #88BBEE | #88BBEE | #4488CC |
| PC 画面(エラー) | #EE4444 | #EE4444 | #EE4444 | #CC2222 |

---

## Topic 5: ゾーン設計と座標マッピング

### ゾーン定義（キャンバス 240x160 基準）

| ゾーン | X | Y | 幅 | 高さ | 社員の向き |
|--------|---|----|----|------|-----------|
| `entrance` | 0 | 60 | 30 | 64 | ➡（右向き） |
| `desk` | 80 | 50 | 80 | 70 | ➡（右向き） |
| `break_area` | 170 | 60 | 60 | 60 | ⬅（左向き） |
| `exit` | 210 | 60 | 30 | 64 | ➡（右向き） |

※ `PanelSize` が `medium` / `large` の場合は座標を比例拡大する。

### ゾーン間移動パス

```
entrance → desk:   左端からデスクまで水平移動 (約 80px / 1.5s → 53px/s)
desk → break_area: デスクから給湯室まで (約 90px / 1.0s)
break_area → desk: 給湯室からデスクに戻る (約 90px / 1.0s)
desk → exit:       デスクから右端まで (約 130px / 1.5s)
```

※ 移動中は `commuting_in` または `commuting_out` の歩行モーションを再生。

---

## Topic 6: パフォーマンス概算

| 指標 | Phase 1 実績 | Phase 2 目標 | Phase 2 見込み | 対策 |
|------|-------------|-------------|---------------|------|
| WebView メモリ | ~15MB | 30MB 以下 | ~20MB（背景PNG + 2層Canvas） | 背景画像は Indexed Color PNG で最小化 |
| アイドル時 CPU | ~0.1% | ほぼ 0% | ~0.3%（背景 rAF 継続分） | アイドル時は背景レイヤーのみ 15fps に低下 |
| アニメーション時 CPU | ~1.5% | 3% 以下（背景追加分 +2%以内） | ~2.5% | ダーティフラグ管理で不要再描画を抑制 |
| インストールサイズ | 408KB | 3MB 以下 | ~500KB（背景PNG +50KB） | 問題なし |
| フレームレート | 60fps | 60fps | 60fps（背景 + キャラクター別レイヤー） | 背景は変更時のみ再描画 |

---

## Topic 7: T027 ChatParticipant Track 2 — 非公開 API 調査

### 調査目的
FR-701 の完全達成（@mention 不要の自動傍受）を可能にする非公開 API の有無確認。

### 調査方法

| 方法 | 結果 |
|------|------|
| `@types/vscode` 1.125.0 API サーフェス確認 | `createChatParticipant` は @mention 必須。自動アタッチ / 全リクエスト傍受 API は存在しない |
| VS Code 1.127.0 安定版 API ドキュメント確認 | Chat 参加に関する新規 API の追加は確認できず |
| `github.copilot` 拡張が公開する API 調査 | Copilot 拡張は public API を公開していない |
| `vscode.commands.executeCommand` 経由の非公開コマンド調査 | 非公開コマンドに依存することは Constitution II 違反となるため非実施 |

### 調査結果

| アプローチ | 実現可能性 | Constitution 適合 | リスク |
|-----------|-----------|------------------|--------|
| @mention 必須（現状維持） | ✅ 確実 | ✅ 適合 | ユーザーが明示的に @mention する必要あり |
| `executeCommand` で Copilot 内部コマンド実行 | ⚠️ 可能性あり | ❌ 非公開 API | 将来の VS Code 更新で動作停止のリスク |
| Copilot 拡張の exports に依存 | ⚠️ 可能性あり | ❌ 非公開 API | 同上 |
| `onDidChangeChatModels` でモデル変動監視 | ✅ 確実 | ✅ 公開 API | モデル可用性は検知できるが、リクエスト内容は取得不可 |

### 結論

**Track 2 は Phase 2 では採用しない。**

理由:
1. 自動傍受を実現する公開 API は VS Code 1.127.0 時点で存在しない
2. 非公開 API への依存は Constitution II に違反する
3. Track 1（@mention + UX 強化）で十分な実用性を確保できる

### Note: onDidChangeChatModels の活用

`onDidChangeChatModels` は公開 API であり、モデル可用性の変動検知に利用可能。
StatusBarMonitor（T025）でこれを活用し、Copilot モデルの利用可否を監視する。
ただし、これは「リクエスト内容の取得」ではなく「モデル可用性の検知」に留まる。
