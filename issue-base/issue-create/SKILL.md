---
name: issue-create
description: Creates a GitHub issue in the current repository from a feature description, drafting the title and overview and optionally linking it to a GitHub Project. Triggers when the user asks to create an issue, "issueを作って", "課題を起票して", or invokes /issue-create.
---

# Issue Create

ユーザーから伝えられた機能内容をもとに、**タイトル** と **機能概要** を起こして GitHub Issue を作成するスキル。
設定に Projects が指定されていれば、作成した Issue をそれに紐づける。
対話・記述の言語は設定の `language`（既定 `ja`）に従う。

> **共通仕様**（このスキルの `references/` にある）
> - [`extensions.md`](references/extensions.md) — PJ ごとの拡張の読み込み（**設定の解決より前に必ず行う**）
> - [`config.md`](references/config.md) — 設定の読み込みと自動検出
> - [`gh-conventions.md`](references/gh-conventions.md) — `gh` 操作・承認フロー・質問の作法・共通エラー
> - [`issue-sections.md`](references/issue-sections.md) — Issue 本文のセクション契約・タイトル規則
>
> これらが読めない場合は、インストールが壊れている。ユーザーにその旨を伝えたうえで、
> 対象リポジトリは `gh repo view` で検出し、承認を得てから作成する最低限の手順で進める。

## 起動方法

- `/issue-create`
  対話でどんな機能かをヒアリングしてから作成する。
- `/issue-create <機能の説明>`
  引数で渡された説明をもとに、そのまま起票案を作成する。
- 「issue を作って」「〜の課題を起票して」など自然言語での依頼

---

## 実行フロー

このスキルは **設定の解決 → ヒアリング → 起票案の提示 → 確認 → 作成** の順で動く。**ユーザーの承認なしに `gh issue create` を実行しない。**

### 0. PJ 拡張の読み込みと設定の解決

`.claude/issue-base/extensions/common.md` と `.claude/issue-base/extensions/issue-create.md` があれば先に読み、`references/extensions.md` の優先順位に従う。

`references/config.md` に従い、このスキルが使う項目を解決する。

| 項目 | 用途 | 未設定時 |
|------|------|---------|
| `repo` | 対象リポジトリの表示 | `gh repo view --json nameWithOwner` で検出 |
| `issue_template` | Issue 本文の土台 | `.github/ISSUE_TEMPLATE/` を探索。無ければ `assets/feature.md` の配置を提案 |
| `labels` | 種別 → ラベルの対応 | `references/issue-sections.md` の既定表 |
| `project.owner` / `project.number` | Projects への紐づけ | `gh project list --owner <owner>` で候補提示。**設定にも候補にも無ければ紐づけを行わない** |

- MUST: 検出した対象リポジトリを、手順 3 のプレビューに含めてユーザーに提示する
- MUST: Projects の設定が無い場合、紐づけを **勝手に行わない**。「Projects への紐づけは行いません」と明示し、必要ならどのプロジェクトかを尋ねる

### 1. 内容のヒアリング

- 引数や会話で機能内容が既に伝えられている場合は、そのまま次のステップへ進む
- 情報が足りない場合のみ、以下を **1つずつ** 質問する:
  - この機能で解決したい課題（なぜ必要か）
  - 誰が使う機能か
  - やること / やらないこと（スコープの線引き）
- 不具合の場合は、代わりに症状・本来の動作・起きる操作と環境を聞き、`## 背景・課題` に書く。原因の推測は書かない
- MUST: 質問は 1 つずつ。一度に複数聞かない
- NEVER: 仕様の詳細（EARS、入出力、画面設計、AC など）をここで詰めない。それは `/spec-analyze` の役割

### 2. タイトルと概要のドラフト

ユーザーの説明から、以下を生成する。

#### タイトル

`references/issue-sections.md`「タイトルの規則」に従う。種別プレフィックスとラベルの対応もそこを参照する。

- 例: `[機能追加] リード一覧の詳細検索に担当者フィルタを追加`

#### 概要

- MUST: 2-4 文。「何を作るか」と「何のために作るか（解決する課題）」の両方を含める
- MUST: ユーザーの発言に無い仕様を推測で足さない
- SHOULD: 対象画面・対象モデル名など、実装箇所の当たりが付く固有名詞を入れる

#### 背景・課題 / スコープ

- ヒアリングで得られた範囲で埋める
- 情報が無い項目は空欄のまま残す（推測で埋めない）

### 3. 起票案の提示と確認

作成前に、以下をユーザーに提示して承認を得る。

```
リポジトリ: <解決した repo>
タイトル: [機能追加] xxx
ラベル: enhancement
Projects: <設定があれば その名前 / 無ければ「紐づけなし」>

--- 本文 ---
（Issue 本文のプレビュー）
```

- MUST: 「この内容で作成しますか？」と確認し、承認を得てから次へ進む
- 修正依頼があれば反映して再提示する

### 4. Issue の作成

1. 解決した `issue_template` を読み取る
2. YAML フロントマター（`---` で囲まれた部分）を **除去** する
3. `## 概要` / `## 背景・課題` / `## スコープ` のプレースホルダを、ドラフトした内容で置き換える
4. **`# spec-analyze で記載` 以降のセクションはテンプレートのまま残す**（後で `/spec-analyze` `/task-plan` が埋めるため）
5. 本文を一時ファイルに書き出し、`--body-file` で作成する

```bash
gh issue create \
  --title "<タイトル>" \
  --body-file <本文を書き出した一時ファイル> \
  --label "<ラベル>"
```

6. Projects の設定がある場合のみ、作成された Issue の URL を使って紐づける

```bash
gh project item-add <project.number> --owner <project.owner> --url <作成された Issue の URL>
```

- MUST: `gh` に `--repo` を付けない（`references/gh-conventions.md`）
- MUST: 本文は一時ファイル（スクラッチパッド配下）に書き出してから `--body-file` で渡す
- MUST: Projects への紐づけは `gh project item-add` で行う（作成と紐づけの 2 段階）
- MUST: Projects の設定が無い場合は手順 6 をスキップする
- NEVER: `gh issue create --project` を使わない。このフラグは Projects (classic) の API を参照するため、`Projects (classic) is being deprecated` エラーで作成そのものが失敗する

### 5. 結果の報告

- 作成された Issue URL を提示する
- Projects に紐づけた場合は、その結果を確認して報告する

```bash
gh project item-list <project.number> --owner <project.owner> --format json
```

- 設定ファイルに未記載の項目を今回検出・確認した場合は、`.claude/issue-base.yml` への保存を提案する（`references/config.md`「設定ファイルの生成提案」）
- 次のアクションとして `/spec-analyze` で仕様を詰める流れを案内する。`[不具合]` の場合は、代わりに `/bug-fix` で再現と原因の特定から始める流れを案内する

---

## エラー対応

共通のエラー対応は `references/gh-conventions.md` を参照する。このスキル固有のものは以下。

| 事象 | 対処 |
|------|------|
| Issue テンプレートが存在しない | `assets/feature.md` を `.github/ISSUE_TEMPLATE/feature.md` として配置してよいか確認する。断られた場合はテンプレート無しの最小構成（概要 / 背景・課題 / スコープ）で作成する |
| `.github/ISSUE_TEMPLATE/` に複数のテンプレートがある | 一覧を提示してユーザーに選ばせ、選択結果を `.claude/issue-base.yml` に保存するか尋ねる |
| Projects の候補が複数ある | `gh project list --owner <owner>` の結果を提示して選ばせる |
| Projects の設定も候補も無い | 紐づけをスキップし、その旨を報告する（エラーにしない） |

---

## ルール

- MUST: 対象リポジトリ・Projects・テンプレートは **設定または自動検出** で決める（`references/config.md`）
- MUST: 作成前に必ずユーザーの承認を得る
- MUST: 1 つの Issue には 1 つの機能。複数機能をまとめて依頼された場合は分割を提案する
- MUST: 担当は `## 概要` / `## 背景・課題` / `## スコープ` のみ。それ以降はテンプレートのまま残す（`references/issue-sections.md`）
- SHOULD: 既存 Issue と重複していないか `gh issue list` で確認してから作成する
- NEVER: リポジトリ名・プロジェクト名をスキル本文にハードコードしない
- NEVER: ユーザーが言っていない仕様を概要に書かない
- NEVER: 承認前に Issue を作成しない
