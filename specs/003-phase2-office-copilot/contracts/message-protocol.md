# Contracts — Phase 2: オフィス再現 & Copilot 統合改善

**Created**: 2026-07-06 | **Spec**: [spec.md](../spec.md) | **Data Model**: [data-model.md](../data-model.md) | **Phase 1 Contracts**: [message-protocol.md](../../002-phase1-mvp/contracts/message-protocol.md)

> **Change from Phase 1**: オフィス背景制御メッセージ追加。Phase 1 の全メッセージは後方互換を維持。

## 1. Extension ↔ WebView Message Protocol

全メッセージは `MessageEnvelope` (`command` + `data` + `error`) 形式に従う（Phase 1 から継承、変更なし）。

---

### Extension → WebView Messages (Phase 1 から継続)

Phase 1 の全メッセージ（`setAnimationState`, `setCharacterName`, `setStateText`, `setVisibility`, `setAnimationSpeed`, `setPanelSize`, `setDebugLogging`, `setReducedMotion`）を継続。

---

### Extension → WebView Messages [Phase 2 追加]

#### `setTimeOfDay` [NEW]

時間帯演出の色調フィルターを設定する。

```typescript
interface SetTimeOfDayPayload {
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
}
```

**色調フィルター対応表**:

| timeOfDay | フィルター色 | 不透明度 | 説明 |
|-----------|-------------|---------|------|
| `morning` | #FFF5E6 | 20% | 暖かな朝日 |
| `afternoon` | #FFFFFF | 0% | フィルターなし（基準） |
| `evening` | #FFE0B2 | 30% | 夕日の橙色 |
| `night` | #1A237E | 40% | 夜の暗色（デスクライトのみ明るい） |

**送信タイミング**: 拡張機能起動時（現在時刻を判定）、または VS Code 設定 `shachiku-ai.timeBasedLighting` 変更時。

#### `setOfficeTheme` [NEW]

オフィス背景テーマを変更する。

```typescript
interface SetOfficeThemePayload {
  theme: 'default' | 'night' | 'retro';  // Phase 2 では 'default' のみ
}
```

**送信タイミング**: VS Code 設定 `shachiku-ai.officeTheme` 変更時。

#### `setZoneState` [NEW]

社員の現在ゾーンとゾーン内の状態を通知する。

```typescript
interface SetZoneStatePayload {
  zone: 'desk' | 'break_area' | 'entrance' | 'exit';
  moving: boolean;           // ゾーン間移動中か
  targetZone?: string;       // 移動先ゾーン（moving=true 時のみ）
  progress?: number;         // 移動進行度 0.0〜1.0（moving=true 時のみ）
}
```

**送信タイミング**: アニメーション状態変化時、ゾーン間移動開始時、移動完了時。

---

### WebView → Extension Messages (Phase 1 から継続)

Phase 1 の全メッセージ（`ready`, `characterClicked`）を継続。

---

### WebView → Extension Messages [Phase 2 追加]

#### `backgroundRendered` [NEW]

WebView 側で背景レイヤーの初回描画が完了したことを通知する。

```typescript
interface BackgroundRenderedPayload {
  // ペイロードなし
}
```

**送信タイミング**: 背景レイヤーの初回描画完了時（`canvas.js` の背景初期化後）。

---

## 2. VS Code Contribution Points (Phase 2 更新)

### Commands (Phase 1 から継承、変更なし)

| コマンド ID | タイトル | 説明 |
|------------|---------|------|
| `shachiku-ai.showPanel` | 社畜AI: オフィスを表示 | オフィスパネルを表示する |
| `shachiku-ai.hidePanel` | 社畜AI: オフィスを非表示 | オフィスパネルを非表示にする |
| `shachiku-ai.togglePanel` | 社畜AI: 表示/非表示切替 | オフィスパネルの表示/非表示をトグルする |

### Configuration (Phase 2 拡張)

Phase 1 の 5 項目を継承し、以下を追加。

| 設定キー | 型 | デフォルト | 説明 | Phase |
|---------|-----|-----------|------|-------|
| `shachiku-ai.panelVisible` | `boolean` | `true` | 起動時のパネル表示状態 | 1 |
| `shachiku-ai.characterName` | `string` | `"社員"` | キャラクター名 | 1 |
| `shachiku-ai.animationSpeed` | `number` | `1.0` | アニメーション速度倍率 (0.5〜2.0) | 1 |
| `shachiku-ai.panelSize` | `enum` | `"small"` | パネルサイズ: `"small"` / `"medium"` / `"large"` | 1 |
| `shachiku-ai.debugLogging` | `boolean` | `false` | 推論エンジンのデバッグログ出力 | 1 |
| `shachiku-ai.timeBasedLighting` | `boolean` | `true` | 時間帯による背景色調変化の有効/無効 [NEW] | **2** |
| `shachiku-ai.officeTheme` | `enum` | `"default"` | オフィス背景テーマ: `"default"` / `"night"` / `"retro"`（Phase 2 は "default" のみ実装）[NEW] | **2** |

## 3. StatusBarMonitor 設計ノート (調査用)

Phase 2 の StatusBarMonitor 実装において、以下の調査が必要。

### 調査項目

1. VS Code 1.127.0 の公開 API で、Copilot Status Bar アイコンの状態を読み取る方法は存在するか？
   - `vscode.window.createStatusBarItem` → 自前の Status Bar 項目作成は可能
   - 他拡張機能の Status Bar 項目の状態読取 → API として提供されていない可能性が高い
2. 代替手段（非公開 API に依存しない範囲）:
   - `vscode.extensions.getExtension('github.copilot')` で拡張機能の有効/無効状態を取得
   - Status Bar への自常駐アイコン追加 → ユーザーに `@shachiku-ai.monitor` の利用を促す導線を提供

### Phase 2 での決定 (2026-07-07)

**Status Bar 監視公開 API が存在する場合**:
- 最優先モニター（信頼度 0.9）として実装
- Copilot の生成中状態をリアルタイム検知

**Status Bar 監視公開 API が存在しない場合（フォールバック）**:
- StatusBarMonitor は実装しない
- 代わりに **ChatParticipant 転送シグナル強化** を実施:
  - 社畜AI の常駐ステータスバーアイコンを追加（クリックで `@shachiku-ai.monitor` の使い方を表示）
  - ChatParticipant のリクエスト転送成功率を測定するメトリクス実装
  - タスクバーアイコンのツールチップに「@shachiku-ai.monitor で状態連動！」と表示
- 加えて Task API 本格活用（信頼度 0.85）と編集バッファ推論チューニングで補完

→ これにより、Status Bar 監視なしでも Phase 1 比で推論精度は向上する。

---

## 4. ChatParticipant 自動アタッチ 設計ノート (調査用)

### 課題

標準の `vscode.chat.createChatParticipant` では `@mention` が必須。
ユーザーが `@shachiku-ai.monitor` を毎回指定することは現実的でない。

### Phase 2 での決定 (2026-07-07): 2 トラック方式

**Track 1 — Phase 2 本実装（@mention + UX 強化）**:
- `@shachiku-ai.monitor` 方式を前提とし、ユーザーが簡単に呼び出せる UX を実装する
- 具体的な UX 強化策:
  - 社畜AI の常駐ステータスバーアイコンを追加（クリックで Copilot Chat を開き、自動的に `@shachiku-ai.monitor` を挿入）
  - コマンドパレットから「社畜AI: Copilot に監視付きで質問」コマンドを追加
  - ツールチップに「@shachiku-ai.monitor で状態連動！」と表示

**Track 2 — 調査（Phase 3 以降で再評価）**:
- @mention 不要でリクエストを傍受できる非公開 API の有無を調査する
- 存在が確認できた場合のみ Phase 3 以降での導入を検討する
- Constitution II に基づき、非公開 API が存在しても Phase 2 では使用しない
- Track 2 の調査結果に関わらず Phase 2 の出荷を遅延させない
