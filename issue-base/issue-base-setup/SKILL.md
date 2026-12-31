---
name: issue-base-setup
description: Guides the first-time setup of the issue-base skills in a repository by detecting what it can, asking for the rest one question at a time, writing the config and project extensions, and running the configured checks to prove the setup works. Triggers when the user asks to set up or reconfigure these skills, "スキルのセットアップをして", "初期設定をして", "設定が動くか確認して", or invokes /issue-base-setup.
---

# issue-base Setup

`issue-base` のスキル群を使うための初期設定を、**調べられることは調べ、残りだけを質問しながら** 埋めるスキル。
設定ファイルを書いて終わりにせず、設定したコマンドと GitHub の操作が実際に動くことを確かめるまでを担当する。
何度実行してもよい。2 回目以降は、足りない項目と動かない項目だけを扱う。

> **共通仕様**（このスキルの `references/` にある）
> - [`config.md`](references/config.md) — 設定項目の一覧・自動検出・検証コマンドの書き方
> - [`extensions.md`](references/extensions.md) — PJ ごとの拡張の置き場所と書き方
> - [`gh-conventions.md`](references/gh-conventions.md) — `gh` 操作・承認フロー・質問の作法・共通エラー
> - [`issue-sections.md`](references/issue-sections.md) — Issue テンプレートに必要なセクション・ラベルの既定
> - [`follow-ups.md`](references/follow-ups.md) — 追従ルールの書き方
> - 必要になったときだけ: [`risk-assessment.md`](references/risk-assessment.md) / [`architecture-diagram.md`](references/architecture-diagram.md)
>
> これらが読めない場合は、インストールが壊れている。README の導入コマンドで入れ直すよう案内して中断する。

## 起動方法

- `/issue-base-setup` — 初期設定を最初から最後まで行う。設定が既にあれば、足りないところだけ聞く
- `/issue-base-setup <項目>` — その項目だけを見直す（例: `verify`、`project`、`docs`）
- `/issue-base-setup --check` — 何も書き換えず、手順 1 と手順 5 の確認だけを行う
- 「スキルのセットアップをして」「設定が動くか確認して」など自然言語での依頼

---

## 実行フロー

**前提の確認 → 自動検出 → 質問 → まとめて承認 → 書き込み → 動作テスト → 報告** の順で動く。

最初に全体の段階を示し、質問のたびに「3/6 検証コマンド」のように今の位置を添える。

### 1. 前提の確認

| 確認すること | 方法 | 満たさないとき |
|-------------|------|---------------|
| git リポジトリのルートで、`origin` が GitHub を向いている | `git rev-parse --show-toplevel` / `git remote -v` | ルートへの移動、または remote の設定を案内する |
| `gh` が使える | `gh auth status` | `gh auth login` を案内する |
| リポジトリを読める | `gh repo view --json nameWithOwner,defaultBranchRef,viewerPermission` | アカウントと権限の確認を案内する |
| スキルが揃っている | `.claude/skills/` に `issue-create` `spec-analyze` `task-plan` `commit` `products-doc-manage` `pr-create` があり、それぞれに `references/` がある | README の導入コマンドを案内する |
| 以前の配置が残っていない | `.claude/skills/references/`・`.claude/skills/assets/`（今は各スキルの中に入る） | PJ 固有の内容が無いか確かめ、承認を得て消す |
| 作業ツリーに無関係な変更が無い | `git status --short` | 一覧を示し、このまま進めてよいか確認する |

- MUST: 満たさない項目があれば、ユーザーが実行するコマンドを示して待つ。ログインや権限の付与を代わりに行わない
- ローカルだけで進められる項目（検証コマンドなど）は、`gh` が使えなくても先に進めてよい

### 2. 自動検出

`.claude/issue-base.yml` と `.claude/issue-base/extensions/` を読み、書かれていない項目を `references/config.md`「自動検出」に従って調べる。
加えて次を調べる。

| 調べる場所 | 見つけるもの |
|-----------|-------------|
| `CLAUDE.md`・`AGENTS.md`・`README.md`・`CONTRIBUTING.md` | 開発の進め方、コマンドの実行方法（コンテナ経由など）、追従ルール |
| `package.json`・`Makefile`・compose・CI の設定 | lint / 型検査 / テスト / build / インテグレーション / E2E のコマンド |
| `git log --oneline -20`・`git branch -r` | コミットの言語、ブランチの命名 |
| `docs/` | プロダクトドキュメントの有無と置き場所 |
| `git diff HEAD -- .claude/skills` と、`git log --oneline -5 -- .claude/skills` の直前の版 | **スキルに直接書かれていた PJ 固有の内容**。入れ替えで消えるので、設定か拡張へ移す候補にする |

結果を 1 つの表で示す。

```
| 項目 | 値 | 根拠 |
|------|-----|------|
| base_branch | develop | GitHub のデフォルトブランチ |
| verify.test | make test | Makefile の test |
| project | 未定 | 候補が 2 つある |
```

- MUST: 既に設定にある値は変えない。実態と食い違う場合だけ、両方を示して質問する
- MUST: 確信のある項目は表の確認 1 回で済ませ、1 項目ずつ聞かない

### 3. 質問

表で「未定」の項目と、検出では決められない次の項目を、**1 つずつ** `AskUserQuestion` で聞く。
推奨の選択肢を先頭に置き、選ぶと何が変わるかを一言添える。答えが出ている項目は飛ばす。

#### 1/6 基本

ベースブランチとマージ戦略。候補が複数あるときだけ聞く。

#### 2/6 PJ 管理

- Issue を GitHub Projects に紐づけるか。紐づけるなら、どのプロジェクトか
- 紐づける場合、Status や Iteration などの運用があるか。`gh project field-list <番号> --owner <owner> --format json` で実在するフィールドと選択肢を示して聞く
- Issue の種別とラベルの対応。`gh label list` に無いラベルは、作るか、付けないかを聞く

フィールドの運用は設定項目に無いため、`extensions/common.md` に書く。

#### 3/6 検証コマンド

`/pr-create` が push の前に実行するもの。

- 見つかったコマンドを示し、どれを使うかを聞く
- インテグレーションテストと E2E は、**必要な環境・データを作り直すか・かかる時間** を確認してから、毎回実行するか、特定のファイルが変わったときだけ（`paths`）か、使わないかを聞く
- テストの仕組みが無い場合は、次から選んでもらう
  - `今、最小の構成を入れる` — 既存の言語とフレームワークに合うテストランナーと、実際のコードを確かめるテスト 1 件を足す。入れるパッケージと変更するファイルを先に示して承認を得る
  - `Issue にして後で入れる` — セットアップの後に `/issue-create` で `[基盤]` の Issue にする
  - `テスト無しで進める` — `verify` に書かず、その旨を報告に残す

#### 4/6 ドキュメント

- プロダクトドキュメントを使うか、置き場所はどこか
- 反映する時点（`docs_timing`）。実装と同じコミットに含めるなら `before_commit`、push の前にまとめるなら `before_push`

#### 5/6 追従ルール

`CLAUDE.md` や以前のスキルから見つけた「あるファイルを変えたら別のファイルも変える」ルールを示し、`follow_ups` に入れるものを聞く。見つからなければ、そういうルールがあるかを 1 回だけ聞く。

#### 6/6 進め方の好み

- 仕様を書く前のリスク評価（`spec.risk_assessment`）を行うか
- アーキテクチャ図を自動で維持するか（図の情報源になるファイルがある場合だけ聞く）
- ツールの使い方や PJ の決まりで、Claude に毎回守ってほしいことがあるか（`extensions/common.md` に書く）

- MUST: 「わからない」「後で決める」は受け入れ、その項目を書かずに進めて、報告に残す
- NEVER: 推測で値を埋める

### 4. まとめて承認し、書き込む

書き込む内容を **ファイルごとに全文** 示し、1 回で承認を得る。

| ファイル | 内容 |
|---------|------|
| `.claude/issue-base.yml` | `assets/issue-base.yml` の構成と並びに合わせる。使わない項目は書かない |
| `.claude/issue-base/extensions/*.md` | 値で表せないルール。書くことがあるファイルだけ作る |
| `.github/ISSUE_TEMPLATE/feature.md` | 使えるテンプレートが無いときだけ `assets/feature.md` を置く |

- MUST: 既存の `.claude/issue-base.yml` は、足りないキーの追記と、手順 3 でユーザーが変えると答えた値の変更だけを行い、コメントを残す
- MUST: 既存の Issue テンプレートに `# spec-analyze で記載` と `# task-plan で記載` が無い場合は、追記するか、別のファイルとして置くかを確認する
- MUST: 存在しないラベルの作成（`gh label create`）は、名前を示して承認を得てから行う
- MUST: `.claude/issue-base.yml` と `extensions/` に、トークン・パスワード・個人情報を書かない
- NEVER: `.claude/skills/` の中を書き換える
- プロダクトドキュメントの雛形は、このスキルでは作らない。手順 6 で `/products-doc-manage --init` を案内する

### 5. 動作テスト

設定が実際に使えることを確かめる。結果は **成功 / 失敗 / 未実施（理由）** で記録する。

| # | 確認すること | 方法 |
|---|-------------|------|
| 1 | 設定ファイルが YAML として読める | 手元にある YAML を読めるコマンドで読む。無ければ目視とし、その旨を記録する |
| 2 | ベースブランチが実在する | `git fetch origin <base>` |
| 3 | 設定したパスが実在する | `issue_template`・`docs_index`・`docs_root`・`follow_ups` の `paths`・図の `sources` を調べる。glob は 1 件以上一致するか |
| 4 | ラベルが実在する | `labels` の値を `gh label list --limit 200` と突き合わせる |
| 5 | Projects を読める | `gh project view <番号> --owner <owner>`。拡張に書いたフィールド名と選択肢も突き合わせる |
| 6 | Issue テンプレートに必要な見出しがある | `references/issue-sections.md` の見出しと突き合わせる |
| 7 | 検証コマンドが通る | `verify` の各項目を、書いた順に実際に実行する |
| 8 | 追従ルールのコマンドが動く | `follow_ups` の `run` を実行し、`outputs` に意図しない差分が出ないか見る |

- MUST: 7 と 8 は、実行するコマンドの一覧を示して承認を得てから実行する。データを作り直すもの、時間のかかるものは、その旨を添える
- MUST: `cleanup` があれば、成否にかかわらず最後に実行する。`paths` や `when` の条件は、このテストでは無視して実行する
- MUST: 失敗したら、**設定の誤り**（コマンド名・パス）、**環境の不足**（コンテナ未起動・依存の未インストール）、**元からのコードの失敗** のどれかを切り分ける
  - 設定の誤りは、修正案を示して承認を得て直し、その項目だけをやり直す
  - 環境の不足は、必要な操作を案内する
  - 元からのコードの失敗は、このスキルでは直さない。Issue にすることを提案する
- MUST: テストで生まれた差分は元に戻してよいか確認する。書き込み前からあった変更には触れない
- NEVER: テストを通すために、検証コマンドを弱めたり、失敗する項目を黙って外したりする
- NEVER: 確認のために Issue や PR を実際に作る（ユーザーが頼んだ場合を除く）

### 6. 報告

```
セットアップ結果: 完了 / 一部未完了

| 確認 | 結果 | 補足 |
|------|------|------|
| 設定ファイル | 成功 | |
| verify.e2e | 未実施 | Docker が起動していない |

後で決める項目: <あれば>
```

- MUST: 失敗・未実施が 1 つでもあれば「一部未完了」とし、完了させるために必要な操作を書く
- 次の順で案内する
  1. `/commit` で設定をコミットする（`.claude/` と `skills-lock.json`。置いた場合は Issue テンプレートも）
  2. プロダクトドキュメントを使うが、まだ無い場合は `/products-doc-manage --init`
  3. 最初の機能を `/issue-create` で起票する
- 設定を後から変えるときは、`/issue-base-setup <項目>` か、ファイルの直接編集でよいことを伝える

---

## ルール

- MUST: 調べれば分かることを質問しない。質問は 1 つずつ行う
- MUST: 書き込み・コマンドの実行・GitHub への変更の前に、内容を示して承認を得る
- MUST: 実行していない確認を「成功」と書かない
- MUST: PJ 固有の内容は `.claude/issue-base.yml` か `.claude/issue-base/extensions/` に書く
- NEVER: 既存の設定値やコメントを、確認なしに変える・消す
- NEVER: コミットや push をこのスキルの中で行わない
