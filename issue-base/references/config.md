# 設定の読み込み（issue-base 共通）

`issue-base` 配下のスキルは **プロジェクト固有の値をスキル内に持たない**。
値で表せない手順の違いは `extensions.md` の仕組みで扱う。
対象リポジトリの `.claude/issue-base.yml` から読み、無い項目は `gh` / `git` から自動検出する。

各スキルは実行フローの最初に、**そのスキルが必要とする項目だけ** を解決する。

---

## 解決の順序

1. `.claude/issue-base.yml` を読む（リポジトリルートからの相対パス）
2. ファイルに無い / ファイル自体が無い項目は **自動検出** する
3. 自動検出でも決まらない項目だけ、ユーザーに 1 つずつ質問する
4. 質問して確定した項目があれば、**実行の最後に** `.claude/issue-base.yml` への保存を提案する

- MUST: 設定ファイルが無くても中断しない。自動検出で動かす
- SHOULD: 設定ファイルが無い場合は、最後の報告で `/base-setup` を 1 行で案内する
- MUST: 自動検出した値は、それを使う最初の操作の前にユーザーへ提示する（例: 「対象リポジトリ: `owner/name`、ベースブランチ: `main` として進めます」）
- NEVER: 設定ファイルの存在を前提にしたエラーで止めない
- NEVER: 特定のリポジトリ名・プロジェクト名・ブランチ名をスキル本文にハードコードしない

---

## 設定項目

| キー | 用途 | 使うスキル | 自動検出 |
|------|------|-----------|---------|
| `repo` | 対象リポジトリ `owner/name` | 全て | `gh repo view --json nameWithOwner -q .nameWithOwner` |
| `base_branch` | PR のベース / 作業ブランチの起点 | commit, pr-create, task-plan, bug-fix, bug-hunt | `gh repo view --json defaultBranchRef -q .defaultBranchRef.name` |
| `merge_strategy` | `squash` / `merge` / `rebase` | commit, pr-create | 下記「マージ戦略の検出」 |
| `project.owner` | Projects の owner | issue-create | `repo` の owner 部分 |
| `project.number` | Projects の番号 | issue-create | `gh project list --owner <owner> --format json` |
| `issue_template` | Issue テンプレートのパス | issue-create, spec-analyze, task-plan | 下記「Issue テンプレートの検出」 |
| `docs_index` | プロダクトドキュメントの索引 | products-doc-manage, spec-analyze, task-plan, bug-fix, commit, pr-create | `docs/products.md` の存在確認 |
| `docs_root` | ドキュメント実体のディレクトリ | 同上 | `docs_index` の拡張子を除いたパス |
| `docs_timing` | ドキュメント反映の時点。`before_push` / `before_commit` | products-doc-manage, commit, task-plan, bug-fix | 既定 `before_push` |
| `diagrams.architecture` | アーキテクチャ図の維持（`architecture-diagram.md`） | products-doc-manage, commit, pr-create | 自動検出しない |
| `spec.risk_assessment` | 仕様確定の前にリスク評価を行うか（`risk-assessment.md`） | spec-analyze, task-plan | 既定 `false` |
| `testing` | 標準のテストルールの適用と、必須・推奨のレベル（`testing.md`） | base-setup, task-plan, commit, pr-create, products-doc-manage, bug-fix | 自動検出しない。無ければルールを適用しない |
| `app_check` | 動作確認と録画の標準ルールの適用と、PJ の取り決め（`app-check.md`） | base-setup, task-plan, app-check, bug-hunt, commit, pr-create, products-doc-manage | 自動検出しない。無いか `false` ならルールを適用しない |
| `follow_ups` | 追従ルール（`follow-ups.md`） | commit, task-plan, pr-create | 自動検出しない |
| `labels` | タイトル種別 → ラベルの対応 | issue-create | `gh label list` と突き合わせ |
| `branch_types` | ブランチ名の `<type>` 候補 | commit, pr-create, task-plan, bug-fix | 既定値（下記） |
| `verify.lint` / `.test` / `.build` | 検証コマンド | pr-create, bug-fix, bug-hunt | 下記「検証コマンドの検出」 |
| `verify.integration` | インテグレーションテスト（本物の DB などを使うテスト）の検証コマンド | pr-create | 自動検出しない（設定にあるときだけ実行する） |
| `verify.e2e` | E2E の検証コマンド | pr-create | 自動検出しない（設定にあるときだけ実行する） |
| `verify.<任意の名前>` | PJ 独自の検証 | pr-create | 同上 |
| `gate` | push の関門。検証とレビューを通した記録を残すコマンド（下記「push の関門」） | base-setup, commit, pr-create | 自動検出しない。無いか `false` なら記録しない |
| `changelog_skip` | 更新履歴の「やること」のうち、行わないと決めたもの（下記「更新後にやることの見送り」） | base-setup | 自動検出しない。無ければ、まだのものをすべて知らせる |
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
  integration: npm run test:integration
  e2e: npm run e2e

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

`pr-create` が push の前に毎回実行する検証コマンド。`lint` / `test` / `build` は、設定に無ければこの順で探す。

1. `package.json` の `scripts`（`lint` / `test` / `build` / `typecheck`）
2. `Makefile` のターゲット（`lint` / `test` / `build`）
3. `compose.yml` / `docker-compose.yml` があれば、上記コマンドをサービス経由で実行する形を提案する
4. `Cargo.toml` / `go.mod` / `pyproject.toml` など言語標準のコマンド

- MUST: 検出したコマンドは **実行前にユーザーへ提示** して承認を得る
- MUST: 何も検出できなければ「検証コマンドが特定できない」と報告し、実行をスキップしてその旨を記録する
- NEVER: 存在を確認していないコマンドを実行する

`integration` と `e2e` は自動検出しない。どちらも起動済みの環境（DB など）やデータの作り直しを伴うことが多く、検出したコマンドが意図どおりに動く保証がないため。
設定に `verify.integration` / `verify.e2e` があるときだけ実行し、無ければその検証は行わない（スキップした旨の報告も不要）。

#### 検証コマンドの書き方

コマンドの文字列か、条件を付けたマップで書く。文字列は `run` だけを書いたのと同じ。

```yaml
verify:
  lint: npm run lint
  build:
    run: npm run build
    when: after_merge            # always（既定） | after_merge（base を取り込んだときだけ）
  e2e:
    run: docker compose --profile e2e up --exit-code-from e2e e2e
    paths: [src/**, e2e/**]      # ブランチの変更ファイルが 1 つも一致しなければ対象外
    cleanup: docker compose --profile e2e rm -sfv e2e   # 成否にかかわらず最後に実行する
    on_failure: docker compose --profile e2e logs app   # 失敗したとき、cleanup の前に実行して原因を調べる
    note: 2 分ほどかかる。バックグラウンドで実行する      # 実行時の注意
```

- `paths` は `git diff --name-only origin/<base>...HEAD` の結果と突き合わせる
- MUST: 対象外にした検証は、理由とともに報告する

### push の関門

検証とセキュリティレビューを通した記録を残すコマンドを `gate` に書く。記録が無い Claude からの push は、PJ の git の pre-push フックが止める。
フックと記録のスクリプトは `/base-setup gate` が入れる。

```yaml
gate:
  run: ./scripts/push-gate.sh run                        # 後ろに <名前> '<コマンド>' を付ける
  skip: ./scripts/push-gate.sh skip                      # 後ろに <名前> '<理由>' を付ける
  review: ./scripts/push-gate.sh review                  # ブランチの差分全体をレビューした後
  review_staged: ./scripts/push-gate.sh review --staged  # /commit のレビューの後
  check: ./scripts/push-gate.sh check                    # 記録がそろっているか
```

- 書いてあるキーだけを使う。検証をまとめて実行して記録する仕組みが PJ にあれば、`run`・`skip` の代わりに `verify: <コマンド>` を書く
- 雛形のスクリプトは、`verify` に書かれた名前がすべて記録されているかを見る。`gate` を使う PJ では、検証コマンドを自動検出に任せず `verify` に書く
- MUST: 記録は、実際に行って通ったものだけに残す

### 更新後にやることの見送り

`/base-setup` は、更新履歴（`base-setup/CHANGELOG.md`）の「やること」でまだのものを、実行するたびに知らせる。行わないと決めたものだけを `changelog_skip` に書く。

```yaml
changelog_skip:
  - version: "1.3"            # 引用符で囲む（1.10 が 1.1 と読まれるため）
    item: bug-fix を入れる
    reason: 不具合の対応は別の手順で行う
```

- 書いた項目だけが知らされなくなる。同じ版のほかの「やること」と、後の版には効かない
- MUST: `reason` が無いものは、見送りとして扱わない
- NEVER: 標準ルールの必須（`must`）を、ここに書いて外す。`testing.rules`・`app_check.rules` で理由と期限を付けて下げる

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
