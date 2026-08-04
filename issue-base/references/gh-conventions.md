# gh 操作の共通規約（issue-base 共通）

`issue-base` 配下のスキルが GitHub を操作するときの共通ルール。

---

## `--repo` を付けない

```bash
gh issue view <番号> --json number,title,body,labels,url
gh issue edit <番号> --body-file <一時ファイル>
gh pr list --head <branch> --state all --json number,state,mergedAt
```

- MUST: `gh` はカレントディレクトリの git remote から対象リポジトリを解決する。`--repo` を **付けない**
- `--repo <owner/name>` を明示するのは、**対象リポジトリの外から実行する場合だけ**。
  その場合の値は `references/config.md` で解決した `repo` を使う
- NEVER: 特定のリポジトリ名を `--repo` にハードコードする

## 本文は `--body-file` で渡す

- MUST: 本文はスクラッチパッド配下の一時ファイルに書き出してから `--body-file` で渡す
- 理由: ヒアドキュメントは Markdown のバッククォート、テーブル、mermaid ブロックが壊れやすい
- NEVER: `--body` に長い Markdown を直接渡す

## 本文の更新は全文置換

- MUST: `gh issue edit` / `gh pr edit` は本文を **全文置換** する。必ず直前に現在の本文を取得し、他セクションを保持したまま書き換える
- MUST: 取得から更新までの間に他者が更新していた場合は、**再取得した本文を土台に差分を作り直す**（古い本文で上書きしない）

## 承認フロー

`issue-base` の全スキルは **提示 → 承認 → 実行** で動く。

- MUST: 書き込み系コマンド（`gh issue create` / `gh issue edit` / `gh pr create` / `git commit` / `git push` / ファイル書き込み）の前に、必ず内容を提示してユーザーの承認を得る
- MUST: 更新の場合は「どのセクションを書き換えるか」を明示する
- MUST: 既存の記述を削除・変更する場合は、その差分を before / after で提示する
- 修正依頼があれば反映して再提示する
- NEVER: 承認前に書き込みを実行する

## 質問の作法

- MUST: 質問は **1 つずつ** 行う（一度に複数の質問をしない）
- MUST: 前の回答を踏まえて次の質問を決定する
- MUST: 既に Issue 本文・コード・プロダクトドキュメントに書かれている情報は質問しない（調査で解決する）
- MUST: 曖昧な回答があれば具体例を求める
- SHOULD: Yes/No で答えられる質問より、具体的な内容を聞く質問を優先する
- NEVER: ユーザーが「わからない」と答えた項目を推測で埋める

---

## 共通のエラー対応

| 事象 | 対処 |
|------|------|
| `gh` が未認証 | `gh auth login` の実行をユーザーに促す（`!` プレフィックスで実行できる旨を伝える） |
| `gh` が未インストール | インストールを案内し、スキルを中断する |
| リポジトリが解決できない（remote 未設定） | `git remote -v` を確認し、`repo` を設定に明記するようユーザーに案内する |
| Issue / PR が見つからない | `gh issue list` / `gh pr list` で番号を確認してから再実行する |
| 本文が他者に更新されていた | 直前に再取得した本文を土台に差分を作り直す（古い本文で上書きしない） |
| ラベルが存在しない | `gh label list` で確認し、無ければラベル無しで作成する |
| `gh project` で権限エラー | `gh auth refresh -s project` の実行をユーザーに促す |
| `Projects (classic) is being deprecated` | `gh issue create --project` を使っている。フラグを外して `gh project item-add` に切り替える |
