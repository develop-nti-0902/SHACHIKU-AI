# Contracts — Phase 0: プロトタイプ拡張

**Created**: 2026-07-05 | **Spec**: [spec.md](../spec.md) | **Data Model**: [data-model.md](../data-model.md)

> Phase 0 のプロトタイプでは、VS Code Extension (TypeScript) と WebView (HTML/JavaScript) 間のメッセージパッシングインターフェースを定義する。

## 1. Extension ↔ WebView Message Protocol

WebView と Extension 間の双方向通信は `postMessage` / `onDidReceiveMessage` で行う。
全メッセージは `MessageEnvelope` の形式に従う。

### MessageEnvelope

```typescript
interface MessageEnvelope {
  /** メッセージ種別を識別するコマンド名 */
  command: string;
  /** コマンドに対応するペイロード */
  data?: unknown;
  /** エラー情報（エラーレスポンス時） */
  error?: { code: string; message: string };
}
```

---

### Extension → WebView Messages

#### `setAnimationState`

社員キャラクターのアニメーション状態を変更する。

```typescript
interface SetAnimationStatePayload {
  state: 'idle' | 'commuting_in' | 'working' | 'coffee_break'
       | 'error' | 'celebrating' | 'overtime' | 'commuting_out' | 'react_click';
  immediate?: boolean;  // 即時反映（デフォルト true）
}
```

**送信タイミング**: Copilot 状態変化の検知（推論）時、または拡張機能のライフサイクルイベント時。

**状態遷移: TECHNICAL_SPEC.md の 7 状態＋マウスインタラクションに準拠**:

| 状態値 | TECHNICAL_SPEC 名称 | 動作 |
|--------|---------------------|------|
| `idle` | — | 待機（微動） |
| `commuting_in` | 出勤 | 歩いて席へ |
| `working` | コード生成中 | タイピングモーション |
| `error` | エラー | 机に突っ伏す |
| `celebrating` | テスト成功 | ガッツポーズ |
| `coffee_break` | 長い処理中 | コーヒーを飲む |
| `overtime` | 残業 | 疲れた表情＋ため息 |
| `commuting_out` | 完了・退勤 | 荷物をまとめて去る |
| `react_click` | — | 振り返りリアクション |

#### `setCharacterName`

社員名を設定する。

```typescript
interface SetCharacterNamePayload {
  name: string;
}
```

#### `setStateText`

状態説明テキスト（UI下部に表示）を更新する。

```typescript
interface SetStateTextPayload {
  text: string;
  emoji?: string;  // 状態アイコン
}
```

#### `setVisibility`

WebView 内のキャラクター表示/非表示を制御する。

```typescript
interface SetVisibilityPayload {
  visible: boolean;
}
```

---

### WebView → Extension Messages

#### `ready`

WebView の初期化完了を通知する。拡張機能側はこのメッセージを受信してから
データ送信を開始する。

```typescript
interface ReadyPayload {
  // ペイロードなし
}
```

**送信タイミング**: WebView の `DOMContentLoaded` または `onload` 直後。

#### `characterClicked`

ユーザーがキャラクターをクリックしたことを通知する。

```typescript
interface CharacterClickedPayload {
  button: 'left' | 'right';
  position: { x: number; y: number };
}
```

**送信タイミング**: キャラクター領域がクリックされた時。

---

## 2. VS Code Contribution Points

拡張機能が VS Code に登録するコマンドと設定。

### Commands

| コマンド ID | タイトル | 説明 |
|------------|---------|------|
| `shachiku-ai.showPanel` | 社畜AI: オフィスを表示 | オフィスパネルを表示する |
| `shachiku-ai.hidePanel` | 社畜AI: オフィスを非表示 | オフィスパネルを非表示にする |
| `shachiku-ai.togglePanel` | 社畜AI: 表示/非表示切替 | オフィスパネルの表示/非表示をトグルする |

### Configuration

| 設定キー | 型 | デフォルト | 説明 |
|---------|-----|-----------|------|
| `shachiku-ai.panelVisible` | `boolean` | `true` | 起動時のパネル表示状態 |
| `shachiku-ai.characterName` | `string` | `"社員"` | キャラクター名 |

### Views

| ビュー ID | 表示位置 | 説明 |
|----------|---------|------|
| `shachiku-ai.officeView` | アクティビティバー横（右下） | オフィス表示用 WebView パネル |

---

## 3. State Mapping （検知イベント → アニメーション状態）

TECHNICAL_SPEC.md Section 5.2 のマッピングに準拠。

| 検知イベント | TECHNICAL_SPEC 状態 | アニメーション状態 | 状態テキスト |
|-------------|---------------------|-------------------|-------------|
| 拡張機能起動 | 出勤 | `commuting_in` | 出勤しました |
| Copilot リクエスト検知 | コード生成中 | `working` | コーディング中… |
| Copilot 応答生成中（継続） | コード生成中 | `working` | コーディング中… |
| Copilot 応答完了検知 | テスト成功 | `celebrating` | タスク完了！ |
| Copilot エラー検知 | エラー | `error` | エラー対応中… |
| 処理が長引いている（推定） | 長い処理中 | `coffee_break` | ひと休み… |
| 長時間タスク継続（推定） | 残業 | `overtime` | 残業中… |
| 全タスク完了 / 長時間 idle | 完了・退勤 | `commuting_out` | お疲れ様でした |
| — (デフォルト) | — | `idle` | 待機中 |

---

## 4. Proposed API Usage (research.md 参照)

Phase 1 以降で以下の Proposed API の利用を検討する。Phase 0 プロトタイプでは使用しない。

| API | 目的 | リスク |
|-----|------|--------|
| `languageModelProxy.isModelProxyAvailable` | Copilot 利用可能性の検知 | Proposed API。安定化未定 |
| `onDidChangeModelProxyAvailability` | Copilot 利用可能性変化の検知 | Proposed API。安定化未定 |
