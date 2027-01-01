---
name: products-doc-manage
description: Keeps every in-repo document in sync with the code after implementation - product specs (index, domain specs, ADRs, glossary, operations), the testing and app run guides, and the README - by reading the issues and PRs behind uncommitted work and unpushed commits. Run before committing or before pushing, depending on the project config. Triggers when the user asks to update the docs, "ドキュメントを更新して", "仕様書を反映して", "READMEを直して", "起動手順を更新して", "コミット前に反映して", "push 前に反映して", or invokes /products-doc-manage.
---

# Products Document Manager

このプロダクトの **最新仕様と手順をリポジトリ内に常に保つ** ためのスキル。
実装した後のドキュメントの更新は、仕様も、テスト・動かし方・README の手順も、すべてこのスキルが受け持つ。
実装した内容そのものだけでなく、**コードに現れない業務背景・判断理由** と、**どの Issue / PR で反映されたか** を残すことを目的とする。
情報源はコード差分と、それに紐づく **GitHub Issue / PR**（本文・コメント・レビュー議論）。
対話・記述の言語は設定の `language`（既定 `ja`）に従う。

> **共通仕様**（このスキルの `references/` にある）
> - [`extensions.md`](references/extensions.md) — PJ ごとの拡張の読み込み（**設定の解決より前に必ず行う**）
> - [`config.md`](references/config.md) — 設定の読み込みと自動検出
> - [`docs-targets.md`](references/docs-targets.md) — 更新するドキュメントの一覧と、手順のドキュメントの直し方
> - [`gh-conventions.md`](references/gh-conventions.md) — `gh` 操作・承認フロー・共通エラー
> - [`issue-sections.md`](references/issue-sections.md) — Issue 本文のセクション契約（情報源の読み分けに使う）
>
> これらが読めない場合は、インストールが壊れている。ユーザーにその旨を伝えたうえで、
> ドキュメント配置を `docs/products.md` 既定として進める。
>
> 本文中の `<docs_index>` / `<docs_root>` はドキュメントのパスを指す。手順 0 で解決する。

## 起動方法

- `/products-doc-manage`
  未コミットの変更と未 push のコミットを対象に、紐づく Issue / PR を読み取ってドキュメントへ反映する。
  実行する時点は設定の `docs_timing` で決まる（`before_push` = push 前・既定 / `before_commit` = コミット前）。
- `/products-doc-manage <issue番号 or PR番号>`
  対象を明示して反映する。マージ済み PR の取りこぼしを後から埋める場合に使う。
- `/products-doc-manage <app_check | testing | readme>`
  そのドキュメントだけを、今の差分と、今のセッションで確かめた結果に合わせて直す。索引が無くても使える。
- `/products-doc-manage --init`
  プロダクトドキュメント一式の雛形を作成する（初回のみ）。
- `/products-doc-manage --audit`
  書き込みは行わず、未反映の Issue / PR と、ドキュメントとコードの乖離のみを報告する。
- 「ドキュメントを更新して」「仕様を反映して」など自然言語での依頼

---

## ドキュメント構成

更新する対象の全体は `references/docs-targets.md`「対象の一覧」にある。ここでは、このスキルが雛形から作るプロダクトドキュメントの構成を示す。

1 ファイルに集約せず、**変更頻度と読み手が違うもの** を分けて管理する。

```
<docs_index>               # 索引。プロダクト概要・ドメイン一覧・Issue 反映履歴のみ
<docs_root>/
  domains/
    <domain>.md            # ドメインごとの最新仕様（EARS）＋業務背景＋トレーサビリティ
  decisions/
    NNNN-<slug>.md         # ADR。なぜその判断をしたか（コードに現れない意思決定）
  glossary.md              # 業務用語集
  operations.md            # 運用手順・環境・定期作業など、仕様ではない実務情報
```

既定は `<docs_index>` = `docs/products.md`、`<docs_root>` = `docs/products`。設定の `docs_index` / `docs_root` で変更できる。

- 索引の 1 ファイルだけを浅い場所に置き、実体は `<docs_root>/` 配下にまとめる
- 索引から見た相対パスは `<docs_root の basename>/domains/...` `<docs_root の basename>/decisions/...` になる

| ファイル | 役割 | 更新頻度 | 主な読み手 |
|---------|------|---------|-----------|
| `<docs_index>` | 全体像への入口と反映履歴。**詳細は書かない** | 毎回 | 新規参加者・全員 |
| `<docs_root>/domains/*.md` | 「今どう動くか」の正。過去の経緯は書かない | 該当ドメイン変更時 | 開発者・業務担当 |
| `<docs_root>/decisions/*.md` | 「なぜそうしたか」。**追記のみ、書き換えない** | 判断が発生した時 | 将来の実装者 |
| `<docs_root>/glossary.md` | 業務用語とコード上の名前の対応 | 新用語が出た時 | 全員 |
| `<docs_root>/operations.md` | 手順・環境・運用 | 運用変更時 | 運用担当 |

- MUST: ドメインは **業務のまとまり** で切る（例: `employee-management`, `attendance`, `payroll`）。技術レイヤー（`api`, `frontend`）で切らない
- MUST: 1 ドメインファイルが読み通せない量（目安 500 行）になったらサブドメインに分割し、索引のドメイン一覧を更新する
- MUST: ドメイン仕様は **常に現在形**。「以前は〜だった」は書かず、経緯は ADR と更新履歴に置く
- NEVER: 同じ事実を複数ファイルに書かない。詳細は 1 箇所に置き、他からはリンクする

---

## 実行フロー

**対象の特定 → 情報収集 → 反映案の提示 → 承認 → 書き込み** の順で動く。**ユーザーの承認なしにドキュメントを書き換えない。**

### 0. PJ 拡張の読み込みと設定の解決

`.claude/issue-base/extensions/common.md` と `.claude/issue-base/extensions/products-doc-manage.md` があれば先に読み、`references/extensions.md` の優先順位に従う。

`references/config.md` に従い、このスキルが使う項目を解決する。

| 項目 | 用途 | 未設定時 |
|------|------|---------|
| `repo` | 対象リポジトリ | `gh repo view --json nameWithOwner` で検出 |
| `docs_index` / `docs_root` | ドキュメントの配置 | 既定 `docs/products.md` / `docs/products`。存在しなければ `--init` を提案し（対象を指定して呼ばれたときは提案しない）、断られたらプロダクトの仕様を除いて続ける |
| `base_branch` | `@{u}` が解決できない場合の代替基準 | リポジトリのデフォルトブランチ |
| `docs_timing` | 主な対象と、反映後のコミットの案内 | `before_push` |
| `diagrams.architecture` | アーキテクチャ図の維持 | 図の維持を行わない |
| `testing.doc` / `app_check.doc` | テストと動かし方のドキュメントの更新 | そのドキュメントを対象にしない |

### 1. 対象の特定

```bash
git status --short                    # 未コミットの変更
git diff HEAD --stat                  # 未コミットの差分
git log @{u}..HEAD --oneline          # 未 push のコミット
git diff @{u}...HEAD --stat           # 変更ファイル
git branch --show-current
```

- MUST: `docs_timing: before_commit` では **未コミットの変更を第一の対象** とする。`before_push` では未 push のコミットを第一の対象とする
- 未コミットの変更と未 push のコミットの両方がある場合は、合わせて 1 つの反映対象として扱う
- どちらも無い場合は、直近のコミット範囲を確認してユーザーに対象を尋ねる。ドキュメントを指定して呼ばれ、今のセッションで `/app-check` などが見つけた古い手順を直すだけなら、差分が無くても進めてよい
- ブランチ名・コミットメッセージ・PR 本文から Issue 番号（`#12`）を抽出する
- 引数で Issue / PR 番号が渡された場合はそれを対象にする
- SHOULD: `<docs_index>` の「反映履歴」と突き合わせ、**未反映の Issue / PR** を検出する

### 2. 情報収集

```bash
gh issue view <番号> --json number,title,body,url,labels,comments
gh pr view <番号> --json number,title,body,url,commits,files,comments,reviews
gh pr list --search "<コミットSHA>" --state all --json number,title,url
```

読み取る対象と、そこから拾うもの:

| 情報源 | 拾うもの |
|--------|---------|
| Issue の `## 概要` / `## 背景・課題` | **なぜこの機能があるのか**（業務背景）→ ドメイン仕様の「業務背景」/ ADR |
| Issue の `# bug-fix で記載` 配下 | 原因と修正 → 仕様の記述が実際と違っていた場合だけ「仕様」を直す。制約が分かった場合は「制約・非機能」 |
| Issue の `# spec-analyze で記載` 配下 | EARS 仕様・入出力・AC → ドメイン仕様の「仕様」 |
| Issue の `# task-plan で記載` 配下（技術的決定事項・リスク） | 技術判断とその理由 → ADR |
| Issue / PR のコメント・レビュー議論 | **却下された案・トレードオフ・運用上の制約** → ADR |
| コード差分 | 実際に何が実装されたか（仕様との差分検出） |

セクションの意味は `references/issue-sections.md` を参照する。
`issue-base` のスキル群で起票されていない Issue（セクションが無い）の場合は、本文全体とコメントから同じ観点を拾う。

- MUST: Issue 本文だけでなく **コメント欄も読む**。業務背景や「なぜこうしなかったか」はコメントに落ちていることが多い
- MUST: Issue に書かれた仕様と実際のコード差分が食い違う場合、**コードを正として** 記載し、食い違いをユーザーに報告する
- SHOULD: 読み取り対象が多い場合は、まず変更ファイルからドメインを絞り込む
- NEVER: Issue / PR / コードのいずれにも根拠が無い内容を書かない（推測で仕様を作らない）。手順のドキュメントでは、今回実際に動かして確かめた結果も根拠にしてよい

### 3. 反映先の判定

`references/docs-targets.md`「対象の一覧」と拡張の「対象のドキュメント」を、差分と突き合わせ、**対象ごとに「更新する / 変更なし」を決める**。引数で対象が指定されていれば、それだけを判定する。

テスト・動かし方・README・運用手順は、同じファイルの「手順のドキュメントの直し方」に従って古くなった箇所を探す。

プロダクトの仕様は次のとおり決める。

- `<docs_index>` の「ドメイン一覧」の **対象パス** 列と変更ファイルを突き合わせ、更新すべきドメインを決める
- 既存ドメインに当てはまらない場合は、新規ドメインの追加をユーザーに提案してから作成する
- 設定に `diagrams.architecture` がある場合は、`references/architecture-diagram.md` に従って図を作り直すか判定する
- 業務背景・判断理由のうち、**後から「なぜ」を問われる類のもの** は ADR に切り出す

ADR に切り出す基準（1 つでも当てはまれば ADR を作る）:

- 複数案があり、片方を選んだ理由がコードから読み取れない
- 業務ルール・法令・取引先都合など、外部要因で仕様が決まっている
- 意図的に「やらない」と決めたことがある
- 後から見て不自然に見えるが、意図があって残している実装がある

### 4. 反映案の提示と確認

- MUST: 更新するファイルと差分の要約を提示し、「この内容で反映しますか？」と確認する。更新しない対象は「変更なし: README, テスト」のように 1 行で添える
- MUST: 新規 ADR を作る場合は、その全文をプレビューする
- MUST: コードと Issue の食い違い、根拠が薄い箇所は **反映前に** 指摘する
- 修正依頼があれば反映して再提示する

### 5. 書き込みと報告

1. 各ドメインファイル・ADR・用語集と、手順 3 で「更新する」とした手順のドキュメントを更新する
2. 索引がある場合は、`<docs_index>` の「ドメイン一覧」「反映履歴」「最終更新」を更新する。反映先には README なども書く。Issue / PR に紐づかない、古い手順の修正だけなら、索引は変えない
3. 更新したファイル一覧と、ADR に記録した判断、実際に動かしていない手順を要約して報告する

- MUST: 更新日は `git log -1 --format=%ad --date=short` など **リポジトリ上の日付** から取得する（推測で日付を書かない）
- MUST: コミットは作らず、変更をワークツリーに残して `/commit` を案内する。`docs_timing: before_commit` では **実装と同じコミットに含める** よう伝える
- SHOULD: 反映漏れの Issue / PR が残っている場合は、番号を挙げて報告する

---

## 各ファイルの構造

### `<docs_index>`（索引）

```markdown
# {プロダクト名}

> 最終更新: YYYY-MM-DD

## プロダクト概要

[何を解決するシステムか。2-4 文]

## 全体構成

[主要な構成要素と関係を 1 段落、または mermaid で]

## ドメイン一覧

| ドメイン | 概要 | 仕様書 | 対象パス |
|---------|------|--------|---------|
| 従業員管理 | 従業員情報の登録・更新 | [employee-management](products/domains/employee-management.md) | `app/employees/**`, `db/employees*` |

## 意思決定記録 (ADR)

| No. | タイトル | 状態 | 関連 |
|-----|---------|------|------|
| 0001 | [ワークフロー承認を 2 段階にする](products/decisions/0001-two-step-approval.md) | 採用 | #12 |

## 反映履歴

| 日付 | Issue | PR | 反映内容 | 反映先 |
|------|-------|----|---------|--------|
| 2026-08-02 | [#12](https://github.com/<owner>/<repo>/issues/12) | [#15](https://github.com/<owner>/<repo>/pull/15) | 従業員一覧に部署フィルタを追加 | employee-management |

## 未実装・保留

| 項目 | Issue | 状態 |
|------|-------|------|
| [項目名] | #NN | 仕様確定待ち |

## ドキュメント運用

- 仕様の詳細は `<docs_root>/domains/` を参照する
- 判断の経緯は `<docs_root>/decisions/` を参照する
- 更新は `/products-doc-manage` で行い、<`docs_timing` に応じて「コミット前」または「push 前」> に実行する
```

- MUST: 索引には **リンクと 1 行要約以上のことを書かない**。肥大化させない
- MUST: 反映履歴は新しいものを上に積む
- MUST: 反映履歴の Issue / PR リンクは、解決した `repo` から組み立てる（`gh issue view --json url` の値を使うのが確実）
- SHOULD: 反映履歴が 50 行を超えたら、古い行を `<docs_root>/history-archive.md` に退避する

### `<docs_root>/domains/{domain}.md`（ドメイン仕様）

```markdown
# {ドメイン名}

> 最終更新: YYYY-MM-DD ｜ 対象パス: `app/xxx/**`

## このドメインが担うこと

[責務を 2-3 文。やらないことも書く]

## 業務背景

<!-- コードからは読み取れない、業務上の前提・制約・慣習。ここが本ドキュメントの主目的 -->

- [なぜこの業務フローなのか、現場の運用上の理由]
- 関連 ADR: [0001](../decisions/0001-xxx.md)

## 用語

| 用語 | 意味 | コード上の名前 |
|------|------|---------------|
| [業務用語] | [意味] | `EmployeeStatus` |

## 仕様 (EARS 記法)

### 基本動作

- The system shall [動作]. `#12`

### イベント駆動

- **When** [トリガー], **the system shall** [動作]. `#12`

### 状態駆動

- **While** [状態], **the system shall** [動作]. `#18`

### エラー処理

- **If** [エラー条件], **then the system shall** [対処動作]. `#18`

### オプション機能

- **Where** [条件], **the system shall** [動作]. `#20`

## データモデル

| 項目 | 型 | 必須 | 説明 |
|------|-----|------|------|
| [項目名] | [型] | Yes | [説明。業務上の制約があれば書く] |

## 他ドメインとの連携

| 連携先 | 連携内容 |
|--------|---------|
| [ドメイン] | [どこで、何を渡すか] |

## 主要ファイル

| ファイル | 役割 |
|---------|------|
| `path/to/file.ts` | [役割] |

## 制約・非機能

- [性能・権限・法令など]

## 未対応・既知の制限

- [ ] [項目] `#NN`

## 更新履歴

| 日付 | Issue | PR | 変更内容 |
|------|-------|----|---------|
| 2026-08-02 | #12 | #15 | 部署フィルタを追加 |
```

- MUST: **仕様の各行末に、それを導入・変更した Issue 番号を `` `#12` `` 形式で付ける**。これがシステム仕様 → Issue のトレーサビリティになる
- MUST: 仕様行を変更した場合は Issue 番号を最新のものに **追記** する（`` `#12` `#18` ``）。古い番号を消さない
- MUST: 「業務背景」は必ず埋める。Issue に情報が無ければユーザーに 1 つずつ質問して補う
- SHOULD: 「主要ファイル」は入口となるファイルに絞る（全ファイルを列挙しない）

### `<docs_root>/decisions/NNNN-{slug}.md`（ADR）

```markdown
# ADR-NNNN: {判断の要約}

| 項目 | 内容 |
|------|------|
| 状態 | 採用 / 却下 / 置換（[ADR-NNNN](NNNN-xxx.md) により） |
| 決定日 | YYYY-MM-DD |
| 関連 | #12, PR #15, [employee-management](../domains/employee-management.md) |

## 背景

[どういう状況で、何を決める必要があったか]

## 検討した案

| 案 | 内容 | 採否 | 理由 |
|----|------|------|------|
| A | [内容] | 採用 | [理由] |
| B | [内容] | 却下 | [却下理由。ここが将来の再検討時に効く] |

## 決定

[何をどう決めたか]

## 影響

- [この決定によって受け入れた制約・トレードオフ]

## 見直しの条件

- [どうなったら再検討すべきか]
```

- MUST: 番号は 4 桁ゼロ埋めの連番。既存の最大番号 + 1
- MUST: **既存 ADR は書き換えない**。判断が変わった場合は新しい ADR を作り、古い方の「状態」を `置換` に変えて新 ADR へリンクする
- MUST: 「却下した案とその理由」を必ず書く。ADR の価値の大半はここにある

### `<docs_root>/glossary.md`（用語集）

```markdown
# 用語集

| 用語 | 読み | 意味 | コード上の名前 | 関連ドメイン |
|------|------|------|---------------|-------------|
| [業務用語] | [よみ] | [意味] | `SomeModel` | [従業員管理](domains/employee-management.md) |
```

- MUST: 業務用語とコード上の識別子がずれている場合は必ず登録する
- SHOULD: Issue / PR で初出の業務用語が出たら追加する

---

## --init の動作

以下を作成する。既存ファイルは上書きしない。

1. `<docs_index>`（上記テンプレート。ドメイン一覧・反映履歴は空）
2. `<docs_root>/domains/.gitkeep`
3. `<docs_root>/decisions/.gitkeep`
4. `<docs_root>/glossary.md`（見出しとテーブルヘッダのみ）
5. `<docs_root>/operations.md`（見出しのみ）

- MUST: 作成前に配置先（`<docs_index>` / `<docs_root>`）をユーザーに提示して承認を得る
- MUST: 作成後、既存コードを調査して初期ドメイン分割案を提示し、ユーザーの承認を得てからドメインファイルを作成する
- SHOULD: 既定と異なる配置を選んだ場合、`.claude/issue-base.yml` の `docs_index` / `docs_root` への保存を提案する

## --audit の動作

書き込みを行わず、以下のみ報告する。プロダクトの索引が無ければ、手順のドキュメントだけを調べる。

- `<docs_index>` の反映履歴に無い、マージ済み PR / クローズ済み Issue
- ドメイン仕様に記載があるが、対象パスにコードが存在しない項目
- コードに存在するが、どのドメイン仕様にも記載が無い機能（対象パス外のディレクトリ）
- Issue 番号が付いていない仕様行
- 「業務背景」が空のドメインファイル
- 設定に `diagrams.architecture` がある場合は、`references/architecture-diagram.md`「`--audit` で見ること」
- README・テスト・動かし方・運用手順のうち、次に当てはまる箇所
  - 書かれたコマンド（`package.json` の scripts・`Makefile` のターゲットなど）・パス・環境変数・リンク先が、リポジトリに無い
  - 雛形の `<...>` が埋まらずに残っている
  - 同じ手順が複数のドキュメントに書き写されている

---

## エラー対応

共通のエラー対応は `references/gh-conventions.md` を参照する。このスキル固有のものは以下。

| 事象 | 対処 |
|------|------|
| `@{u}` が解決できない（上流ブランチ未設定） | `git log origin/<base_branch>..HEAD` に切り替え、対象範囲をユーザーに確認する |
| コミットに Issue 番号が無い | ブランチ名・PR を探し、それでも不明なら対象 Issue をユーザーに尋ねる |
| Issue とコードの内容が食い違う | コードを正として記載し、食い違いを報告する。必要なら Issue 側の修正を提案する |
| 対象ドメインが判定できない | 変更ファイル一覧を提示し、どのドメインに属するかユーザーに確認する |
| `<docs_index>` が存在しない | `--init` の実行を提案する。承認されなければ、プロダクトの仕様には書き込まず、README などほかの対象だけを続ける。ほかの対象も無ければ中断する |
| `testing.doc` / `app_check.doc` のファイルが無い | 作らずに `/base-setup testing`・`/base-setup app_check` を案内し、ほかの対象を続ける |

---

## ルール

- MUST: 対象リポジトリ・ドキュメント配置は **設定または自動検出** で決める（`references/config.md`）
- MUST: 情報源は **コード差分と、それに紐づく Issue / PR**。この 3 つに根拠が無い記述をしない（手順のドキュメントは、実際に動かして確かめた結果も根拠にしてよい）
- MUST: 更新の対象と条件は `references/docs-targets.md` に従う。差分に関係の無いドキュメントに手を付けない
- MUST: 仕様行には Issue 番号を付け、システム仕様からどの Issue で入ったかを辿れるようにする
- MUST: コードに書かれていない業務背景・判断理由を優先的に拾う。コードを読めば分かることの転記に時間を使わない
- MUST: 書き込み前にユーザーの承認を得る
- MUST: `<docs_index>` は索引に徹し、詳細は `<docs_root>/` 配下に置く
- MUST: 実行する時点は設定の `docs_timing` に従い、実行後の差分は `/commit` でコミットする
- 対象の PR がまだ無い場合は、Issue とコード差分を情報源にする（PR は必須ではない）
- SHOULD: 1 回の実行で扱う Issue / PR が多い場合は、ドメイン単位に分けて順に確認する
- NEVER: リポジトリ名・ドキュメントパスをスキル本文にハードコードしない
- NEVER: 推測でドキュメントを書かない。不明点はユーザーに 1 つずつ質問する
- NEVER: 既存 ADR を書き換えない（新しい ADR で置換する）
- NEVER: ドメイン仕様に過去の経緯を書かない（更新履歴と ADR に置く）
- NEVER: `docs/{feature-name}/implementation-summary.md` を情報源にしない（旧方式。Issue / PR が正）
