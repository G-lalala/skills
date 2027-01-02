---
name: pr-create
description: Pushes the current branch to origin and opens a pull request against the configured base branch, after checking base-branch drift and merge conflicts. Triggers when the user asks to push or open a PR, "push して PR 作って", "PR を出して", or invokes /pr-create.
---

# PR Create

現在のブランチを `origin` へ push し、ベースブランチ向けの Pull Request を作成するスキル。
push 前に **base がどれだけ進んだか** と **コンフリクトの有無** を判定し、取り込みが必要かどうかを機械的に決める。
対話・記述の言語は設定の `language`（既定 `ja`）に従う。

> **共通仕様**（このスキルの `references/` にある）
> - [`extensions.md`](references/extensions.md) — PJ ごとの拡張の読み込み（**設定の解決より前に必ず行う**）
> - [`config.md`](references/config.md) — 設定の読み込みと自動検出
> - [`testing.md`](references/testing.md) — 標準のテストルール（設定に `testing` があるときだけ）
> - [`app-check.md`](references/app-check.md) — 動作確認と録画の標準ルール（設定に `app_check` があるときだけ）
> - [`docs-targets.md`](references/docs-targets.md) — 更新するドキュメントの一覧
> - [`security-review.md`](references/security-review.md) — セキュリティレビューの行い方
> - [`impact.md`](references/impact.md) — 影響範囲と、安全の根拠の確かめ方
> - [`branch.md`](references/branch.md) — ブランチ命名規則・マージ済み判定・リカバリ手順
> - [`gh-conventions.md`](references/gh-conventions.md) — `gh` 操作・承認フロー・共通エラー
>
> これらが読めない場合は、インストールが壊れている。ユーザーにその旨を伝えたうえで、
> ベースブランチを `gh repo view --json defaultBranchRef` で検出し、承認を得てから push / PR 作成する最低限の手順で進める。
>
> 本文中の `<base>` はベースブランチを指す。手順 0 で解決する。

## 起動方法

- `/pr-create`
- `/pr-create <issue番号>` — 紐付ける Issue を指定する
- 「push して PR 作って」「PR を出して」など自然言語での依頼

---

## 事前準備

### 0. PJ 拡張の読み込みと設定の解決

`.claude/issue-base/extensions/common.md` と `.claude/issue-base/extensions/pr-create.md` があれば先に読み、`references/extensions.md` の優先順位に従う。

`references/config.md` に従い、このスキルが使う項目を解決する。

| 項目 | 用途 | 未設定時 |
|------|------|---------|
| `repo` | 対象リポジトリの表示 | `gh repo view --json nameWithOwner` で検出 |
| `base_branch` (`<base>`) | PR のベース | リポジトリのデフォルトブランチ |
| `merge_strategy` | 完了報告で案内するマージコマンド | `gh repo view` の `*MergeAllowed` から判定 |
| `verify.lint` / `.test` / `.build` | push 前の検証 | `package.json` / `Makefile` 等から検出し、実行前に確認を取る |
| `verify.integration` / `.e2e` / その他の任意の名前 | push 前の検証 | 自動検出しない。未設定なら実行しない |
| `gate` | 検証とレビューを通した記録を残し、push の前に確かめる | 記録しない |
| `testing` | push 前のテストルールの確認 | 確認しない |
| `app_check` | Issue に録画の台本があるとき、push 前に操作して録画する | 録画しない |
| `follow_ups` | PR 本文に転記するチェックリスト | 転記しない |
| `docs_index` / `docs_root` / `testing.doc` / `app_check.doc` / `diagrams.architecture` | ドキュメント更新の要否確認 | `references/docs-targets.md` の条件に当てはまらない対象は確認しない |

- MUST: base 追従は **merge**（`git merge origin/<base>`）で行う。push 済みブランチを rebase しない
- MUST: 解決した `<base>` と検証コマンドを、最初の判定結果と一緒にユーザーへ提示する

---

## base ブランチ追従の考え方

このスキルの判断基準。**「他ブランチがマージされた後、rebase せずにマージできるか」への答えは「原則できる」**。

### なぜ rebase が要らないのか

Git のマージは 3-way merge であり、「分岐点」「自分側」「相手側」の 3 点を比較する。
`<base>` に他ブランチのコミットが積まれても、**その変更と自分の変更が同じ箇所に触れていなければ、Git は自動でマージできる**。
GitHub の PR も同じ判定をしており、base が進んだだけでは `mergeable` は `false` にならない。

さらに `merge_strategy` が `squash` の場合、`<base>` の履歴は PR 単位で 1 コミットに潰れる。
「履歴を直線に保つために rebase する」という動機自体が存在しない。

### rebase / 取り込みが必要になるのは次の場合だけ

| ケース | 判定方法 | 対応 |
|--------|---------|------|
| 実コンフリクトがある | `git merge-tree --write-tree` で衝突検出 | **必須**: `git merge origin/<base>` で解消 |
| セマンティックコンフリクト | ビルド / テストが落ちる | **必須**: 取り込んでから修正 |
| ブランチ保護の "Require branches to be up to date" | PR 画面で "Update branch" が要求される | **必須**: 取り込む |
| 上記いずれでもない | — | **不要**: そのまま push / PR 作成してよい |

### セマンティックコンフリクトに注意

コンフリクトが無い ＝ **文法的にマージできる** だけで、**動く保証はない**。
例: `<base>` 側で関数のシグネチャが変わり、自分のブランチでその関数を呼んでいる場合、マージは成功するがビルドは落ちる。
そのため「コンフリクトなし」でも、`<base>` が進んでいれば **取り込んでテストを回すことを推奨** し、ユーザーに選択させる。

### なぜ rebase ではなく merge か

- push 済みブランチを rebase すると `--force-with-lease` が必要になる
- force push は PR のレビューコメントの紐付き先を失わせる
- 他の人がそのブランチを pull 済みだと壊れる
- `merge_strategy` が `squash` なら、取り込みのマージコミットは `<base>` の履歴に残らない

したがって **push 済みブランチに対して rebase / force push は行わない**。

---

## 実行フロー

**事前チェック → base 差分の判定 → 取り込み（必要な場合）→ push 前の検証 → セキュリティレビューの確認 → テストルールの確認 → バグ探し → 影響範囲の確認 → 動作確認と録画（台本がある場合） → push → PR 作成 → 報告** の順で動く。
**ユーザーの承認なしに `git push` と `gh pr create` を実行しない。**
既に PR があるブランチに push するときも、修正が小さくても、手順 1〜3.8 を同じように通す。PR の作成（手順 5・6）だけを省く。

### 1. 事前チェック

並列で以下を実行する。

```bash
git branch --show-current
git status --short
git log --oneline -10
git fetch origin <base>
```

続けて、現在のブランチが既にマージ済みでないかを確認する（判定方法は `references/branch.md`「マージ済み判定」）。

```bash
gh pr list --head <branch> --state all --json number,state,mergedAt
```

分岐条件:

| 状態 | 対応 |
|------|------|
| 現在のブランチが `<base>` | **push しない**。「`<base>` 上にいた場合のリカバリ」へ |
| 未コミットの変更がある | **勝手にコミットしない**。`/commit` の実行を案内し、このスキルは中断する。ただしユーザーが「未コミットのままでよい」と明示した場合のみ続行する |
| `origin/<base>..HEAD` が空（コミットが 1 つも無い） | PR にできる差分が無い旨を伝えて中断する |
| 現在のブランチが既に `<base>` へマージ済み | **push しない**。「マージ済みブランチにいた場合のリカバリ」へ |
| 上記いずれでもない | 次へ進む |

- MUST: ブランチの差分を `references/docs-targets.md`「対象の一覧」（拡張の「対象のドキュメント」を含む）と突き合わせ、更新が要る変更があるのに、その対象のドキュメントが変わっていない場合は、対象の名前を挙げて、先に `/products-doc-manage` を実行するかユーザーに確認する。当てはまらなければ聞かない

#### `<base>` 上にいた場合のリカバリ

このスキルに来た時点で `<base>` 上にいるのは **本来ありえない状態**（ブランチは実装着手前か `/commit` 時点で切られているはず）。事故として扱い、`references/branch.md`「`<base>` 上にコミットしてしまった場合のリカバリ」に従って復旧する。

- MUST: 再発防止として、実装着手前または `/commit` 時点でブランチを切る運用を案内する
- ブランチ名は `references/branch.md`「ブランチ命名規則」に従って提案し、承認を得てから作成する

#### マージ済みブランチにいた場合のリカバリ

役目を終えた（既に `<base>` へマージ済みの）ブランチにコミットを積み増した状態。
このまま PR を作ると、**squash 済みの古いコミットが差分に混ざる**。

`references/branch.md`「マージ済みブランチに積み増してしまった場合のリカバリ」に従う。

- SHOULD: 再発防止として、`/commit` 時点でマージ済み判定が入る運用を案内する
- NEVER: マージ済みブランチのまま push して PR を作成する

### 2. base 差分とコンフリクトの判定

```bash
# <base> がこのブランチの分岐点より先に進んだか
git log --oneline HEAD..origin/<base>

# コンフリクトの有無を、作業ツリーを汚さずに判定する
git merge-tree --write-tree HEAD origin/<base>
```

`git merge-tree --write-tree` は git 2.38 以降で使える。終了コードで判定する。

- 終了コード `0` → **コンフリクトなし**
- 終了コード `1` → **コンフリクトあり**（出力に `CONFLICT` 行と対象ファイルが並ぶ）

git 2.38 未満の場合はフォールバックする。

```bash
git merge --no-commit --no-ff origin/<base>; git merge --abort
```

判定結果に応じて分岐する。

#### A. `HEAD..origin/<base>` が空（`<base>` は進んでいない）

取り込みは不要。手順 3（push 前の検証）へ進む。

#### B. `<base>` は進んだが、コンフリクトなし

- ユーザーに次を提示する
  - `<base>` に積まれたコミット一覧（`git log --oneline HEAD..origin/<base>`）
  - 「コンフリクトは無いため、取り込まなくても GitHub 上でマージできます」
  - 「ただし `<base>` 側の変更と噛み合わずビルド／テストが落ちる可能性（セマンティックコンフリクト）があります」
- `AskUserQuestion` で選択させる
  - `<base> を取り込む（推奨）` — `git merge origin/<base>` して手順 3 へ
  - `取り込まずに push` — 手順 3 へ
- MUST: `<base>` 側の変更ファイルと自分のブランチの変更ファイルに **重なりがある** 場合は、「取り込む」を強く推奨する旨を添える
  ```bash
  comm -12 <(git diff --name-only HEAD...origin/<base> | sort) \
           <(git diff --name-only origin/<base>...HEAD | sort)
  ```

#### C. コンフリクトあり

- コンフリクトするファイル一覧をユーザーに提示する
- **取り込みは必須** である旨を伝え、承認を得てから `git merge origin/<base>` を実行する
- コンフリクト解消は次の方針で行う
  - MUST: 各コンフリクト箇所について、`<base>` 側 / 自ブランチ側それぞれの意図を読み取ってから解消案を作る
  - MUST: 解消案をユーザーに提示して承認を得る（機械的に片側を採用しない）
  - NEVER: `-X ours` / `-X theirs` で一括解消しない
  - NEVER: 内容を理解しないままコンフリクトマーカーを消さない
- 解消後 `git add <解消したファイル>` → `git commit`（マージコミットのメッセージは既定のままでよい）

### 3. push 前の検証

`<base>` を取り込んだかどうかに関係なく、**push の前に毎回** 実行する。
コマンドは手順 0 で解決した `verify` の各項目を、書かれた順に **すべて** 使う。
項目が `when` / `paths` などの条件を持つ場合は、`references/config.md`「検証コマンドの書き方」に従って対象かどうかを判定する。

- MUST: 実行するコマンドを **実行前にユーザーへ提示** して承認を得る（`references/config.md`「検証コマンドの検出」）
- MUST: 解決できた検証は、条件で対象外になったものを除いてすべて実行する。対象外にしたものは、理由とともに PR 本文と報告に書く
- `<base>` を取り込んだ場合は、この検証がセマンティックコンフリクトを拾う唯一の手段になる
- MUST: 1 つでも失敗したら **push も PR 作成もしない**。失敗した検証とその出力を報告し、修正するかユーザーに確認する
- MUST: 落ちた場合は原因を切り分けて報告する（自分の変更由来か、`<base>` 取り込み由来か）
- MUST: 検証コマンドが特定できない場合は「検証をスキップした」と明示して報告する。存在しないコマンドを推測で実行しない

#### 記録を残す（設定に `gate` があるときだけ）

記録はコミットの中身ごとに残る。コミットを足したら、手順 3 からやり直す。

- `gate.verify` があれば、検証を 1 つずつ実行する代わりにこれを実行する
- `gate.run` があれば、各検証をこれを通して実行する（例: `<gate.run> lint 'npm run lint'`）。コマンドは `verify` に書かれたとおりに渡し、`; echo` や `| tail` などを足さない（失敗が隠れることがある）。`cleanup` は通さず、これまでどおり後で実行する
- `when`・`paths` の条件で対象外にした検証は、`gate.skip` で理由と一緒に記録する（例: `<gate.skip> e2e 'paths に一致する変更なし'`）
- NEVER: 実行していない、または失敗した検証を、`gate.skip` や別のコマンドで記録して通す

### 3.4. セキュリティレビューの確認

これから push するコミット（`git log --oneline origin/<base>..HEAD`）が、すべてセキュリティレビューを通っているか確かめる。

通っていると言えるのは、**このセッションの中で**、`/commit` のレビューか、この手順のレビューを通したことを会話で確かめられるコミットだけ。設定に `gate.check` があれば、実行して「セキュリティレビュー」が不足に出ないことも証拠になる。それ以外が 1 つでもあれば、`references/security-review.md` の手順で **ブランチの差分全体**（`origin/<base>...HEAD`）をレビューする。次の場合が当てはまる。

- `/commit` を使わずに作ったコミットがある
- 別のセッションや人が作ったコミットがあり、レビューしたか分からない
- 手順 2 で `<base>` を取り込んだ

| 結果 | 対応 |
|------|------|
| 問題なし | 設定に `gate.review` があれば実行して記録し、次へ進む |
| 問題がある | **push しない**。記録もしない。指摘の全文を示し、直すかをユーザーに確認する。直したら `/commit` を案内し、手順 3 からやり直す |
| 実行できなかった | **push しない**。「未実施（理由）」と示し、どうするかをユーザーに確認する |

- MUST: コミットメッセージや PR 本文に「レビュー済み」と書いてあることを、レビューを通した証拠にしない

### 3.5. テストルールの確認

設定に `testing` があるときだけ、`references/testing.md`「`/pr-create` での扱い」に従って差分を確かめる。
`must` の違反があれば push しない。

### 3.6. バグ探し

ブランチの差分に、動作が変わるファイル（コード・設定・SQL・依存の版など）があるときに行う。無ければ「対象外（理由）」とする。
Issue 番号は手順 5 と同じ方法で決め、推測した場合はここで確認する。

`/bug-hunt <issue番号>` の手順で、別のエージェントにこの変更の不具合を探させる。範囲・意図・用意のコマンドは、手順 3 の検証コマンドと一緒に示し、まとめて承認を得る。ユーザーが不要と答えたら行わず、「未実施（ユーザーの判断）」と書く。

| 結果 | 対応 |
|------|------|
| 不具合なし・対象外 | 次へ進む |
| この変更で生まれた不具合がある | **push しない**。指摘を示し、直すか、このまま進めるかをユーザーに選んでもらう。このまま進める場合は、PR 本文の `## レビュー観点` に残す |
| 前からあった不具合だけがある | 止めない。報告し、`/issue-create` での起票を提案する |
| 環境や道具の都合で行えなかった | 「未実施（理由）」として PR 本文と報告に書き、次へ進む。「不具合なし」と書かない |

- MUST: 直した場合は `/commit` を案内し、手順 3 の検証からやり直す。バグ探しは `/bug-hunt`「直した後にもう一度行う場合」に従う

### 3.7. 影響範囲の確認

`references/impact.md` に従い、変更が差分の外に与える影響を調べ、安全だと言える根拠を 1 つか 2 つ確かめる。
**変更の大きさでは省かない。** 差分の外に影響しなければ、1 行で終わる。

| 結果 | 対応 |
|------|------|
| 対象外・影響なし・根拠を確かめられた | 次へ進む |
| この変更で差分の外が壊れると分かった（特定の入力でだけ壊れ、それが起きないと確かめられない場合も含む） | **push しない**。壊れる場所・条件・出力を示し、直すか、このまま進めるかをユーザーに選んでもらう。このまま進める場合は、PR 本文の `## レビュー観点` に残す |
| 壊れるかどうかを確かめられなかった | 「未確認（理由）」として PR 本文と報告に書き、次へ進む |

- MUST: 直した場合は `/commit` を案内し、手順 3 の検証からやり直す
- MUST: 既に PR があるブランチでは、確かめた結果が PR 本文の `## 影響範囲` と違えば、push の後にその部分を更新する。欄が無ければ `## 動作確認` の前に足す（更新の作法は `references/gh-conventions.md`「本文の更新は全文置換」）

### 3.8. 動作確認と録画

設定に `app_check` があり、`video` が `false` でなく、紐づく Issue に「録画の台本」があるときだけ行う。**台本が無ければ録画せず、次へ進む。**
Issue 番号は手順 3.6 と同じものを使う。まだ決めていなければ、手順 5 と同じ方法で決めて確認する。

`/app-check <issue番号>` の手順で、台本どおりに操作して録画する。起動・データの用意・片付けのコマンドは、手順 3 の検証コマンドと一緒に示し、まとめて承認を得る。

| 結果 | 対応 |
|------|------|
| 確認できた | 次へ進む |
| アプリが台本の結果にならない | **push しない**。手順 3 の検証の失敗と同じように、原因を切り分けて報告する |
| 環境や道具の都合で録画できなかった | 「未確認（理由）」として PR 本文と報告に書き、次へ進む。録画できたことにしない |

- MUST: 録画するのは、これから push する版にする。録画した後にコードを直したら録り直す
- MUST: 手順が古いと分かり `/products-doc-manage app_check` で直した場合は、`/commit` を案内してから push する。ドキュメントだけの変更なら録り直さない

### 4. push

設定に `gate.check` があれば先に実行し、記録がそろっていることを確かめる。git フックが無効な環境でも、ここで気づける。
足りないと出たら、その検証かレビューを行う。ユーザーの判断で行わずに進める場合は、記録を作らず、ユーザー自身に push してもらう（人の push は止まらない）。

```bash
git push -u origin HEAD
```

- MUST: push 前にユーザーの承認を得る
- MUST: `-u origin HEAD` を使い、ブランチ名をハードコードしない
- push が `non-fast-forward` で拒否された場合（同じブランチに他から push がある）
  - `git fetch origin` → `git merge origin/<現在のブランチ>` で取り込む
  - NEVER: `--force` / `--force-with-lease` で押し切らない。必ずユーザーに状況を報告して指示を仰ぐ
- NEVER: `<base>` に直接 push しない
- NEVER: `--no-verify` でフックをスキップしない

### 5. PR 本文の作成

PR 本文を **スクラッチパッド配下の一時ファイル** に書き出す。

```markdown
## 概要

<この PR で何が変わるかを 2〜3 行で>

## 関連 Issue

Closes #<番号>

## やったこと

- <変更点を箇条書きで。Issue の task-plan のフェーズ単位にまとめる>

## やっていないこと / スコープ外

- <意図的に対応しなかったこと。無ければ「該当なし」>

## 影響範囲

- <手順 3.7 の結果。`references/impact.md`「PR に書く」の形で書く。影響なし・対象外でも、理由を 1 行で書く。拡張でこの手順を省く PJ では、見出しごと消す>

## 動作確認

- [ ] `<verify の各コマンド>` パス（1 項目 1 行。条件で対象外なら「対象外（理由）」と書く）
- [ ] セキュリティレビュー: <問題なし。`/commit` で行ったか、ブランチ全体を見たか。ユーザーの判断で行わずに進めた場合は「未実施（理由）」と書き、未チェックのまま残す>
- [ ] テストルール: 必須をすべて満たす（`testing` があるときだけ。満たしていない推奨と、引き下げているルールを書く）
- [ ] バグ探し: <採用した件数と扱い、外した件数。行わなかった場合は「対象外 / 未実施（理由）」と書き、未実施なら未チェックのまま残す>
- [ ] <Issue の task-plan「手動確認手順」に沿った確認結果>
- [ ] <録画の台本があるときだけ: 見せた操作と結果、動画を見られる場所。録画できなければ「未確認（理由）」と書き、未チェックのまま残す>
- [ ] <不具合の修正のときだけ: 直す前に失敗し、直した後に成功した確認と、その出力（Issue の `# bug-fix で記載`「確認」から転記）>

## レビュー観点

- <特に見てほしい箇所、判断に迷った箇所>

## 備考

- <`follow_ups` または CLAUDE.md の追従ルールに該当する変更を含む場合は、そのチェックリストを転記する>
```

- MUST: 本文は一時ファイルに書き出し、`--body-file` で渡す。ヒアドキュメントは Markdown のバッククォートやテーブルが壊れやすい
- MUST: `## やったこと` は `git log --oneline origin/<base>..HEAD` と `git diff --stat origin/<base>...HEAD` の実際の差分から書く。Issue の計画をそのまま写さない
- MUST: Issue 番号が特定できる場合は `Closes #<番号>` を必ず入れる
  - 例外: 不具合を直さず、原因を調べるためのログなどを足しただけの PR では `Refs #<番号>` とし、Issue を閉じない
  - 起動時の引数 → ブランチ名の数字 → コミットメッセージ内の `#<番号>` の順で推測し、**推測した場合は必ずユーザーに確認する**
- MUST: 設定の `follow_ups`（`references/follow-ups.md`）か、リポジトリの `CLAUDE.md` に「ある変更をしたら別ファイルも追従させる」類のルールがあり、該当する変更が含まれる場合、そのチェックリストを `## 備考` に転記する
- MUST: `## 動作確認` のチェックは、**実際に実行して通ったものだけ** をチェック済みにする。未実施は未チェックのまま残す。検証コマンドが特定できなかった場合は該当行を削除する
- MUST: 動画の場所に、自分の PC の中のパスを書かない。公開リポジトリでは、動画を PR に載せてよいかをユーザーに確認する
- NEVER: 実行していないテストを「パス」と書かない

### 6. PR 作成

```bash
gh pr create \
  --base <base> \
  --head "$(git branch --show-current)" \
  --title "<タイトル>" \
  --body-file <一時ファイル> \
  --draft
```

作成前に `AskUserQuestion` で確認する。

- `header`: `PR 作成`
- `question`: `この内容で PR を作成しますか？`
- `options`:
  - `Draft で作成（推奨）` — `--draft` 付き。CI を通してから Ready にする
  - `Ready で作成` — `--draft` なし
  - `本文を修正` — 修正して再提示
  - `中止` — PR を作成せず終了（push 済みならその旨を伝える）

タイトルのルール:

- MUST: Conventional Commits の `<type>(<scope>): <subject>` 形式
- MUST: 70 文字以内
- MUST: 言語は直近の `git log` のスタイルに合わせる
- 例: `feat(leads): CSV インポートに対応`

### 7. 結果の報告

- 作成した PR の URL を提示する
- 以下を要約して伝える
  - base（`<base>`）との差分コミット数
  - `<base>` を取り込んだかどうか、その理由
  - 実行した検証とその結果（実行しなかった場合はその旨）
  - セキュリティレビューの結果（`/commit` で済んでいたか、ここでブランチ全体を見たか）
  - バグ探しの結果（採用した指摘と扱い、外した指摘の件数と理由。行わなかった場合はその理由）
  - 影響範囲の確認の結果（安全の根拠と、確かめた段階。未確認があれば、マージ前の確かめ方も）
  - 録画した場合は、動画と、見てほしいところ（渡し方は `app_check.video.share` に従う）。できなかった場合は「未確認」と理由
  - Draft か Ready か
- MUST: 設定の `merge_strategy` に応じたマージコマンドを案内する
  ```bash
  # merge_strategy: squash の場合
  gh pr merge <PR番号> --squash --delete-branch
  ```
  `merge` なら `--merge`、`rebase` なら `--rebase` に読み替える
- NEVER: このスキルの中で `gh pr merge` を実行しない（マージはユーザーの判断）
- SHOULD: Draft の場合、CI が通ったら `gh pr ready <PR番号>` で Ready にする流れを案内する

---

## ブランチ命名規則

`references/branch.md`「ブランチ命名規則」に従う（`/commit` `/task-plan` と共通）。

---

## エラー対応

共通のエラー対応は `references/gh-conventions.md` を参照する。このスキル固有のものは以下。

| 事象 | 対処 |
|------|------|
| 現在のブランチが `<base>`（コミット無し） | ブランチ名を提案し、承認を得てから `git switch -c` する。承認が無ければ中断 |
| 現在のブランチが `<base>`（コミット済み） | `git switch -c <branch>` → `git branch -f <base> origin/<base>` をセットで提示し、承認を得てから実行する |
| ローカル `<base>` に移したくないコミットが混ざっている | 自動で巻き戻さず、コミット一覧を提示してユーザーの判断を仰ぐ |
| 未コミットの変更がある | `/commit` を案内して中断する |
| `origin/<base>..HEAD` が空 | PR にする差分が無い旨を伝えて中断する |
| 現在のブランチが既にマージ済み（PR が `MERGED`） | `git switch -c <branch> origin/<base>` → 今回のコミットだけ `git cherry-pick` を提示し、承認を得てから実行する |
| `git branch --merged` にマージ済みブランチが出てこない | squash / rebase 運用では正常。PR の状態か `git diff origin/<base> HEAD` で判定する |
| `git merge-tree` が使えない（git < 2.38） | `git merge --no-commit --no-ff origin/<base>` → `git merge --abort` で判定する |
| push が non-fast-forward で拒否 | `git fetch origin` → `git merge origin/<現在のブランチ>` で取り込む。force push はしない |
| 同じブランチの PR が既に存在する | `gh pr view` で既存 PR を提示し、新規作成ではなく push のみで更新される旨を伝える。手順 1〜3.8 は省かない |
| 検証コマンドが特定できない | 検証をスキップし、その旨を PR 本文と報告に明記する。存在しないコマンドを推測で実行しない |
| push 前の検証が落ちる | 自分の変更由来か `<base>` 取り込み由来かを切り分けて報告し、push せず指示を仰ぐ |
| コンフリクト解消の判断がつかない | 解消せず `git merge --abort` し、コンフリクト箇所をユーザーに提示して判断を仰ぐ |
| PR 作成後に base を取り込みたくなった | `git merge origin/<base>` → 手順 3〜3.8 → push。PR は自動で更新される（再作成不要） |

---

## ルール

- MUST: 対象リポジトリ・ベースブランチ・マージ戦略・検証コマンドは **設定または自動検出** で決める（`references/config.md`）
- MUST: push と `gh pr create` の前に、必ずユーザーの承認を得る
- MUST: push 前に `git fetch origin <base>` して base 差分を判定する
- MUST: コンフリクトがある場合のみ取り込みを必須とし、無い場合は取り込みの要否をユーザーに選ばせる
- MUST: 設定された検証（`verify`）を実行し、すべて通ってから push する
- MUST: push するコミットがすべてセキュリティレビューを通っていることを確かめる。確かめられなければ、差分全体をレビューしてから push する
- MUST: 設定に `testing` があれば、`must` のルールを満たしてから push する（`references/testing.md`）
- MUST: 動作が変わる変更では、push の前に `/bug-hunt` を行う。この変更で生まれた不具合があれば、ユーザーの判断を得るまで push しない
- MUST: 動作が変わる変更では、大きさに関係なく、push の前に差分の外への影響を確かめる。この変更で壊れるものがあれば、ユーザーの判断を得るまで push しない（`references/impact.md`）
- MUST: Issue に録画の台本があれば、push の前に操作して録画する。無ければ録画しない（`references/app-check.md`）
- MUST: base の取り込みは `git merge` で行う
- MUST: PR 本文は一時ファイルに書き出して `--body-file` で渡す
- MUST: PR タイトルは Conventional Commits 形式・70 文字以内
- MUST: 完了報告で PR の URL と、設定のマージ戦略に応じたマージコマンドを提示する
- SHOULD: 既定は Draft で作成し、CI 通過後に Ready にする
- SHOULD: Issue との紐付け（`Closes #<番号>`）を入れる
- NEVER: push 済みブランチを rebase しない
- NEVER: `--force` / `--force-with-lease` で push しない
- NEVER: リポジトリ名・ブランチ名・検証コマンドをスキル本文にハードコードしない
- MUST: `<base>` 上で起動された場合は事故として扱い、リカバリ手順で復旧してから続行する
- NEVER: `<base>` に直接コミット・push しない
- NEVER: ユーザーの承認なしに `git branch -f` でローカルブランチを巻き戻さない
- NEVER: `--no-verify` でフックをスキップしない
- NEVER: このスキルの中でコミットを作らない（コンフリクト解消のマージコミットを除く）。通常のコミットは `/commit` の担当
- NEVER: `gh pr merge` を実行しない
- NEVER: 実行していない検証を「実施済み」として PR 本文に書かない
- NEVER: Co-Authored-By: Claude などの署名を PR 本文に付けない
