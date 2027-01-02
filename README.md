# skills

自分のシステム開発で使う Claude Code のスキル集。[`skills`](https://github.com/vercel-labs/skills) コマンドで入れて、更新する。
npm への公開はしない。

| スキル群 | 内容 |
|---------|------|
| [`issue-base`](issue-base/README.md) | GitHub Issue を中心に、起票 → 仕様 → 計画 → コミット → ドキュメント → PR を回す。不具合は再現と原因の特定から直す |
| `estimate-phase` | 提案・見積もり段階の要件整理とモックアップ |

## 導入

使う PJ のルートで実行する（Node.js 22.20 以降）。

```bash
# issue-base
npx skills add G-lalala/skills -a claude-code --skill base-setup app-check bug-fix bug-hunt commit issue-create pr-create products-doc-manage spec-analyze task-plan

# estimate-phase
npx skills add G-lalala/skills -a claude-code --skill commit-docs create-customer-dir mockup-builder spec-analyzer
```

`.claude/skills/` にスキル、ルートに `skills-lock.json` ができる。**どちらもコミットする**
（クラウドのセッションなど、入れ直さない環境でもスキルが使えるようにするため）。

続けて Claude Code で `/base-setup` を実行する。リポジトリを調べ、足りないことだけを質問しながら設定を書き、
テストなどの検証コマンドと GitHub の操作が動くことまで確かめる。後から `/base-setup --check` で確認だけもできる。

## 更新

```bash
npx skills check          # 更新と、手元での直接編集が無いか調べる
npx skills update -p      # この PJ のスキルを更新する
git diff .claude/skills   # 変わった内容を確認してコミットする
```

**続けて、Claude Code で引数なしの `/base-setup` を実行する。** lint の設定や新しいスキルなど、更新しただけでは効かないものがある。
`/base-setup` が [更新履歴](issue-base/base-setup/CHANGELOG.md) と PJ の状態を照らし合わせ、まだのものだけを示して、行うかを聞く。見るだけなら `/base-setup --check`。

新しいスキルは `npx skills update -p` では入らない。更新履歴にある `npx skills add` のコマンドで入れる。
`npx skills update -p --discover` でも入るが、使っていないスキル群（`estimate-phase` など）もすべて入る。

## PJ ごとの変更

`.claude/skills/` の中は **更新すると直接編集した内容が消える** ので編集しない。変更は次の場所に書く。更新しても残る。

| やりたいこと | 書く場所 |
|-------------|---------|
| ブランチ、検証コマンド、Projects、ドキュメントの時点、追従ルールなどを変える | `.claude/issue-base.yml`（[項目の一覧](issue-base/references/config.md)） |
| PJ 管理の方法、ツールの使い方など、全スキル共通のルールを足す | `.claude/issue-base/extensions/common.md` |
| 1 つのスキルの手順を足す・変える・省く | `.claude/issue-base/extensions/<スキル名>.md` |
| PJ 独自のスキルを足す | `.claude/skills/<別の名前>/SKILL.md` |

拡張ファイルの書き方と例は [extensions.md](issue-base/references/extensions.md)。スキルの実行時に読まれるので、書いたらすぐ効く。

## テストの標準ルール

どの PJ でも品質を保てるように、[標準のテストルール](issue-base/references/testing.md) を用意している。`/base-setup` で PJ に入れる。

- ルールには必須（`must`）・推奨（`should`）・使わない（`off`）のレベルがある。必須を満たさない変更は `/pr-create` が push しない
- テストの数やカバレッジだけでなく、**動作を壊したら落ち、内部だけを変えても落ちない** ことも必須にしている（[基準と悪い例](issue-base/references/testing.md#良いテストの基準)）
- AI がテストと実装の両方を書く前提で、**期待値は仕様から決める**・**テストを通すためだけのコードを書かない** ことも必須にしている
- `.only` や `.skip` の残り、自前のモジュールの偽物、何も確かめないテスト、テスト中かどうかの判定は、**lint と CI が止める**（`/base-setup` が設定を入れる）
- PJ ごとに `.claude/issue-base.yml` の `testing` でレベルとカバレッジの下限を変えられる。**必須を下げるには理由と期限が要る**
- PJ に固有の書き方は、その PJ のテストのドキュメントに書く

## 構造だけを変えるとき

動作を変えずに作りだけを変える Issue では、`/task-plan` が次の順で計画を立てる（[手順](issue-base/references/refactoring.md)）。

1. 今の動作をテストで固定し、そのテストだけで先にコミットする
2. 不要なコードを削除する
3. 固定したテストを書き換えずに、構造を小さく分けて変える
4. 変更の前後で動作が同じことを確かめる

- 途中で見つけた不具合や機能の不足は一緒に直さず、別の Issue に分ける
- 機能の追加を兼ねた依頼では、Issue を分けることを提案する

## 動作確認と録画の標準ルール

アプリを動かして確かめ、操作の動画を残すための [標準ルール](issue-base/references/app-check.md) も用意している。画面のある PJ では、`/base-setup` で録画する条件・見せる相手・置き場所・映してはいけないものなどを決める。

- 本番を操作しないことと、実在の人の情報や秘密情報を映さないことは、どの PJ でも外せない
- 後から見直すときは `/base-setup app_check` を実行する
- `/task-plan` が動画の要る変更にだけ台本を書き、`/pr-create` が push の前に台本どおり操作して録画する。台本が無ければ録画しない
- 途中で確かめたいときは `/app-check` を実行する。手順はどの PJ でも同じで、起動の方法などの違いは PJ のドキュメントから読む

## 計画での試作と設計案の比較

`/task-plan` は、技術の分かれ目を質問だけで決めない（[決め方](issue-base/references/design-options.md)）。

- 動かせば分かることは、リポジトリの外で小さく試して決める。試作は残さず、条件と結果を Issue の「技術的決定事項」に書く
- 複数のモジュールにまたがる型や構成を新しく決める変更では、2 つの案を比べる。選ばなかった案と理由も残す
- 仕様・好み・費用など、人が決めることはこれまでどおり聞く
- PJ で使わない場合は、`.claude/issue-base/extensions/task-plan.md` に「省略: 「試して決める」」か「省略: 「設計案を比べる」」と理由を書く

## push 前のバグ探し

`/pr-create` は push の前に `/bug-hunt` を行う。実装とは別のエージェントが変更を壊しにいき、もう一度実行しても再現した不具合だけを報告する。

- 画面のある変更では、手元で別に起動したアプリの画面も操作し、連打・戻る・狭い幅・遅い応答などで壊れないかを調べる（[手順](issue-base/references/screen-hunt.md)）。起動できなければ、理由を報告に書く
- 見つかっても自動では直さない。直すか、このまま進めるかを選ぶ
- ドキュメントだけの変更では行わない。その場で断ることもできる
- 途中で確かめたいときは `/bug-hunt` を実行する
- PJ で使わない場合は、`.claude/issue-base/extensions/pr-create.md` に「省略: 「バグ探し」」と理由を書く。画面の操作だけを使わない場合は、`extensions/bug-hunt.md` に「省略: 「画面を操作するバグ探し」」と理由を書く

## 影響範囲と安全の根拠

`/pr-create` は push の前に、変更が差分の外に与える影響を調べ、「この変更が安全だと言える根拠」を 1 つか 2 つに絞って確かめる。結果は PR の `## 影響範囲` に載る（[確かめ方](issue-base/references/impact.md)）。

- 変更の大きさでは省かない。差分の外に影響しなければ「なし（理由）」の 1 行で終わる
- どこまで確かめたかを「操作して確認・実行して確認・読んだだけ・未確認」で書く。未確認があっても push は止めないので、マージする前に見る
- 差分の外が壊れると分かったら push しない。直すか、このまま進めるかを選ぶ
- PJ で使わない場合は、`.claude/issue-base/extensions/pr-create.md` に「省略: 「影響範囲の確認」」と理由を書く

## レビューと検証を抜かさないために

スキルを使わずに作ったコミットがあっても、`/pr-create` が push の前に気づいて、ブランチの差分全体をセキュリティレビューする。PR を作った後の push でも同じ。

- 導入済みの PJ では、更新した後に `/base-setup --check` を実行する。スキルを使う決まりが `CLAUDE.md` にあるか、git フックが有効かを確かめる
- クラウドのセッションには、リポジトリの `.claude/settings.json` のフックが動かないものがある。git フックをそこで有効にしている PJ は、環境のセットアップスクリプトでも有効にする
- スキルが呼ばれなかったときも止めたい PJ は、`/base-setup gate` で次を入れる。入れなければ今までどおり動く
  - push の関門: 検証とレビューを通した記録が無い Claude の push を、git のフックで止める。人の push は変わらない
  - 秘密情報のスキャン: コミット前と CI で、同じ規則（`.gitleaks.toml`）で調べる
- その場で承認を取れない環境でも、省けるのは承認の問いかけだけ。レビュー・検証・フックは省かない

## ドキュメントの更新

実装した後のドキュメントの更新は、すべて `/products-doc-manage` が行う。対象は、プロダクトの仕様・運用手順・構成図・テスト・アプリの動かし方・README（[一覧と更新の条件](issue-base/references/docs-targets.md)）。

- 差分で古くなったところだけを直す。関係のないドキュメントには触らない
- 1 つだけ直すときは `/products-doc-manage readme` のように指定する（`app_check`・`testing` も使える）
- PJ 独自のドキュメントを足す、README を外すなどは、`.claude/issue-base/extensions/products-doc-manage.md` に書く

## 既に同じスキルを入れている PJ の移行

1. 今のスキルをコミットしてから、「導入」のコマンドを実行する。同じ名前のスキルは置き換わる
2. `/base-setup` を実行する。以前のスキルに直接書かれていた PJ 固有の内容も、設定か拡張へ移す候補として出る
3. `.claude/skills/references/` と `.claude/skills/assets/` があれば消す（各スキルの中に入るようになった）
4. `git diff .claude` で、消えて困る内容が無いか確かめる

## このリポジトリを変更するとき

- PJ の名前・顧客名・リポジトリ名を書かない。**このリポジトリは公開されている**
- 複数の PJ で使える変更だけを入れる。1 つの PJ だけの事情は、その PJ の拡張に書く
- 設定項目を足すときは、未設定なら今までどおり動くようにする
- 同じ指示を 2 か所に書かない。ある手順でだけ効く指示はその手順に、複数のスキルで同じ指示は `references/` に、どの手順にも収まらない禁止事項だけを末尾の「ルール」に書く。承認や force push の禁止など安全に関わる指示は、共通仕様にあっても SKILL.md に 1 回は書く
- 変更したら `python3 scripts/check-skills.py` を実行する（参照先の無い見出し・リポジトリ名の直接書き・同じ指示の繰り返しを見つける。PR では CI も実行する）
- `issue-base/<スキル名>/references` と `assets` は、共通の `issue-base/references` と `issue-base/assets` へのシンボリックリンク。共通側だけを編集する。導入時には実体がコピーされる
- `develop` に入れた変更が、次の `npx skills update` で各 PJ に届く
- `issue-base` のスキルの動作・ルール・雛形・設定項目を変えたら、**同じ PR で [更新履歴](issue-base/base-setup/CHANGELOG.md) に版を足す**。誤字や言い回しだけの変更では足さない

### 更新履歴の書き方

- 1 つの PR につき 1 つの版にし、一番上の版に 0.1 を足した番号にする（1.9 の次は 1.10）。ほかの PR が先に同じ番号でマージされたら、後からマージする側が番号を 1 つ進める
- 「一覧」に 1 行と、詳細の節を足す。「コミット」は 1.8 以前を調べるためのものなので `—` でよい
- 導入済みの PJ の立場で書く。「更新すると変わること」には、何もしなくても変わる動作を、「やること」には、対象・実行するコマンド・行わないとどうなるかを書く
- 「やること」がある版には、済んだことを見分ける方法（「できたか確かめる」）も書く。`/base-setup` がこれで判定するので、PJ のファイルを見て分かる形にする
- 設定・雛形・lint・フック・CI・新しいスキルは、更新しただけでは PJ に入らない。必ず「やること」に書く
