# Quickstart — Phase 1: MVP 検証ガイド

**Created**: 2026-07-06 | **Spec**: [spec.md](./spec.md) | **Contracts**: [contracts/message-protocol.md](./contracts/message-protocol.md) | **Data Model**: [data-model.md](./data-model.md)

## 前提条件

- VS Code 1.127.0
- Node.js 20+
- npm
- GitHub Copilot 有効なアカウント (なくても動作は可能)

## セットアップ

```bash
# 1. 依存関係のインストール
cd extensions/shachiku-ai
npm install
npm install -D vitest @vscode/test-electron @vitest/coverage-v8

# 2. コンパイル
npm run compile

# 3. テスト実行
npx vitest run

# 4. 拡張機能の起動 (F5 → Extension Development Host)
#    VS Code で当該フォルダを開き、F5 を押下
```

## 検証シナリオ

### Scenario 1: WebView パネル表示 (DoD-001, US1-AS1)

**目的**: 拡張機能起動時にパネルが表示され、社員が出勤アニメーションを再生することを確認する。

**手順**:
1. VS Code を起動する
2. 右下に社畜AI のオフィスパネルが表示されることを確認する
3. パネルサイズが 240×160 (small) であることを確認する
4. 社員が出勤アニメーション (`commuting_in`) を再生することを確認する
5. 出勤後、社員が待機状態 (`idle`) になることを確認する
6. パネル下部に「起動中…」→「出勤しました」→「待機中」と表示が遷移することを確認する

**期待結果**: ✅ パネル表示、出勤アニメーション、状態テキスト遷移の全てが正常動作

**関連要件**: FR-201, FR-202, SC-101, SC-105

---

### Scenario 2: アニメーション全 9 状態の再生 (DoD-001, US1-AS2〜AS7)

**目的**: 9 種類のアニメーション状態全てが正しく再生されることを確認する。

**手順 (手動テスト用)**:
1. Scenario 1 でパネルが表示された状態にする
2. 開発者コンソールを開く (コマンドパレット → 「開発者: コンソールの切り替え」)
3. 以下のコマンドを Extension Host コンソールで実行し、各アニメーションを確認する:

```javascript
// 各状態を順にテスト (Extension Host の「デバッグコンソール」で実行)
// 注: 実際には InferenceEngine 経由で自動遷移するが、手動確認用に postMessage で直接テスト可能

// commuting_in → idle
// (拡張機能起動時に自動)

// working (タイピング)
// Copilot チャットでコード生成を依頼 → 自動遷移

// coffee_break
// 長時間処理をシミュレート

// error
// Copilot がエラーを返す状況を作る

// celebrating
// タスク完了時

// overtime
// 長時間タスク継続 (2 分以上)

// commuting_out
// 10 分以上操作なし

// react_click
// 社員をクリック
```

**期待結果**: ✅ 全 9 状態でスムーズなアニメーションが再生され、単発アニメーションは指定時間後に自動復帰する

**関連要件**: FR-204, FR-205, FR-206, FR-207, FR-208, FR-209

---

### Scenario 3: マウスインタラクション (DoD-001, US1-AS6)

**目的**: 社員クリック時のリアクション (`react_click`) が正しく動作することを確認する。

**手順**:
1. オフィスパネルを表示する
2. 社員キャラクターを左クリックする
3. 社員が振り返りリアクション (`react_click`) を再生することを確認する
4. リアクション終了後 (約 0.8 秒後)、元の状態（click 前のアニメーション状態）に戻ることを確認する
5. ループアニメーション中（例: `working`）にクリックしても、割り込み → 復帰することを確認する

**期待結果**: ✅ クリック ⇒ `react_click` ⇒ 元の状態に復帰

**関連要件**: FR-209, US1-AS6

---

### Scenario 4: 表示/非表示トグル (DoD-002, US2-AS1〜AS2)

**目的**: 表示/非表示トグルが正しく動作し、状態が維持されることを確認する。

**手順**:
1. コマンドパレットを開く (Ctrl+Shift+P)
2. 「社畜AI: 表示/非表示切替」を実行し、パネルが非表示になることを確認する
3. 再度「社畜AI: 表示/非表示切替」を実行し、パネルが再表示され、社員が以前の状態を維持していることを確認する
4. 「社畜AI: オフィスを非表示」「社畜AI: オフィスを表示」の個別コマンドも同様にテストする
5. 非表示→再表示を 10 回以上連続して繰り返し、エラーが発生しないことを確認する (レート制限の確認)

**期待結果**: ✅ トグル・個別コマンドが正常動作。再表示時に状態維持。連続トグルでエラーなし

**関連要件**: FR-301, FR-305

---

### Scenario 5: 設定変更の反映 (DoD-002, US2-AS3〜AS4)

**目的**: 5 つの設定項目が正しくパネルに反映されることを確認する。

**手順**:
1. VS Code の設定を開く (Ctrl+,)
2. 「shachiku-ai」で検索する
3. 以下の設定を順に変更し、反映を確認する:

| 設定 | 変更内容 | 期待される動作 |
|------|---------|---------------|
| `shachiku-ai.characterName` | `"佐藤太郎"` | パネルの社員名が「佐藤太郎」に変わる |
| `shachiku-ai.panelSize` | `"medium"` | パネルサイズが 320×213 に変わる |
| `shachiku-ai.panelSize` | `"large"` | パネルサイズが 480×320 に変わる |
| `shachiku-ai.panelSize` | `"small"` | パネルサイズが 240×160 に戻る |
| `shachiku-ai.animationSpeed` | `2.0` | アニメーションが 2 倍速で再生される |
| `shachiku-ai.animationSpeed` | `0.5` | アニメーションが 0.5 倍速で再生される |
| `shachiku-ai.animationSpeed` | `1.0` | アニメーション速度がデフォルトに戻る |
| `shachiku-ai.debugLogging` | `true` | 開発者コンソールに推論エンジンのログが出力される |
| `shachiku-ai.debugLogging` | `false` | ログ出力が停止する |
| `shachiku-ai.panelVisible` | `false` → VS Code 再起動 | パネルが非表示で起動する |
| `shachiku-ai.panelVisible` | `true` → VS Code 再起動 | パネルが表示状態で起動する |

**期待結果**: ✅ 全設定変更が即座にパネルに反映される。`panelVisible` の変更は次回起動時に反映

**関連要件**: FR-301, FR-302, FR-303

---

### Scenario 6: エッジケース対応 (DoD-003, US3-AS1〜AS5)

**目的**: エッジケースでも拡張機能がエラーなく動作することを確認する。

**手順**:

| # | エッジケース | テスト手順 | 期待結果 |
|---|-------------|-----------|---------|
| EC-01 | Copilot 未インストール | Copilot 拡張を無効にして VS Code 起動 | 拡張機能がエラーなく起動。社員は idle 状態を維持。コンソールにエラーログなし |
| EC-02 | Copilot Free プラン | Free プランのアカウントでテスト | `lm.selectChatModels` が空を返すが、拡張機能は正常動作。社員は idle |
| EC-04 | VS Code 起動直後 | VS Code をコールド起動し、パネル表示を確認 | 起動から 3 秒以内にパネルが表示される |
| EC-05 | パネル非表示/再表示 | パネル非表示 → 1 分待機 → 再表示 | アニメーションループが停止・再開する。メモリ使用量が増加していないこと |
| EC-07 | reduced motion | VS Code 設定 `workbench.reduceMotion` = `on` にして VS Code 起動 | 全アニメーションが無効化。静止状態の社員のみ表示 |

**期待結果**: ✅ 全エッジケースで拡張機能がエラーなく動作

**関連要件**: FR-304, FR-401, FR-402, FR-405, EC-01〜EC-07

---

### Scenario 7: 単体テスト・統合テスト (DoD-007)

**目的**: テストカバレッジ 70% 以上を達成していることを確認する。

**手順**:

```bash
# 単体テスト実行 + カバレッジ計測
cd extensions/shachiku-ai
npx vitest run --coverage

# 期待: 全テスト PASS + カバレッジ 70%+
```

**期待結果**: ✅ 全テスト PASS、カバレッジ 70% 以上

**関連要件**: DoD-007, SC-109

---

### Scenario 8: コンパイルエラーチェック (DoD-006)

**目的**: TypeScript コンパイルが 0 エラーであることを確認する。

**手順**:

```bash
cd extensions/shachiku-ai
npx tsc --noEmit
```

**期待結果**: ✅ `error TS...` が 0 件

**関連要件**: DoD-006, SC-108

---

## 検証結果記録

各シナリオの結果を以下のテンプレートで記録する:

```markdown
## Scenario N: [タイトル]

| 項目 | 結果 | 備考 |
|------|------|------|
| [手順 1] | ✅ PASS | [補足] |
| [手順 2] | ✅ PASS | [補足] |
| ... | ... | ... |

**総合結果**: ✅ PASS / ❌ FAIL
```

完了後、`docs/validation-log.md` に追記すること。

詳細なデータモデル・メッセージプロトコル・アニメーション状態遷移については、以下のドキュメントを参照:

- [Data Model](./data-model.md) — 全エンティティ定義、状態遷移図、バリデーションルール
- [Message Protocol](./contracts/message-protocol.md) — Extension ↔ WebView メッセージ一覧、設定項目
- [Spec](./spec.md) — 機能仕様、User Stories、Acceptance Scenarios
