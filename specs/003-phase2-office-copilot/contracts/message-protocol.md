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

## 3. StatusBarMonitor (Phase 2 実装)

**決定 (2026-07-07): `vscode.lm.selectChatModels` 経由で Copilot モデル可用性を監視**

VS Code の Copilot Status Bar 表示状態を直接読み取る public API は存在しない。
代替として `vscode.lm.selectChatModels({ vendor: 'copilot' })` + `onDidChangeChatModels` イベントで
Copilot Chat モデルの利用可否を監視する。

| 項目 | 値 |
|------|-----|
| 監視対象 | Copilot Chat モデルの可用性 |
| API | `vscode.lm.selectChatModels()` + `vscode.lm.onDidChangeChatModels` |
| 信頼度 | 0.9（モデル利用可→`working`, 利用不可→`idle`） |
| フォールバック | モデル変更イベントの購読に失敗した場合、初期結果のみで運用継続 |
| 制限 | 真の「編集中/応答生成中」状態は取得不可（モデル可用性のみ） |

### Messenger Protocol

```typescript
// Extension → WebView (setAnimationState 経由)
// StatusBarMonitor の検出結果は inferenceEngine.integrateSignals() で
// 全モニターの加重平均に統合され、最終的な状態として通知される。

// 追加のマルチシグナル設定メッセージ
interface SetOfficeBackgroundPayload {
  elements: OfficeElement[];
  colors: ColorPalette;
  pcScreenColors: PcScreenColors;
  timeOfDay: TimeOfDay;
  timeBasedLighting: boolean;
}

interface InferenceStatePayload {
  estimatedStatus: 'idle' | 'working' | 'complete' | 'error';
  confidence: number;
  activeMonitors: string[];  // ['status_bar', 'task_state', 'chat_participant', 'editor_activity']
}
```

## 4. ChatParticipant — Phase 2 実装

### Track 1（本実装）: @mention + UX 強化

- ステータスバー常駐アイコン (`person` アイコン) を追加
- クリックでパネルの表示/非表示をトグル
- ホバー時にツールチップを表示:
  ```
  **社畜AI** — オフィスで働くキャラクター
  チャットで `@shachiku-ai.monitor` と入力して呼び出せます。
  クリックでパネルを表示/非表示
  ```
- コマンド `shachiku-ai.insertMention` 追加（`@shachiku-ai.monitor` を挿入）
- 初回起動時に InformationMessage で @mention の使い方を案内

### Track 2（調査結果）: @mention 不要の自動傍受

**結論: Phase 2 では採用しない。**

理由:
1. `createChatParticipant` の API 仕様上、@mention は必須で自動アタッチ不可
2. `vscode.chat` 名前空間に全リクエスト傍受 API は存在しない
3. 非公開 API 依存は Constitution II に違反
4. Track 1 の UX 強化で十分な実用性を確保可能

詳細な調査結果は `specs/003-phase2-office-copilot/research.md` §Topic 7 を参照。
