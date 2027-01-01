---
name: commit
description: Selects files modified in the current session, runs /security-review on them, and creates Conventional Commits if no issues are found. Triggers when the user asks to commit, "コミットして", "コミットを作って", or invokes /commit.
---

# Commit

そのセッション中に Claude が操作したファイルを対象に、セキュリティレビュー後に Conventional Commits 形式でコミットを作成するスキル。
対話・記述の言語は設定の `language`（既定 `ja`）に従う。

> **共通仕様**（このスキルの `references/` にある）
> - [`extensions.md`](references/extensions.md) — PJ ごとの拡張の読み込み（**設定の解決より前に必ず行う**）
> - [`config.md`](references/config.md) — 設定の読み込みと自動検出
> - [`docs-targets.md`](references/docs-targets.md) — 更新するドキュメントの一覧（`docs_timing: before_commit` のときだけ）
> - [`branch.md`](references/branch.md) — ブランチ命名規則・マージ済み判定・作業ブランチの作成手順
> - [`gh-conventions.md`](references/gh-conventions.md) — `gh` 操作・承認フロー・共通エラー
>
> これらが読めない場合は、インストールが壊れている。ユーザーにその旨を伝えたうえで、
> ベースブランチを `gh repo view --json defaultBranchRef` で検出し、その上でのコミットを止める最低限の手順で進める。
>
> 本文中の `<base>` はベースブランチを指す。手順 0 で解決する。

## 起動方法

- `/commit`
- 「コミットして」「コミットお願い」など自然言語での依頼

---

## 実行フロー

このスキルは **提案 → セキュリティレビュー → 確認 → 実行** の順で動く。各ステップでユーザーの承認なしに次へ進まない（セキュリティレビューに問題があった場合は実行に進まない）。

### 0. PJ 拡張の読み込みと設定の解決

`.claude/issue-base/extensions/common.md` と `.claude/issue-base/extensions/commit.md` があれば先に読み、`references/extensions.md` の優先順位に従う。

`references/config.md` に従い、このスキルが使う項目を解決する。

| 項目 | 用途 | 未設定時 |
|------|------|---------|
| `base_branch` (`<base>`) | コミットを止める関門の基準・作業ブランチの起点 | リポジトリのデフォルトブランチ |
| `merge_strategy` | マージ済み判定の説明に使う | `gh repo view` の `*MergeAllowed` から判定 |
| `branch_types` | ブランチ名の `<type>` 候補 | `references/branch.md` の既定値 |
| `docs_timing` と、`docs_index` / `docs_root` / `testing.doc` / `app_check.doc` / `diagrams.architecture` | コミット前にドキュメント反映を確認するか | `before_push`（コミット時は確認しない） |
| `follow_ups` | 追従ルール | 何もしない |

### 1. セッション操作ファイルの特定

- 現在のセッション中に Edit / Write / NotebookEdit / MultiEdit で**実際に変更したファイルパスのリスト**を、会話履歴から抽出する
- 抽出したリストを「セッション操作ファイル」とする
- もしセッションでファイル操作の記録が一切ない場合は、その旨をユーザーに伝え、`git status` の全変更ファイルを対象にするか確認する

### 2. git 状態の取得

並列で以下を実行:

- `git branch --show-current`
- `git status --short`
- `git diff`
- `git diff --cached`
- `git log --oneline -10`（メッセージスタイルの参考）

### 2.5. ブランチの確認（`<base>` 上・マージ済みブランチ上ならここで切る）

**`<base>` を汚す最初の瞬間はコミットなので、この関門で必ず止める。**
また、**役目を終えた（マージ済みの）ブランチに積み増すのも同様に止める。**

現在のブランチについて、次の 2 つを順に判定する。

#### (a) `<base>` にいるか

`git branch --show-current` が `<base>` なら、**コミットする前に作業ブランチを作成する**。

#### (b) マージ済みのブランチにいるか

`<base>` 以外にいる場合、そのブランチが既に `<base>` へマージ済みかを判定する。
判定方法は `references/branch.md`「マージ済み判定」に従う（`git branch --merged` は使わない）。

マージ済みと判断したら、新しい作業ブランチの作成を提案する。

#### 作業ブランチの作成

(a) (b) いずれかに該当した場合、`references/branch.md`「作業ブランチの作成手順」に従う。
`AskUserQuestion` の選択肢のうち「このブランチのまま続行」は、このスキルでは
**「このブランチのままコミット」** として提示する。

- MUST: `<base>` 上で変更を検知したら、コミット前にこの確認を行う
- MUST: `<base>` 以外でも、マージ済みブランチであれば同様に確認を行う
- MUST: 作成の起点は `origin/<base>`。`git switch -c` は未コミットの変更を保持したままブランチを移すので、この時点で実行して問題ない
- NEVER: 確認せずに `<base>` 上でコミットする

`<base>` 以外かつ未マージのブランチにいる場合は、この手順をスキップして次へ進む。

### 3. コミット対象の選別

- 「セッション操作ファイル」と `git status` で変更ありとなっているファイルの**積集合**をコミット対象とする
- セッションで触ったが `git status` に出ない（既にコミット済み等）ファイルは対象外
- セッションで触っていないが変更がある既存ファイルは原則対象外（ただしユーザーが明示的に含めたい場合に備え、選別結果と一緒に「セッション外の変更ファイル」も別枠で表示する）

### 3.5. ドキュメント反映の確認

`docs_timing` が `before_commit` のときだけ行う（実装とドキュメントを同じコミットに含める運用）。

- MUST: コミット対象を `references/docs-targets.md`「対象の一覧」（拡張の「対象のドキュメント」を含む）と突き合わせ、更新が要る変更があるのに、その対象のドキュメントが変わっていない場合は、対象の名前を挙げて、先に `/products-doc-manage` を実行するかユーザーに確認する
- 当てはまる変更が無い場合と、ユーザーが不要と判断した場合は、そのまま進む

### 3.6. 追従ルールの実行

設定に `follow_ups` があるときだけ、`references/follow-ups.md`「`/commit` での扱い」に従う。

### 4. コミット計画の提案

選別したファイルを論理的なまとまりでグルーピングし、各グループごとに Conventional Commits 形式のメッセージ案を作成する。

提示フォーマット:

```
## コミット計画

### コミット 1
- 種別: feat / fix / docs / chore / refactor / style / test / build / ci / perf
- スコープ: <省略可>
- 件名: <50文字以内>
- 対象ファイル:
  - path/to/file1
  - path/to/file2
- 本文:
  <変更理由・背景があれば箇条書きで>

### コミット 2
...

## セッション外の変更ファイル（参考）
- path/to/other-file （対象外）
```

**この時点ではユーザーの確認を取らず、次の security-review に進む。**

### 5. セキュリティレビューの実行

メインエージェントの文脈を温存するため、`Skill` ツールを直接使わず **`Agent` ツールでサブエージェントを起動**してその中で `security-review` を実行させる。

手順:

1. 対象ファイルをステージングする（複数コミット計画でも、レビューはまとめて1回行うため全対象を一旦ステージ）
   - `git add <対象ファイルのみ>` で実行（`git add .` や `-A` は使わない）
2. `Agent` ツールでサブエージェントを起動し、その中で `/security-review` を実行させる
   - `subagent_type: "general-purpose"`
   - `description`: `"Run security-review on staged files"` 程度の短い説明
   - `prompt`: 以下の要件をサブエージェントに伝える
     - `Skill` ツールで `security-review` スキルを実行すること
     - 対象は **現在ステージされている差分のみ** であること
     - 結果はそのスキルが返すマークダウンレポート全文を**改変・要約せずそのまま返す**こと
     - **ファイルを編集・作成・削除しない**こと（読み取り専用で動作する）
     - **git の状態を変更しない**こと（`git add` / `git commit` / `git restore` 等を実行しない）
3. サブエージェントの戻り値（マークダウンレポート）を取得する

なぜ `Skill` 直呼びを避けるか:
- `Skill({skill: "security-review"})` を直接呼ぶとメインエージェントの指示文脈が security-review のプロンプトで上書きされ、レポート出力後に commit フローへ自然に復帰できない
- `Agent` 経由ならレポートが単なる tool result として返り、メイン側は commit スキルの後半（Step 6〜8）に継続できる

レビュー結果は英語で返ってくる前提なので、ユーザーに表示する前に**必ず日本語に翻訳する**。

### 6. レビュー結果による分岐

#### 問題ありの場合

- レビューで指摘された脆弱性・セキュリティ問題を**日本語に翻訳して全文ユーザーに表示**する
  - 翻訳時のルール:
    - 見出し（例: `# Vuln 1: XSS: foo.py:42`）→ 日本語タイトルに置き換える（例: `# 脆弱性 1: XSS — foo.py:42`）
    - 各項目（Severity / Category / Description / Exploit Scenario / Recommendation 等）は **日本語ラベル**（深刻度 / カテゴリ / 説明 / 攻撃シナリオ / 修正方法）に置き換える
    - 本文の英語説明は意味を変えずに日本語訳する
    - ファイルパス・行番号・コード断片・識別子（変数名・関数名等）は**翻訳せずそのまま残す**
    - 専門用語（XSS、SQL Injection、CSRF、RCE、SSRF 等）は原語のまま残してよい
- 「以下のセキュリティ問題が検出されたため、コミットを中止しました。」と明示
- ステージングした内容を `git restore --staged <files>` で解除
- スキルを終了する（コミットしない）

#### 問題なしの場合

- 「セキュリティレビュー: 問題なし」と日本語で表示
- レビュー結果に補足コメントがあれば、それも日本語に翻訳して短く要約表示する
- 次のステップへ

### 7. ユーザー確認

レビュー通過後、改めてコミット計画を提示し、**`AskUserQuestion` ツールで**ユーザーに承認を求める。

1. まず本文として、各コミットの種別・件名・本文・対象ファイルを一覧表示する
2. 続けて `AskUserQuestion` を呼ぶ
   - `header`: `コミット実行`
   - `question`: `この内容でコミットを実行してよろしいですか？`
   - `multiSelect`: `false`
   - `options`:
     - `この内容で実行` — 提示した計画どおりにコミットする
     - `計画を修正` — 分割単位やメッセージを調整してから再確認する
     - `中止` — コミットせずステージングを解除して終了する

ユーザーが「計画を修正」または自由入力で修正指示を出した場合は、計画を修正して再度 `AskUserQuestion` で確認する。
「中止」が選ばれた場合は `git restore --staged <files>` でステージングを解除して終了する。

### 8. コミット実行

承認後、計画に従いコミットを順次実行する。

各コミットごとに:

1. ステージング状態をリセット: `git restore --staged .`（ただし既にあった意図的なステージは尊重 → 安全のため、対象外ファイルがステージされている場合はその時点でユーザー確認）
2. 対象ファイルのみステージ: `git add <files>`
3. コミット実行（HEREDOC で渡す）:
   ```bash
   git commit -m "$(cat <<'EOF'
   <type>(<scope>): <subject>

   <body>
   EOF
   )"
   ```
4. `git status` で結果確認

#### コミットがフックで失敗した場合

`git commit` が pre-commit などの git フックで失敗した（終了コードが 0 以外）場合は、そこで中止する。

- フックの出力を日本語に要約して **全文** ユーザーに表示する（ファイルパス・行番号・識別子はそのまま残す。フックがマスクした値を復元しない）
- 「git フックがコミットを中止したため、コミットを中止しました。」と明示する
- `git restore --staged <対象ファイル>` でステージングを解除する
- 残りのコミットも実行せずにスキルを終了する。既に作成済みのコミットがあれば、その一覧を表示する
- フックの出力に修正方法の案内があれば、それに従って修正するようユーザーに伝える（このスキルの中で修正・除外設定を行わない）

### 9. 完了報告

- 作成されたコミットの一覧を `git log --oneline -<コミット数>` で表示
- 残っている未コミットの変更ファイルがあれば一覧表示

---

## Conventional Commits ルール

### 種別 (type)

| type | 用途 |
|------|------|
| feat | 新機能の追加 |
| fix | バグ修正 |
| docs | ドキュメントのみの変更 |
| style | コードの意味に影響しない変更（フォーマット等） |
| refactor | バグ修正でも機能追加でもないコード変更 |
| perf | パフォーマンス改善 |
| test | テストの追加・修正 |
| build | ビルドシステム・依存関係の変更 |
| ci | CI 設定の変更 |
| chore | その他の変更（ビルド・補助ツール等） |

### フォーマット

```
<type>(<scope>): <subject>

<body>

<footer>
```

- 件名（subject）: 50 文字以内、命令形、末尾にピリオドなし
- スコープ（scope）: 省略可。変更箇所のモジュール名等（例: `auth`, `leads`, `ui`）
- 本文（body）: 必要なら何故その変更をしたかを記載。コードを見れば分かる WHAT は書かない
- フッター（footer）: BREAKING CHANGE や Issue 参照（任意）

### 件名の言語

- このリポジトリの直近 `git log` のスタイルに合わせる（設定の `language` より **リポジトリの実態を優先** する）
- 直近のコミットが日本語なら件名も日本語で書く
- 直近のコミットが英語なら英語で書く

---

## 出力ルール

- MUST: セッション中に操作したファイルのみを基本対象にする
- MUST: ベースブランチは **設定または自動検出** で決める（`references/config.md`）
- MUST: `<base>` 上で変更を検知したら、コミット前に作業ブランチの作成を確認する
- MUST: `<base>` 以外でも、現在のブランチがマージ済みなら作業ブランチの作成を確認する
- MUST: マージ済み判定は PR の状態か `git diff origin/<base> HEAD` で行う（`git branch --merged` は squash / rebase 運用で機能しない）
- MUST: 新しく作るブランチの起点は `origin/<base>` にする（現在の HEAD を起点にしない）
- MUST: ブランチ名は `references/branch.md` の命名規則に従う（`/pr-create` `/task-plan` と共通）
- MUST: `follow_ups` に当てはまる変更は、生成物まで同じコミットに含める（`references/follow-ups.md`）
- MUST: コミット前に必ず `security-review` スキルを実行する（`Agent` ツール経由でサブエージェント内で実行する）
- MUST: メインエージェントから `Skill({skill: "security-review"})` を直接呼ばない（メイン文脈が上書きされて commit フローに復帰できなくなるため）
- MUST: `security-review` の結果（指摘内容・サマリ・ラベル）は日本語に翻訳してユーザーに表示する（ファイルパス・行番号・識別子・コード断片はそのまま残す）
- MUST: セキュリティ問題が検出されたらコミットを実行せず終了する
- MUST: `git commit` が git フックで失敗したら、フックの出力を表示し、ステージングを解除して終了する（残りのコミットも実行しない）
- MUST: ステージングは `git add <files>` で対象ファイルだけを明示的に指定する
- MUST: コミットメッセージは Conventional Commits 形式に従う
- MUST: コミットメッセージは HEREDOC で渡す
- MUST: コミット実行前の最終確認は `AskUserQuestion` ツールで行う（プレーンテキストでの問いかけで代替しない）
- MUST: 作業完了時に作成したコミットの一覧を表示する
- SHOULD: 論理的に意味のある単位で複数コミットに分割する
- SHOULD: メッセージスタイル（言語・スコープ表記）は直近の `git log` に合わせる
- NEVER: `git add .` / `git add -A` / `git add -u` を使わない（意図しないファイルが含まれる）
- NEVER: `--no-verify` でフックをスキップしない
- NEVER: `--amend` で既存コミットを書き換えない（常に新規コミット）
- NEVER: Co-Authored-By: Claude などの署名を**付けない**
- NEVER: ブランチ名・リポジトリ名をスキル本文にハードコードしない
- NEVER: 確認せずに `<base>` 上でコミットする
- NEVER: セキュリティ問題があるのにコミットを実行しない
- NEVER: ユーザーの確認なしにコミットを実行しない
- NEVER: ユーザーが対象外と指定したファイルを含めない
