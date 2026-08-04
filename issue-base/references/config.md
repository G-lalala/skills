# 設定の読み込み（issue-base 共通）

`issue-base` 配下のスキルは **プロジェクト固有の値をスキル内に持たない**。
対象リポジトリの `.claude/issue-base.yml` から読み、無い項目は `gh` / `git` から自動検出する。

各スキルは実行フローの最初に、**そのスキルが必要とする項目だけ** を解決する。

---

## 解決の順序

1. `.claude/issue-base.yml` を読む（リポジトリルートからの相対パス）
2. ファイルに無い / ファイル自体が無い項目は **自動検出** する
3. 自動検出でも決まらない項目だけ、ユーザーに 1 つずつ質問する
4. 質問して確定した項目があれば、**実行の最後に** `.claude/issue-base.yml` への保存を提案する

- MUST: 設定ファイルが無くても中断しない。自動検出で動かす
- MUST: 自動検出した値は、それを使う最初の操作の前にユーザーへ提示する（例: 「対象リポジトリ: `owner/name`、ベースブランチ: `main` として進めます」）
- NEVER: 設定ファイルの存在を前提にしたエラーで止めない
- NEVER: 特定のリポジトリ名・プロジェクト名・ブランチ名をスキル本文にハードコードしない

---

## 設定項目

| キー | 用途 | 使うスキル | 自動検出 |
|------|------|-----------|---------|
| `repo` | 対象リポジトリ `owner/name` | 全て | `gh repo view --json nameWithOwner -q .nameWithOwner` |
| `base_branch` | PR のベース / 作業ブランチの起点 | commit, pr-create, task-plan | `gh repo view --json defaultBranchRef -q .defaultBranchRef.name` |
| `merge_strategy` | `squash` / `merge` / `rebase` | commit, pr-create | 下記「マージ戦略の検出」 |
| `project.owner` | Projects の owner | issue-create | `repo` の owner 部分 |
| `project.number` | Projects の番号 | issue-create | `gh project list --owner <owner> --format json` |
| `issue_template` | Issue テンプレートのパス | issue-create, spec-analyze, task-plan | 下記「Issue テンプレートの検出」 |
| `docs_index` | プロダクトドキュメントの索引 | products-doc-manage, spec-analyze, task-plan | `docs/products.md` の存在確認 |
| `docs_root` | ドキュメント実体のディレクトリ | 同上 | `docs_index` の拡張子を除いたパス |
| `labels` | タイトル種別 → ラベルの対応 | issue-create | `gh label list` と突き合わせ |
| `branch_types` | ブランチ名の `<type>` 候補 | commit, pr-create, task-plan | 既定値（下記） |
| `verify.lint` / `.test` / `.build` | 検証コマンド | pr-create | 下記「検証コマンドの検出」 |
| `language` | 対話・記述の言語 | 全て | 既定 `ja` |

### 雛形

`assets/issue-base.yml` にコメント付きの雛形がある。生成を提案する際はこれを土台にする。

```yaml
# .claude/issue-base.yml
# 省略した項目は gh / git から自動検出する
repo: owner/name
base_branch: develop
merge_strategy: squash

project:
  owner: owner
  number: 1

issue_template: .github/ISSUE_TEMPLATE/feature.md
docs_index: docs/products.md
docs_root: docs/products

labels:
  機能追加: enhancement
  改善: enhancement
  不具合: bug
  調査: question
  基盤: ""

branch_types: [feature, fix, docs, refactor, chore, test, ci]

verify:
  lint: npm run lint
  test: npm run test
  build: npm run build

language: ja
```

---

## 自動検出

### リポジトリ

```bash
gh repo view --json nameWithOwner,defaultBranchRef,squashMergeAllowed,mergeCommitAllowed,rebaseMergeAllowed
```

- MUST: `gh` コマンドに `--repo` を **付けない**。カレントディレクトリの remote から解決される
- `--repo` を明示するのは、対象リポジトリの外から実行する場合だけ（`repo` が設定に明記されており、かつ cwd がそのリポジトリでないと分かった場合）

### マージ戦略の検出

上記 `gh repo view` の結果から決める。

| 条件 | `merge_strategy` |
|------|-----------------|
| `squashMergeAllowed` のみ true | `squash` |
| `mergeCommitAllowed` のみ true | `merge` |
| `rebaseMergeAllowed` のみ true | `rebase` |
| 複数 true | ユーザーに確認する（既定の推奨は `squash`） |

マージ戦略は **マージ済みブランチの判定方法** を変える。`references/branch.md` を参照。

### Issue テンプレートの検出

```bash
ls .github/ISSUE_TEMPLATE/ 2>/dev/null
```

1. `.claude/issue-base.yml` の `issue_template`
2. `.github/ISSUE_TEMPLATE/` 配下に 1 つだけあればそれ
3. 複数あればユーザーに選ばせる
4. 1 つも無ければ、`assets/feature.md` を `.github/ISSUE_TEMPLATE/feature.md` として配置してよいかユーザーに確認する

- MUST: テンプレートが無いことを理由に処理を中断しない。配置を提案して進める

### 検証コマンドの検出

`pr-create` が base 取り込み後に実行する検証コマンド。設定に無ければ、この順で探す。

1. `package.json` の `scripts`（`lint` / `test` / `build` / `typecheck`）
2. `Makefile` のターゲット（`lint` / `test` / `build`）
3. `compose.yml` / `docker-compose.yml` があれば、上記コマンドをサービス経由で実行する形を提案する
4. `Cargo.toml` / `go.mod` / `pyproject.toml` など言語標準のコマンド

- MUST: 検出したコマンドは **実行前にユーザーへ提示** して承認を得る
- MUST: 何も検出できなければ「検証コマンドが特定できない」と報告し、実行をスキップしてその旨を記録する
- NEVER: 存在を確認していないコマンドを実行する

### Projects の検出

```bash
gh project list --owner <owner> --format json
```

- 候補が 1 つならそれを使い、複数ならユーザーに選ばせる
- 権限エラーが出た場合は `gh auth refresh -s project` の実行をユーザーに促す（`!` プレフィックスで実行できる旨を伝える）
- Projects を使わない運用なら `project` キーを省略する。省略時は Projects への紐づけを **行わない**

---

## 設定ファイルの生成提案

自動検出やヒアリングで値が確定し、かつ `.claude/issue-base.yml` に未記載の項目がある場合、実行の最後に提案する。

```
今回 <検出/確認> した設定を .claude/issue-base.yml に保存しますか？
次回以降の確認を省略できます。

  repo: owner/name
  base_branch: main
  merge_strategy: squash
```

- MUST: 保存はユーザーの承認を得てから行う
- MUST: 既存の `.claude/issue-base.yml` がある場合は、**不足しているキーの追記のみ** 行う。既存の値を上書きしない
- SHOULD: 提案は 1 回の実行につき 1 度だけ。断られたら同じセッション中は再提案しない
