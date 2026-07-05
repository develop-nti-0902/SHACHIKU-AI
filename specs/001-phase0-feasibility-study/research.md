# Phase 0 Research — 技術フィージビリティ調査

**Created**: 2026-07-05 | **Spec**: [spec.md](./spec.md) | **Tech Spec**: [docs/TECHNICAL_SPEC.md](../../docs/TECHNICAL_SPEC.md)

## Topic 1: Copilot 状態検知 — VS Code 公開 API 調査

### 前提
TECHNICAL_SPEC.md では「Copilot Extension API (`chatSession` イベント購読)」を 1st 優先としていた。
VS Code 1.127.0 時点で `chatSession` は**公開 Extension API として存在しない**。
以下、代替アプローチを含めた全調査結果。

### Approach 1: 公開 API イベントの直接監視
- **Feasibility**: not-feasible
- **詳細**: VS Code 1.127.0 の公開 Extension API に、Copilot の内部状態（生成開始、応答完了、エラー等）を直接通知するイベントやコールバックは存在しない。Copilot 拡張機能自身が内部状態を管理しており、他拡張機能からの直接監視は設計上不可能。
- **TECHNICAL_SPEC との差異**: `chatSession` イベントは Copilot 拡張の内部実装に閉じており、公開 API としては利用不可。
- **決定**: 非採用。

### Approach 2: `vscode.lm.selectChatModels` + `LanguageModelChat.sendRequest`
- **Feasibility**: partial
- **詳細**: `vscode.lm.selectChatModels({ vendor: 'copilot' })` で Copilot モデル利用可否を確認できる。`sendRequest()` で自前リクエストのライフサイクル（生成開始〜完了）を検知可能。ただしこれは**自身が送信したリクエスト**に対する状態であり、ユーザーの Copilot Chat 操作を検知するものではない。ユーザー同意（初回ダイアログ）が必要。
- **決定**: 限定的採用。Copilot 利用可能性確認および自前 ChatParticipant の状態検知に有用。

### Approach 3: ChatParticipant / InlineCompletionItemProvider からの推論
- **Feasibility**: partial
- **詳細**:
  - `vscode.chat.createChatParticipant()` → 自身の参加者のリクエストライフサイクルは正確に検知可能。Copilot 参加者 (`github.copilot`) の状態は検知不可。
  - `InlineCompletionItemProvider` → 補完トリガーの検知は可能。Copilot 生成とは独立動作のため参考指標。
- **決定**: 補助的に利用。単独での状態確定的検知は不可。

### Approach 4: エディタ変更イベントからの推論
- **Feasibility**: partial
- **詳細**: `workspace.onDidChangeTextDocument` でドキュメント変更パターン（変更量、頻度、間隔）を監視し、Copilot アクティビティを統計的に推論する。Copilot による変更とユーザー入力を確定的に区別できない。
- **決定**: 補助的に利用。単独での確定的検知は不可。

### Approach 5: VS Code Task API / Terminal API (TECHNICAL_SPEC 2nd/3rd)
- **Feasibility**: feasible（独立検知）
- **詳細**:
  - `vscode.tasks.onDidStartTask` / `onDidEndTask` → タスクの開始・終了を確定的に検知可能
  - `vscode.window.onDidOpenTerminal` / `onDidCloseTerminal` → ターミナルの開閉を検知可能
- **制約**: これらは「ユーザーの VS Code 操作」を検知するものであり、Copilot 状態ではない。TECHNICAL_SPEC の「2nd/3rd 優先度」通り、Copilot 状態検知が不可能な場合の補完位置づけ。
- **決定**: Phase 1 以降で実装検討。

### Approach 6: Proposed API (`languageModelProxy`)
- **Feasibility**: partial（proposed）
- **詳細**: `isModelProxyAvailable` と `onDidChangeModelProxyAvailability` で Copilot の利用可能性を検知可能。ただし proposed API であり安定版ではない。
- **決定**: 将来の選択肢として記録。Phase 0 では不使用。Phase 1 で再評価。

### Conclusion (Copilot State Detection)

| 決定 | 内容 |
|------|------|
| **推奨アプローチ** | ハイブリッド戦略: (A) `lm.selectChatModels` で利用可能性確認, (B) エディタイベントのバッファリング分析によるヒューリスティック推論, (C) 自前 ChatParticipant を持たせる場合のみライフサイクル検知 |
| **TECHNICAL_SPEC への影響** | `chatSession` 購読は不可能。代わりにハイブリッド戦略を採用。TR-01 の対策案と Section 5 を更新する必要あり |
| **Phase 1 への制約** | 社畜AI のコアコンセプト「AI状態連動」は Copilot 状態「推定・推論」に基づくことを前提とする |

---

## Topic 2: アニメーション実装方式

### TECHNICAL_SPEC の設計

TECHNICAL_SPEC.md のアニメーション方針:
- **Animation**: CSS Spritesheet + `requestAnimationFrame`
- **描画**: Canvas 上に Spritesheet を描画、フレーム制御は requestAnimationFrame
- **アセット**: Pixel Art PNG Spritesheet（1枚の画像に全フレーム）
- **ツール**: Aseprite 推奨

### 技術評価

| 観点 | 評価 |
|------|------|
| **フレーム制御** | ✅ Spritesheet + rAF でフレーム単位の完全制御。vscode-pets の GIF 方式より優れる |
| **60fps** | ✅ requestAnimationFrame 同期で達成可能 |
| **ファイルサイズ** | ✅ 1枚の PNG で 3MB 以下に収まる |
| **メモリ使用量** | ✅ Canvas 描画により 30MB 以下達成可能 |
| **アイドル時 CPU** | ✅ rAF 停止でほぼ 0% に抑制可能 |
| **拡張性** | ✅ フレーム追加は Spritesheet 更新のみ。コミュニティコントリビューション容易 |

### 代替方式との比較

| 方式 | メリット | デメリット |
|------|---------|-----------|
| **CSS Spritesheet + rAF（採用）** | ファイルサイズ最小、制御性高い、コミュニティ拡張容易 | アセット作成に専用ツール（Aseprite）が必要 |
| Canvas 2D プログラム描画 | アセット不要、プログラムで自由描画 | 表現の質に限界、管理が複雑 |
| CSS Animation (DOM) | 実装が簡単 | 複雑アニメーション不向き、メモリ使用量大 |

### 決定
**TECHNICAL_SPEC の設計を正式採用。** CSS Spritesheet + requestAnimationFrame 方式で Phase 1 以降を進める。

### Phase 0 プロトタイプでの対応
Spritesheet 作成コストを抑えるため、Phase 0 では Canvas 2D のプログラム描画（ドット絵パターンを数値配列で保持）で代用する。Phase 1 移行時に Aseprite で正式な Spritesheet を作成し差し替える。

#### Phase 0 プロトタイプのアニメーション一覧

| 状態 | TECHNICAL_SPEC 名称 | プロトタイプ実装 |
|------|---------------------|----------------|
| 出勤 | 歩いて席へ | Canvas プログラム描画 + 移動 |
| コード生成中 | タイピングモーション | Canvas プログラム描画 + キー打刻 |
| エラー | 机に突っ伏す | Canvas プログラム描画 + うつむき |
| テスト成功 | ガッツポーズ | Canvas プログラム描画 + 腕上げ |
| 長い処理中 | コーヒーを飲む | Canvas プログラム描画 + カップ動作 |
| 残業 | 疲れた表情＋ため息 | Canvas プログラム描画 + ため息 |
| 完了・退勤 | 荷物をまとめて去る | Canvas プログラム描画 + 移動 |
| クリック反応 | 顔を上げる | Canvas プログラム描画 + 振り返り |

---

## Topic 3: パフォーマンス目標の評価

TECHNICAL_SPEC.md のパフォーマンス目標を Phase 0 知見で評価。

| 指標 | 目標値 | Phase 0 評価 | 判定 |
|------|--------|-------------|------|
| Webview メモリ | 30MB 以下 | Canvas + Spritesheet で達成可能 | ✅ 維持 |
| アイドル時 CPU | ほぼ 0% | rAF 停止で実現可能 | ✅ 維持 |
| アニメーション時 CPU | 3% 以下 | 達成可能だが Phase 0 では未計測 | ⚠️ Phase 1 で検証 |
| インストールサイズ | 3MB 以下 | Spritesheet で達成可能 | ✅ 維持 |
| フレームレート | 60fps | rAF 同期で達成可能 | ✅ 維持 |

---

## 総合評価

### Phase 1 移行判断

| 判断項目 | 評価 | 根拠 |
|---------|------|------|
| Copilot 状態検知 | ⚠️ Partial | 確定的検知は不可。推論エンジンでの代替が必要 |
| WebView 表示 | ✅ Feasible | 標準 Extension API で実装可能 |
| CSS Spritesheet / Canvas | ✅ Feasible | rAF + Canvas で 60fps 達成可能 |
| パフォーマンス目標 | ✅ Feasible | 目標達成可能（一部 Phase 1 で検証） |
| マウスインタラクション | ✅ Feasible | メッセージパッシングで実装可能 |
| 表示/非表示トグル | ✅ Feasible | コマンド登録で実装可能 |
| Name Generator | ✅ Feasible | 実装容易 |

### 推奨

**Go with limitations** → Phase 1 へ移行。以下の制約を前提:
1. Copilot 状態は「推論エンジン」ベース（`chatSession` 購読は不可能）
2. TECHNICAL_SPEC.md を更新: TR-01 対策案、Section 5 の状態検知方式を訂正
3. SPECIFICATION.md のリスク R-01 と開発ロードマップを更新
