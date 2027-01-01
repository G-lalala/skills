# ブランチ運用（issue-base 共通）

`bug-fix` / `commit` / `pr-create` / `task-plan` が共有するブランチの命名規則と、マージ済み判定の手順。
**このファイルが唯一の正**。各スキルはここを参照し、内容を複写しない。

`<base>` は `references/config.md` で解決した `base_branch`（既定はリポジトリのデフォルトブランチ）を指す。

---

## ブランチ命名規則

```
<type>/<issue番号>-<英語 kebab-case（5 語以内）>
```

- `<type>` は Conventional Commits の type に揃える。候補は設定の `branch_types`（既定: `feature` / `fix` / `docs` / `refactor` / `chore` / `test` / `ci`）
- Issue 番号が無い場合は `<type>/<英語 kebab-case>`
- 例: `feature/23-lead-bulk-import`, `fix/98-session-expiry`

- MUST: 既存ブランチの命名を `git branch -a` で確認し、**リポジトリで実際に使われている形式に合わせる**。上記と異なる規則が定着していればそちらを優先し、ユーザーに確認する
- MUST: ブランチ作成前に `git branch -a` で同じ Issue 番号のブランチが無いか確認する（重複着手の防止）
- MUST: ブランチ名はユーザーの承認を得てから作成する

---

## マージ済み判定

> **`git branch --merged` を判定に使わないこと。**
> マージ戦略が **squash** または **rebase** の場合、マージ済みブランチでもコミットハッシュが一致しないため
> `git branch --merged origin/<base>` に出てこない。`origin/<base>..HEAD` にもコミットが残って見える。
> 祖先関係ベースの判定は必ず「未マージ」と誤答する。

設定の `merge_strategy` に関わらず、**次のいずれかで判定する**（PR の状態を見るのが最も確実）。

```bash
git fetch origin --quiet

# 1) PR の状態で判定する（推奨・戦略を問わず正しい）
gh pr list --head <branch> --state all --json number,state,mergedAt

# 2) 内容差分で判定する（空なら内容としてマージ済み）
git diff origin/<base> HEAD --stat
```

PR が `MERGED`、または差分が空であれば **マージ済み** と判断する。

- MUST: 判定は PR の状態か `git diff origin/<base> HEAD` で行う
- NEVER: `git branch --merged` の結果だけでマージ済みかを判断する

`merge_strategy` が `merge`（マージコミットを残す運用）の場合に限り `git branch --merged origin/<base>` も正しく動くが、
判定手順を分岐させる利点が無いため **上記に統一する**。

---

## 作業ブランチの作成手順

「`<base>` 上にいる」または「マージ済みブランチ上にいる」場合に実行する。

1. 状況をユーザーに伝える
   - 「`<base>` 上で作業しています。作業ブランチを作成します」
   - 「現在のブランチは PR #NN で `<base>` にマージ済みです。新しい作業ブランチを作成します」
2. 変更内容と、判明していれば Issue 番号からブランチ名を提案する
3. `AskUserQuestion` で確認する
   - `header`: `ブランチ作成`
   - `question`: `<提案するブランチ名> を作成しますか？`
   - `options`:
     - `このブランチ名で作成` — 提案どおり作成する
     - `ブランチ名を変更` — 名前を聞き直して再提示する
     - `このブランチのまま続行` — ユーザーが明示的に選んだ場合のみ
4. 承認後に作成する。**起点は必ず `origin/<base>`**

   ```bash
   git switch -c <branch> origin/<base>
   ```

   現在の HEAD を起点にすると、マージ済みブランチの場合に **squash 済みの重複コミット** が引き継がれ、
   PR の差分に今回と無関係な変更が並んでしまう。

5. 作成後、`git status` で未コミットの変更が保持されていることを確認する

- MUST: 新しいブランチの起点は `origin/<base>` にする（現在の HEAD を起点にしない）
- MUST: `git switch -c` は未コミットの変更を保持したままブランチを移すので、変更がある状態で実行して問題ない
- SHOULD: `git switch -c <branch> origin/<base>` は upstream が `origin/<base>` を指すため、
  push 時に `git push -u origin <branch>` での上書きが必要になる旨をユーザーに伝える
- NEVER: 確認せずにブランチを作成する
- NEVER: 確認せずに `<base>` 上でコミットする

---

## `<base>` 上にコミットしてしまった場合のリカバリ

```bash
git log --oneline origin/<base>..HEAD   # <base> 上に積んでしまったコミット
```

**ケース 1: コミットが無い**

まだ `<base>` を汚していない。ブランチを切るだけでよい。

```bash
git switch -c <branch>
```

**ケース 2: コミットしてしまっている**

`git switch -c` **だけでは不十分**。ローカルの `<base>` にもコミットが残るため、`origin/<base>` の位置まで戻す必要がある。

```bash
git switch -c <branch>                    # 現在のコミットを持ったままブランチを作成
git branch -f <base> origin/<base>        # ローカル <base> を origin の状態に戻す
```

- MUST: ケース 2 では上記 2 コマンドを **セットで** 提示し、`git branch -f` が何をするか（ローカル `<base>` を巻き戻す）を説明したうえで承認を得る
- MUST: 実行前に `git log --oneline origin/<base>..HEAD` の内容を提示し、「これらのコミットが新ブランチへ移る」ことを確認する
- MUST: 復旧後に `git log --oneline -5` と `git branch --show-current` で結果を確認して報告する
- MUST: ローカル `<base>` に **他の未 push コミットが混ざっている** 場合は、自動で巻き戻さずユーザーに判断を仰ぐ
- NEVER: ローカル `<base>` を push しない
- NEVER: ユーザーの承認なしに `git branch -f` を実行しない

---

## マージ済みブランチに積み増してしまった場合のリカバリ

このまま PR を作ると、**squash 済みの古いコミットが差分に混ざる**。
`origin/<base>` を起点に新しいブランチを切り、今回のコミットだけを移す。

```bash
git log --oneline origin/<base>..HEAD           # 混在しているコミットを確認
git switch -c <branch> origin/<base>
git cherry-pick <今回のコミット SHA>...          # 古い順に指定する
```

- MUST: `git log --oneline origin/<base>..HEAD` の一覧を提示し、**どれがマージ済みの古いコミットで、どれが今回のコミットか** を切り分けてユーザーに確認する
- MUST: cherry-pick する SHA はユーザーの承認を得てから実行する
- MUST: 実行後に `git log --oneline origin/<base>..HEAD` を再取得し、今回のコミットだけが残っていることを確認して報告する
- NEVER: マージ済みブランチのまま push して PR を作成する
