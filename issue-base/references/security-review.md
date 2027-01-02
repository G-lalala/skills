# セキュリティレビューの行い方（issue-base 共通）

`/commit` と `/pr-create` が、`security-review` スキルを実行するときの手順。
`/commit` はコミットする差分を、`/pr-create` は `/commit` のレビューを通っていないコミットを含むブランチを対象にする。

## 1. 起動できる状態にする

`security-review` は `origin/HEAD` と比べて差分を読むため、それが無いと起動できない。クラウドの環境などで作られた clone には無いことがある。

```bash
git rev-parse --verify --quiet origin/HEAD
```

失敗したら、次を実行する（`<base>` はベースブランチ）。手元の clone の参照を足すだけで、GitHub には何も送らない。

```bash
git fetch origin "+refs/heads/<base>:refs/remotes/origin/<base>"
git remote set-head origin <base>
```

- 既に `origin/HEAD` があれば変えない

## 2. サブエージェントの中で実行する

メインエージェントから `Skill({skill: "security-review"})` を直接呼ぶと、指示の文脈が `security-review` のもので上書きされ、元のスキルの手順に戻れなくなる。
**`Agent` ツールでサブエージェントを起動し**、その中で実行させる。

- `subagent_type: "general-purpose"`
- `prompt` に次を書く
  - `Skill` ツールで `security-review` スキルを実行すること
  - **対象の差分**。`/commit` は「現在ステージされている差分のみ（`git diff --cached`）」、`/pr-create` は「`git diff origin/<base>...HEAD` の全体」。`security-review` が自分で読む差分には、ステージしただけの変更が入らない。`origin/HEAD` がベースブランチと違う PJ もある。このため必ず明示し、サブエージェントに自分で差分を取らせる
  - 結果のマークダウンレポート全文を、**改変・要約せずそのまま返す** こと
  - **ファイルを編集・作成・削除せず、git の状態も変えない** こと（`git add` / `git commit` / `git restore` など）

## 3. 結果を示す

結果は英語で返ってくる前提で、**日本語に翻訳して** 示す。

- 問題があれば全文を訳す。見出しは `# 脆弱性 1: XSS — foo.py:42` の形、項目名は 深刻度 / カテゴリ / 説明 / 攻撃シナリオ / 修正方法 にする
- ファイルパス・行番号・コード断片・識別子は訳さない。XSS・SQL Injection・CSRF などの用語は原語のままでよい
- 問題が無ければ「セキュリティレビュー: 問題なし」と示し、補足があれば短く訳して添える

## ルール

- MUST: 起動できない、途中で失敗した、レポートが返らない場合は **未実施** とする。「問題なし」と書かず、コミットや push に進まない。理由を示して、どうするかをユーザーに確認する
- NEVER: 実行していないレビューを、実行したことにする。`gate` の記録も残さない
