# Quickstart — Phase 2: オフィス再現 & Copilot 統合改善 検証ガイド

**Created**: 2026-07-07 | **Spec**: [spec.md](./spec.md) | **Contracts**: [contracts/message-protocol.md](./contracts/message-protocol.md) | **Data Model**: [data-model.md](./data-model.md)

## 前提条件

- VS Code 1.127.0+
- Node.js 20+
- GitHub Copilot 有効なアカウント（なくても基本動作は可能）
- Phase 1 が正常動作している環境

## セットアップ

```bash
# 依存関係のインストール
cd extensions/shachiku-ai
npm install

# コンパイル
npm run compile

# 全テスト実行（単体 + 統合）
npm test

# カバレッジ確認
npm run test:coverage

# 拡張機能の起動 (F5 → Extension Development Host)
# VS Code で当該フォルダを開き、F5 を押下
```

---

## 検証シナリオ

### Scenario 1: オフィス背景表示 (US1-AS1〜AS2)

**目的**: 統合 Canvas によるオフィス背景が正しく描画されることを確認する。

**手順**:
1. VS Code を起動し、社畜AI パネルが表示されることを確認する
2. 以下の背景要素が描画されていることを目視確認する:
   - 窓（外の景色が見える）
   - デスクと PC（デフォルト位置）
   - 書類・コーヒーカップ（デスク上）
   - 給湯室ゾーン（コーヒーカップとカウンター）
   - 入口ゾーン（画面左）
   - 出口ゾーン（画面右）
   - 観葉植物（装飾）
3. 社員がデスクの前に配置されていることを確認する
4. パネル下部の状態テキストが「待機中」または「出勤しました」になっていることを確認する

**期待結果**: ✅ オフィス背景が正しく描画され、社員がデスクゾーンに配置されている

**関連要件**: FR-601, FR-602, FR-603, SC-601

---

### Scenario 2: ゾーン連動アニメーション (US1-AS3〜AS9)

**目的**: 社員の状態に応じてオフィス内の適切なゾーンに移動し、対応するアニメーションを再生することを確認する。

**手順（手動テスト用）**:
1. Scenario 1 でパネルが表示された状態にする
2. 開発者コンソールを開く（コマンドパレット → 「開発者: コンソールの切り替え」）
3. Extension Host コンソールから `panelManager.postMessage()` を呼び出し、各状態をテスト:

```javascript
// 各状態を順にテスト（Extension Host のデバッグコンソールで実行）

// working: 社員がデスクでタイピング、PC画面にエディタ光が点滅
panelManager.postMessage('setAnimationState', { state: 'working' });
// → 社員がデスク位置を維持、タイピングモーション + PC画面点滅

// coffee_break: 社員が給湯室に移動
panelManager.postMessage('setAnimationState', { state: 'coffee_break' });
// → 社員が給湯室ゾーンに移動、コーヒーカップアニメーション

// commuting_in: 入口からデスクに移動
panelManager.postMessage('setAnimationState', { state: 'commuting_in' });
// → 社員が画面左端から登場、デスクまで歩行移動

// commuting_out: デスクから出口に移動
panelManager.postMessage('setAnimationState', { state: 'commuting_out' });
// → 社員がデスクから立ち上がり、右端へ歩いて退場

// error: デスクでエラー
panelManager.postMessage('setAnimationState', { state: 'error' });
// → 社員がデスクで机に突っ伏す、PC画面が赤点滅

// celebrating: デスクでガッツポーズ
panelManager.postMessage('setAnimationState', { state: 'celebrating' });
// → 社員がデスクでガッツポーズ、星エフェクト表示

// overtime: デスクで残業
panelManager.postMessage('setAnimationState', { state: 'overtime' });
// → 社員がデスクで疲れため息、窓の外が暗くなる
```

**期待結果**: ✅ 各状態で社員が適切なゾーンに移動し、対応するアニメーションと背景連動エフェクトが再生される

**関連要件**: FR-603, FR-608, SC-601, SC-611

---

### Scenario 3: 時間帯演出 (US1 — 時間帯関連)

**目的**: 時間帯に応じて背景の色調が変化することを確認する。

**手順**:
1. 拡張機能を起動し、オフィスパネルを表示する
2. 設定で `shachiku-ai.timeBasedLighting` が `true` であることを確認する
3. 現在時刻に応じた色調が適用されていることを確認する:
   - 朝 (5:00-11:59): 暖色系（薄いオレンジがかった明るさ）
   - 昼 (12:00-16:59): 明るい白色光（基準）
   - 夕方 (17:00-18:59): 橙色のフィルター
   - 夜 (19:00-4:59): 暗色調、デスクライトのみ明るい
4. `timeBasedLighting` を `false` に変更し、常に昼の色調に戻ることを確認する

**期待結果**: ✅ 時間帯に応じた色調変化が適用され、設定で ON/OFF を制御できる

**関連要件**: FR-604, FR-605, FR-901, SC-602

---

### Scenario 4: Copilot 統合改善 — ChatParticipant + UX強化 (US2-AS1〜AS2)

**目的**: ChatParticipant の @mention + UX 強化により、リクエスト捕捉が改善されたことを確認する。

**手順（API 不在時のフォールバック動作を確認）**:
1. 拡張機能をアクティブにする
2. VS Code のステータスバーに社畜AI の常駐アイコンが表示されていることを確認する
3. アイコンをクリックし、Copilot Chat が開いて `@shachiku-ai.monitor` が自動挿入されることを確認する
4. メッセージを入力して送信し、リクエスト中は社員が working 状態（デスクでタイピング）に遷移することを確認する
5. 応答完了後、社員が celebrating 状態に遷移することを確認する

```javascript
// デバッグ用: ChatParticipant がリクエストを捕捉したか確認
// Extension Host コンソールで:
console.log(inferenceEngine.getState());
// → activeMonitors に 'chat_participant' が含まれている
// → リクエスト捕捉時のログが出力されている
```

**期待結果**: ✅ ステータスバーアイコンからの導線で @mention 入力の手間が軽減され、リクエスト捕捉がスムーズに行える

**関連要件**: FR-701, FR-708, SC-603

---

### Scenario 5: Task API 連動 (US2-AS5〜AS7)

**目的**: VS Code タスク（ビルド/テスト）の開始・成功・失敗が社員アニメーションに反映されることを確認する。

**手順**:
1. 適当なプロジェクトフォルダを VS Code で開く
2. タスクを実行する（例: `Ctrl+Shift+B` でビルド）
3. タスク開始と同時に社員が working 状態に遷移し、状態テキストが「ビルド中…」または「テスト実行中…」になることを確認する
4. タスク成功時: 社員が celebrating に遷移し、状態テキストが「ビルド成功！」または「テスト通過！」になることを確認する
5. タスク失敗時: 社員が error に遷移し、状態テキストが「ビルド失敗…」または「テスト失敗…」になることを確認する

```javascript
// デバッグ用: Task API の検証
// Extension Host コンソールで:
// → タスク開始時のログ: [InferenceEngine] Task started: <taskName>
// → タスク終了時のログ: [InferenceEngine] Task completed: <taskName> (exit code: 0/1)
```

**期待結果**: ✅ タスクの開始・成功・失敗が 1 秒以内にアニメーションに反映される

**関連要件**: FR-704, FR-705, SC-605

---

### Scenario 6: テスト基盤改善 (US3-AS1〜AS4)

**目的**: Phase 1 Lessons Learned の全必須措置が実装され、テスト品質が向上したことを確認する。

**手順**:
```bash
# 1. 全テスト実行
cd extensions/shachiku-ai
npx vitest run --coverage

# 2. カバレッジ 80% 以上を確認
# 3. 統合テストが含まれていることを確認
# 4. tsc --noEmit で 0 エラーを確認
npx tsc --noEmit
```

**期待結果**:
- ✅ `npm test` が全 PASS（単体 + 統合）
- ✅ ラインカバレッジ 80% 以上
- ✅ `tsc --noEmit` 0 エラー
- ✅ `tests/integration/` に以下が含まれている:
  - WebView レンダリングテスト
  - ready → syncAllSettings テスト
  - パネル hide → show ライフサイクルテスト
  - メッセージパッシング送受信テスト
- ✅ 定期処理の開始・解放テスト、初期状態通知テスト、二重 dispose テスト

**関連要件**: FR-801, FR-802, FR-803, SC-606, SC-607

---

### Scenario 7: マルチシグナル統合 (US2-AS8)

**目的**: 複数モニターのシグナルが信頼度加重平均で正しく統合されることを確認する。

**手順（単体テストで自動検証）**:
```bash
npx vitest run -- --testNamePattern="multisignal"
```

**手動検証（デバッグ用）**:
```javascript
// Extension Host コンソールで現在のシグナル状態を確認
console.log(inferenceEngine.getState());
// → signals: 現在アクティブな全モニターの MonitorSignal 一覧
// → estimatedStatus: 加重平均後の最終推定状態
// → confidence: 最終信頼度
```

**期待結果**: ✅ ユニットテストで全パターンの加重平均計算が正しいことを確認できる

**関連要件**: FR-706, FR-707, SC-610

---

## 総合検証マトリクス

| # | シナリオ | DoD 対応 | 手動/自動 | 関連 US |
|---|---------|---------|----------|---------|
| 1 | オフィス背景表示 | DoD-001 AS1-2 | 手動 | US1 |
| 2 | ゾーン連動アニメーション | DoD-001 AS3-9 | 手動 | US1 |
| 3 | 時間帯演出 | DoD-001 | 手動 | US1 |
| 4 | ChatParticipant + UX | DoD-002 AS1-2 | 手動 | US2 |
| 5 | Task API 連動 | DoD-002 AS5-7 | 手動+自動 | US2 |
| 6 | テスト基盤改善 | DoD-003, DoD-007, DoD-008 | 自動 | US3 |
| 7 | マルチシグナル統合 | DoD-002 AS8 | 自動 | US2 |

## テスト実行コマンド一覧

```bash
# 全テスト（単体 + 統合）
npm test

# カバレッジ付き
npm run test:coverage

# 特定のテストファイルのみ
npx vitest run tests/unit/officeBackground.test.ts

# マルチシグナル統合テストのみ
npx vitest run -- --testNamePattern="multisignal"

# TypeScript 型チェック
npx tsc --noEmit

# 統合テストのみ（Extension Host が必要）
npx vitest run tests/integration/
```
