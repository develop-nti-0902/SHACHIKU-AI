# Quickstart — Phase 0: プロトタイプ検証ガイド

**Created**: 2026-07-05 | **Spec**: [spec.md](./spec.md) | **Tech Spec**: [docs/TECHNICAL_SPEC.md](../../docs/TECHNICAL_SPEC.md) | **Contracts**: [contracts/message-protocol.md](./contracts/message-protocol.md)

> Phase 0 プロトタイプのセットアップ方法と検証シナリオを定義する。
> TECHNICAL_SPEC.md（既存技術仕様）の技術スタックに基づき、フィージビリティを確認する。

## Prerequisites

- **OS**: Linux (Ubuntu 22.04+ / 現環境)
- **VS Code**: 1.127.0 (現環境)
- **Node.js**: 18.x 以上
- **npm**: 9.x 以上
- **GitHub Copilot**: VS Code 上で有効化済み（Chat + インライン補完）
- **Git**: 任意のバージョン

## Setup

### 1. プロトタイプ拡張のスキャフォールディング

```bash
# プロジェクトルートの extensions/shachiku-ai/ に作成する想定
mkdir -p extensions/shachiku-ai
cd extensions/shachiku-ai

# Yeoman が利用可能な場合
# npx yo generator-code --extensionType=ts

# 手動セットアップの場合、package.json, tsconfig.json, src/extension.ts を配置
```

### 2. 依存関係インストール

```bash
cd extensions/shachiku-ai
npm install
```

### 3. ビルド

```bash
npm run compile    # tsc -p ./
```

### 4. VS Code で起動

```bash
# 拡張機能開発ホストを起動
code --extensionDevelopmentPath=./extensions/shachiku-ai
```

または、`F5` キーで Extension Development Host を起動。

## Validation Scenarios

### Scenario 1: WebView パネル表示 (SC-002, FR-001)

**目的**: 拡張機能が起動し、WebView パネルが正しい位置に表示されることを確認する。

**手順**:
1. VS Code の Extension Development Host を起動する
2. 右下領域に社畜AI のオフィスパネルが表示されることを確認する
3. パネルサイズが 240x160 (最小サイズ) であることを確認する

**期待結果**:
- 起動から 3 秒以内にパネルが表示される ✅
- 社員キャラクターが「出勤」アニメーションを再生する ✅

---

### Scenario 2: アニメーション再生 (FR-006, SC-003)

**目的**: 最低 3 種類のアニメーションが途切れず再生されることを確認する。

**手順**:
1. WebView パネルが表示された状態で、拡張機能のコンソールから各アニメーション状態をシミュレート送信する
2. TECHNICAL_SPEC.md の 7 状態＋クリック反応を順に確認する:
   - `commuting_in`（出勤）: 歩いて席へ
   - `working`（タイピング）: キーボードを叩く動作
   - `coffee_break`（コーヒーブレイク）: コーヒーを飲む動作
   - `error`（エラー）: 机に突っ伏す動作
   - `celebrating`（テスト成功）: ガッツポーズ
   - `overtime`（残業）: 疲れた表情＋ため息
3. 全てのアニメーションが滑らか（60fps）に再生されることを目視確認する

**期待結果**:
- 3 種類以上のアニメーションが途切れなく再生される ✅
- アニメーション間に不自然なジャンプがない ✅

**確認用コマンド（拡張機能のデバッグコンソール）**:

```typescript
// VS Code の開発者コンソールで以下のコマンドを実行（拡張機能側）
// TECHNICAL_SPEC の 7 状態を 2 秒間隔で順に再生
const animations = ['commuting_in', 'working', 'coffee_break', 'error', 'celebrating', 'overtime', 'commuting_out'];
animations.forEach((state, i) => {
  setTimeout(() => {
    panel.webview.postMessage({ command: 'setAnimationState', data: { state } });
  }, i * 2000);
});
```

---

### Scenario 3: マウスクリック反応 (FR-007)

**目的**: キャラクタークリック時にリアクションアニメーションが再生されることを確認する。

**手順**:
1. WebView パネルが表示された状態で、キャラクターをクリックする
2. キャラクターが何らかのリアクション（振り返り、手を振る等）をすることを確認する
3. クリック後、元のアニメーション状態に戻ることを確認する

**期待結果**:
- クリックから 100ms 以内にリアクションが表示される ✅
- リアクション後、自動的に元の状態に戻る ✅

---

### Scenario 4: 表示/非表示トグル (FR-008)

**目的**: コマンドによる表示/非表示のトグルが動作することを確認する。

**手順**:
1. コマンドパレット（`Ctrl+Shift+P`）を開く
2. "社畜AI: 表示/非表示切替" を実行する
3. パネルが非表示になることを確認する
4. 再度同じコマンドを実行し、パネルが表示されることを確認する

**期待結果**:
- トグルで表示/非表示が切り替わる ✅
- 非表示中も拡張機能の状態は維持されている ✅

---

### Scenario 5: Copilot 状態検知の調査 (FR-002, FR-003)

**目的**: VS Code 公開 API で Copilot 状態が検知できるかを検証する。

**手順**:
1. 以下の調査コードを実装し、`statusProvider.ts` に配置する

```typescript
// 調査コード例: src/statusProvider.ts
// TECHNICAL_SPEC.md Section 5 の検知方式を検証する
import * as vscode from 'vscode';

export class StatusProvider implements vscode.Disposable {
  private _disposables: vscode.Disposable[] = [];

  async initialize(): Promise<void> {
    // === Approach 1 (1st priority): lm.selectChatModels で Copilot 利用可能性を確認 ===
    const models = await vscode.lm.selectChatModels({ vendor: 'copilot' });
    console.log('[Phase0] Copilot models available:', models.length > 0);

    // 利用可能なモデルの詳細を出力
    for (const model of models) {
      console.log('[Phase0] Model:', model.id, model.vendor, model.name);
      const access = vscode.lm.getAccessInformation(model);
      console.log('[Phase0] Access - canSendRequest:', access.canSendRequest(model));
    }

    // === Approach 2 (1st priority): Self ChatParticipant のライフサイクル検知 ===
    // 自前の ChatParticipant を作成し、リクエストライフサイクルを観測
    const participant = vscode.chat.createChatParticipant(
      'shachiku-ai.monitor',
      async (request, context, stream, token) => {
        console.log('[Phase0] Chat request received:', request.prompt.substring(0, 50));
        // sendRequest で Copilot モデルに問い合わせ
        const [model] = await vscode.lm.selectChatModels({ vendor: 'copilot' });
        if (model) {
          const response = await model.sendRequest(
            [new vscode.LanguageModelChatMessage('user', request.prompt)],
            {},
            token
          );
          for await (const fragment of response.text) {
            stream.markdown(fragment);
          }
        }
        console.log('[Phase0] Chat response complete');
      }
    );
    this._disposables.push(participant);

    // === Approach 3 (2nd priority): エディタ変更イベントの監視（推論用）===
    this._disposables.push(
      vscode.workspace.onDidChangeTextDocument((e) => {
        console.log('[Phase0] Document changed:', e.document.uri.toString(),
                    'changes:', e.contentChanges.length);
      })
    );

    // === Approach 4 (2nd priority): InlineCompletionItemProvider の登録 ===
    this._disposables.push(
      vscode.languages.registerInlineCompletionItemProvider(
        { pattern: '**' },
        {
          provideInlineCompletionItems(document, position, context, token) {
            console.log('[Phase0] Inline completion triggered:',
                        context.triggerKind === 0 ? 'Invoke' : 'Automatic');
            return { items: [] };
          }
        }
      )
    );

    // === Approach 5 (3rd priority): Task API / Terminal API の監視 ===
    this._disposables.push(
      vscode.tasks.onDidStartTask((e) => {
        console.log('[Phase0] Task started:', e.execution.task.name);
      }),
      vscode.tasks.onDidEndTask((e) => {
        console.log('[Phase0] Task ended:', e.execution.task.name);
      })
    );
  }

  dispose(): void {
    this._disposables.forEach(d => d.dispose());
  }
}
```

2. コードを実行し、各 API の応答をコンソールに記録する
3. Copilot Chat を実際に使用し、各イベントの発生パターンを観測する

**期待結果**:
- Copilot モデルの利用可能性が確認できる ✅
- エディタ変更イベントのパターンが記録できる ✅
- インライン補完のトリガーが検知できる ✅

**調査結果の記録**:

各アプローチの調査結果は以下の形式で `research.md` または `research-log.md` に追記する:

```markdown
### Approach X: [名前]
- **検証日**: YYYY-MM-DD
- **結果**: feasible / partial / not-feasible
- **観測内容**: [実際の挙動の記録]
- **制約**: [判明した制約事項]
```

---

### Scenario 6: 技術フィージビリティレポートの作成 (FR-009, FR-010)

**目的**: 調査結果を技術フィージビリティレポートとして文書化し、Phase 1 移行判断を行う。

**手順**:
1. 上記 Scenarios 1-5 の結果を統合する
2. `docs/TECHNICAL_SPEC.md` として技術フィージビリティレポートを作成する
3. 以下の項目を含める:
   - Copilot 状態検知の各アプローチ評価
   - プロトタイプ WebView のパフォーマンス結果
   - 推奨アプローチとリスク評価
   - Phase 1 (MVP) への Go/No-Go 判断と根拠
4. 判断結果を元に `docs/SPECIFICATION.md` を更新する（特にリスク R-01 と開発ロードマップ）

**期待結果**:
- 全ての調査項目に対して評価が記載されている ✅
- Go/No-Go 判断が明確な根拠とともに示されている ✅
- SPECIFICATION.md に調査結果が反映されている ✅

## 調査完了条件

| # | 条件 | 確認方法 |
|---|------|---------|
| 1 | Scenario 1-4 が全て PASS | 目視確認 |
| 2 | Scenario 5 で最低 1 つの実用的アプローチが特定されている | research.md の記録 |
| 3 | Scenario 6 で技術フィージビリティレポートが作成されている | ファイル存在確認 |
| 4 | 調査期間が 2 週間以内 | 開始日からの経過日数 |
| 5 | SPECIFICATION.md に調査結果が反映されている | ファイル差分確認 |

## 注意事項

- Phase 0 プロトタイプは検証用であり、プロダクション品質は不要
- Copilot データ収集は FR-011 に従い、メタデータ（状態変化の有無、タイムスタンプ）のみとする
- プロトタイプのコードは Phase 1 で作り直す可能性が高い
- エラー発生時は research-log.md に記録し、後続フェーズの参考とする
