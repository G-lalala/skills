---
name: spec-analyze
description: Analyzes a GitHub issue and fills in its spec sections (user story, EARS spec, I/O, AC) through interactive clarification, then updates the issue body via gh. Triggers when the user asks to write a spec, "仕様を詰めて", "spec を書いて", or invokes /spec-analyze.
---

# Spec Analyze

GitHub Issue の内容を分析し、対話的に不明点を解消しながら **Issue 本文の `# spec-analyze で記載` セクション** を EARS 記法で埋める・アップデートするスキル。
仕様の置き場は Issue 本文であり、ローカルの `docs/` にファイルを作成しない。
対話・記述の言語は設定の `language`（既定 `ja`）に従う。

> **共通仕様**（このスキルの `references/` にある）
> - [`extensions.md`](references/extensions.md) — PJ ごとの拡張の読み込み（**設定の解決より前に必ず行う**）
> - [`config.md`](references/config.md) — 設定の読み込みと自動検出
> - [`gh-conventions.md`](references/gh-conventions.md) — `gh` 操作・承認フロー・質問の作法・共通エラー
> - [`issue-sections.md`](references/issue-sections.md) — セクション契約・記載するセクション一覧・EARS 記法
>
> これらが読めない場合は、インストールが壊れている。ユーザーにその旨を伝えたうえで、
> 「`# spec-analyze で記載` 配下のみを EARS 記法で埋め、承認を得てから `gh issue edit` する」最低限の手順で進める。

## 起動方法

- `/spec-analyze <issue番号 or issue URL>`
  指定された Issue を読み取り、仕様セクションを作成・アップデートする。
- `/spec-analyze`
  対象 Issue が不明な場合は `gh issue list` で候補を提示し、どの Issue の仕様を詰めるかユーザーに選んでもらう。
- 「#12 の仕様を詰めて」「この issue の spec を書いて」など自然言語での依頼

---

## 実行フロー

**設定の解決 → ヒアリング → 更新案の提示 → 承認 → Issue 更新** の順で動く。**ユーザーの承認なしに `gh issue edit` を実行しない。**

### 0. PJ 拡張の読み込みと設定の解決

`.claude/issue-base/extensions/common.md` と `.claude/issue-base/extensions/spec-analyze.md` があれば先に読み、`references/extensions.md` の優先順位に従う。

`references/config.md` に従い、このスキルが使う項目を解決する。

| 項目 | 用途 | 未設定時 |
|------|------|---------|
| `repo` | 対象リポジトリ | `gh repo view --json nameWithOwner` で検出 |
| `issue_template` | セクション構成の確認 | `.github/ISSUE_TEMPLATE/` を探索。無ければ `references/issue-sections.md` の表を正とする |
| `docs_index` / `docs_root` | プロダクトドキュメントの参照先 | `docs/products.md` の存在を確認。無ければドキュメント参照をスキップする |
| `spec.risk_assessment` | 仕様を書く前にリスク評価を行うか | `false`（行わない） |

### 1. Issue の読み取り

```bash
gh issue view <番号> --json number,title,body,labels,url
```

- MUST: 本文全体を取得し、`## 概要` / `## 背景・課題` / `## スコープ` から機能の意図を把握する
- MUST: `# spec-analyze で記載` 配下が既に埋まっているかを確認し、埋まっていれば **アップデート**、プレースホルダのままなら **新規作成** として扱う
- MUST: `[不具合]` の Issue に `# bug-fix で記載` が無ければ、先に `/bug-fix` で再現と原因の特定を行うことを提案する。あれば、その再現と原因を仕様の前提として使う
- SHOULD: `<docs_index>`（索引）から対象ドメインを特定し、`<docs_root>/domains/<domain>.md` の「業務背景」「仕様 (EARS)」を読んで既存仕様との整合性を確認する
- SHOULD: 業務用語が出てくる場合は `<docs_root>/glossary.md` を参照し、既存の用語・表記に揃える
- SHOULD: 対象ドメインに関連する ADR (`<docs_root>/decisions/`) があれば読み、既に却下されている仕様案を再提案しない
- SHOULD: 関連しそうな他の Issue があれば `gh issue list` で確認し、重複や依存を把握する
- プロダクトドキュメントが存在しないリポジトリでは、上記の SHOULD をスキップし、Issue とコードのみを情報源とする

### 2. 不足情報のヒアリング

以下の観点で不足している情報を **1つずつ** 質問する（作法は `references/gh-conventions.md`「質問の作法」）。

- ユーザーストーリー（誰が、何を、なぜ）
- 入力と出力
- 正常系のフロー
- エラーケース・例外処理
- 制約事項（技術的・ビジネス的）
- 既存機能との連携
- 受入基準 (AC) として何を満たせば完了と言えるか

- SHOULD: 技術的な制約は最後に確認する（業務上の意図を固めてから技術の話に降りる）

アップデートの場合は、加えて以下を確認する。

- EARS 記法で記述されているか
- 必要なセクションが揃っているか
- 曖昧な表現がないか
- Issue の `## スコープ` と仕様の内容が食い違っていないか
- 既存の「未決定事項」が解消できるか

### 2.5. リスク評価と合意形成

`spec.risk_assessment` が `true` のときだけ、`references/risk-assessment.md` に従って行う。
全リスクに方針が付くまで手順 3 へ進まない。「Issue を見送る」が選ばれたら、仕様を書かずに終了する。

### 3. 更新案の提示と確認

更新前に、書き換える範囲を明示してユーザーに提示する。

```
対象 Issue: #12 [機能追加] xxx（<repo>）
更新範囲: 「# spec-analyze で記載」配下のみ

--- 更新後のプレビュー ---
（該当セクションの Markdown）
```

- MUST: 「この内容で Issue を更新しますか？」と確認し、承認を得てから次へ進む
- MUST: 既存の記述を削除・変更する場合は、その差分を明示して確認する

### 4. Issue 本文の更新

1. 手順 1 で取得した本文をスクラッチパッド配下の一時ファイルに書き出す
2. `# spec-analyze で記載` 〜 次の `---` + `# task-plan で記載` の直前までを、確定した仕様で置き換える
3. `--body-file` で Issue 本文を更新する

```bash
gh issue edit <番号> --body-file <本文を書き出した一時ファイル>
```

セクションの境界と担当は `references/issue-sections.md`「セクション分担」に従う。

- MUST: 本文は一時ファイル（スクラッチパッド配下）に書き出してから `--body-file` で渡す
- MUST: `gh issue edit` は本文を **全文置換** する。必ず現在の本文を取得し、他セクションを保持したまま書き換える
- NEVER: `## 概要` / `## 背景・課題` / `## スコープ`（`/issue-create` の担当）を書き換えない（例外は、リスク評価で前提の誤りが分かり、ユーザーが修正を承認した場合だけ）
- MUST: 更新の直前に、担当外のセクションが元の本文と変わっていないことを `diff` で確かめる
- NEVER: `# task-plan で記載` 配下（`/task-plan` の担当）を書き換えない
- NOTE: 「未決定事項」のチェックボックスは、技術検討で決着した場合に限り `/task-plan` 側でもチェックが入る。既にチェック済みの項目を未チェックに戻さない

### 5. 結果の報告

- 更新した Issue の URL を提示する
- 埋めたセクションと、「未決定事項」に残った項目を要約して伝える
- SHOULD: 仕様確定の経緯や判断理由が残したい内容であれば、`gh issue comment` で補足を残す
- 次のアクションとして `/task-plan` で実装計画を詰める流れを案内する

---

## 記載するセクション

`references/issue-sections.md`「`# spec-analyze で記載` 配下」の表に従う。

- MUST: テンプレートのセクション見出しと順序を維持する
- MUST: 該当なしのセクションは削除せず、「該当なし」と明記する

## EARS 記法

`references/issue-sections.md`「EARS 記法ガイドライン」を参照する。

## エラー対応

共通のエラー対応は `references/gh-conventions.md` を参照する。このスキル固有のものは以下。

| 事象 | 対処 |
|------|------|
| 本文にテンプレートのセクションが無い | 既存本文の末尾に `# spec-analyze で記載` 配下を追記してよいかユーザーに確認する |
| プロダクトドキュメントが存在しない | ドキュメント参照をスキップし、Issue とコードのみを情報源として進める。その旨を報告に明記する |

---

## ルール

- MUST: 対象リポジトリ・ドキュメント配置は **設定または自動検出** で決める（`references/config.md`）
- MUST: 仕様の正はローカルファイルではなく **Issue 本文**
- MUST: EARS 記法で仕様を記述する
- MUST: 更新前に必ずユーザーの承認を得る
- MUST: 不明な点は「未決定事項」セクションに記載する
- SHOULD: プロダクトドキュメントがあれば索引を入口にドメイン仕様・ADR・用語集を参照し、既存仕様との一貫性を保つ
- NEVER: リポジトリ名・ドキュメントパスをスキル本文にハードコードしない
- NEVER: `docs/{feature-name}/spec.md` などローカルの仕様ファイルを新規作成しない
- NEVER: ユーザーに確認せず推測で仕様を決定しない
- NEVER: 1回の質問で複数の項目を聞かない
