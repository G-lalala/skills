# @g-lalala/skills

システム開発で使う Claude Code のスキル集。npm でインストールし、PJ ごとの設定・ルールを保ったまま更新できる。

| スキル群 | 内容 | 導入 |
|---------|------|------|
| [`issue-base`](issue-base/README.md) | GitHub Issue を中心に、起票 → 仕様 → 計画 → コミット → ドキュメント → PR を回す | 既定 |
| `estimate-phase` | 提案・見積もり段階の要件整理とモックアップ | `--bundle estimate-phase` を付けたとき |

## 導入

```bash
npm install -D @g-lalala/skills
npx g-skills init                       # issue-base だけ
npx g-skills init --bundle issue-base --bundle estimate-phase   # 両方
```

`.claude/skills/` にスキルが入り、設定の雛形 `.claude/issue-base.yml` ができる。**どちらもコミットする**
（`node_modules` が無い環境や、クラウドのセッションでもスキルが使えるようにするため）。
`package.json` がサブディレクトリにあっても、リポジトリのルートの `.claude/` に入る。

## 更新

```bash
npm update @g-lalala/skills
npx g-skills sync        # 下の設定をしていれば不要
git diff .claude         # 変わった内容を確認してコミットする
```

`npm update` だけでスキルまで反映させるには、このパッケージの postinstall を許可する。npm 11 以前は設定なしで動く。

| 使っているもの | 設定 |
|--------------|------|
| npm 12 以降 | `npm install-scripts approve @g-lalala/skills --no-allow-scripts-pin` |
| pnpm | `pnpm-workspace.yaml` の `allowBuilds` に `"@g-lalala/skills": true` を足す |

`--no-allow-scripts-pin` を付けないと、許可が今の版だけになり、更新のたびに許可し直すことになる。
`--ignore-scripts` で運用する PJ では、毎回 `npx g-skills sync` を実行する。

メジャーバージョンは `npm update` では上がらない。`npm install -D @g-lalala/skills@latest` で上げる。

## PJ ごとの変更

`.claude/skills/` の中は更新のたびに上書きされるので編集しない。変更は次の場所に書く。上から順に検討する。

| やりたいこと | 書く場所 |
|-------------|---------|
| ブランチ、検証コマンド、Projects、ドキュメントの時点、追従ルールなどを変える | `.claude/issue-base.yml`（[項目の一覧](issue-base/references/config.md)） |
| PJ 管理の方法、ツールの使い方など、全スキル共通のルールを足す | `.claude/issue-base/extensions/common.md` |
| 1 つのスキルの手順を足す・変える・省く | `.claude/issue-base/extensions/<スキル名>.md` |
| 配布ファイルを丸ごと差し替える | `npx g-skills eject references/gh-conventions.md` で写して編集し、`npx g-skills sync` |
| PJ 独自のスキルを足す | `.claude/skills/<別の名前>/SKILL.md`（同期の対象外） |

- 拡張ファイルの書き方と例は [extensions.md](issue-base/references/extensions.md)
- 拡張ファイルはスキルの実行時に読まれるので、書いたらすぐ効く（`sync` は要らない）
- 差し替えたファイルには上流の更新が届かない。元のファイルが更新されると `sync` が知らせる
- `.claude/skills/` のファイルを直接編集していた場合、`sync` はそのファイルを上書きせずに知らせる

`npx g-skills check` は、反映漏れや直接編集があると終了コード 1 を返す。CI に入れておくと気づける。

## 既にスキルを入れている PJ の移行

1. `npm install -D @g-lalala/skills` のあと `npx g-skills init` を実行する。内容の違う既存ファイルは上書きされず、一覧に出る
2. 一覧のファイルにある PJ 固有の内容を、上の表の場所へ移す
3. `npx g-skills sync --force` で配布版に置き換え、`git diff .claude` で消えた内容が無いか確かめる

## このリポジトリを変更するとき

- PJ の名前・顧客名・リポジトリ名を書かない。**このリポジトリとパッケージは公開されている**
- 複数の PJ で使える変更だけを入れる。1 つの PJ だけの事情は、その PJ の拡張に書く
- 設定項目を足すときは、未設定なら今までどおり動くようにする
- `npm test` で同期の動作と、スキル間の参照切れを確かめる

リリース:

```bash
npm version patch   # 文言の修正 / minor: 手順や設定の追加 / major: 設定の書き換えが必要な変更
npm publish
git push --follow-tags
```
