---
name: base-setup
description: Guides the first-time setup of the issue-base skills in a repository by detecting what it can, asking for the rest one question at a time, writing the config and project extensions, installing the standard testing and app-check rules, and running the configured checks to prove the setup works. After the skills are updated, compares the changelog with the repository and lists what still needs to be done. Triggers when the user asks to set up or reconfigure these skills, "スキルのセットアップをして", "初期設定をして", "テストのルールを入れて", "動画の撮り方を決めて", "設定が動くか確認して", "スキルを更新した後にやることを教えて", or invokes /base-setup.
---

# Base Setup

`issue-base` のスキル群を使うための初期設定を、**調べられることは調べ、残りだけを質問しながら** 埋めるスキル。
設定ファイルを書いて終わりにせず、設定したコマンドと GitHub の操作が実際に動くことを確かめるまでを担当する。
何度実行してもよい。2 回目以降は、足りない項目と動かない項目、**スキルの更新で加わったのにまだ取り入れていないもの** だけを扱う。

テストと、動作確認・録画には **標準のルールを用意してあり**、必須のものは理由と期限なしには外せない。PJ ごとの違いは設定で表す。

> **共通仕様**（このスキルの `references/` にある）
> - [`config.md`](references/config.md) — 設定項目の一覧・自動検出・検証コマンドの書き方
> - [`extensions.md`](references/extensions.md) — PJ ごとの拡張の置き場所と書き方
> - [`gh-conventions.md`](references/gh-conventions.md) — `gh` 操作・承認フロー・質問の作法・共通エラー
> - [`issue-sections.md`](references/issue-sections.md) — Issue テンプレートに必要なセクション・ラベルの既定
> - [`follow-ups.md`](references/follow-ups.md) — 追従ルールの書き方
> - [`testing.md`](references/testing.md) — 標準のテストルールと、必須・推奨のレベル
> - [`app-check.md`](references/app-check.md) — 動作確認と録画の標準ルール（画面のある PJ）
> - [`CHANGELOG.md`](CHANGELOG.md)（`references/` ではなく、このスキルの直下） — 更新履歴。版ごとの「やること」
> - 必要になったときだけ: [`docs-targets.md`](references/docs-targets.md) / [`risk-assessment.md`](references/risk-assessment.md) / [`architecture-diagram.md`](references/architecture-diagram.md)
>
> これらが読めない場合は、インストールが壊れている。README の導入コマンドで入れ直すよう案内して中断する。

## 起動方法

- `/base-setup` — 初期設定を最初から最後まで行う。設定が既にあれば、足りないところと、更新履歴の「やること」でまだのものだけ聞く
- `/base-setup <項目>` — その項目だけを見直す（例: `testing`、`app_check`、`verify`、`gate`、`project`、`docs`）
- `/base-setup --check` — 何も書き換えず、手順 1、手順 2 の「更新履歴との照合」、手順 5 の確認だけを行う
- 「スキルのセットアップをして」「設定が動くか確認して」など自然言語での依頼

---

## 実行フロー

**前提の確認 → 自動検出 → 質問 → まとめて承認 → 書き込み → 動作テスト → 報告** の順で動く。

最初に全体の段階を示し、質問のたびに「3/7 テストと検証コマンド」のように今の位置を添える。

### 1. 前提の確認

| 確認すること | 方法 | 満たさないとき |
|-------------|------|---------------|
| git リポジトリのルートで、`origin` が GitHub を向いている | `git rev-parse --show-toplevel` / `git remote -v` | ルートへの移動、または remote の設定を案内する |
| `gh` が使える | `gh auth status` | `gh auth login` を案内する |
| リポジトリを読める | `gh repo view --json nameWithOwner,defaultBranchRef,viewerPermission` | アカウントと権限の確認を案内する |
| スキルが揃っている | `.claude/skills/` に `issue-create` `spec-analyze` `task-plan` `bug-fix` `bug-hunt` `app-check` `commit` `products-doc-manage` `pr-create` があり、それぞれに `references/` がある。入れないと決めて `changelog_skip` か拡張の「省略」に書いたものは除く | README の導入コマンドを案内する |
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
| テストの設定・CI・既存のテストのモックの対象・テストのドキュメント | 標準のテストルールをどこまで満たしているか |
| 起動の手順、開発用のユーザーと初期データ、E2E の部品、録画の手順やスクリプト、`.gitignore`、`ffmpeg` の有無 | 動作確認の 5 段階（`references/app-check.md`「確認の流れ」）のうち、既にあるものと足りないもの |
| `git log --oneline -20`・`git branch -r` | コミットの言語、ブランチの命名 |
| `.githooks/`・`.husky/`・`lefthook.yml`・`.pre-commit-config.yaml`、`git rev-parse --git-path hooks`、`.claude/settings.json` の `hooks` | git フックの有無と中身、有効にしている方法、使う道具 |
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

#### 更新履歴との照合

スキルを更新しても、lint の設定や新しいスキルは PJ に入らない。引数なしの `/base-setup` と `--check` では、必ず [`CHANGELOG.md`](CHANGELOG.md) の全文を読み、**すべての版** の「やること」を古い版から順に PJ の今の状態と照らし合わせる。
`.claude/issue-base.yml` がまだ無い初回は、手順 3 の質問で同じ内容を扱うので行わない。

| 判定 | 条件 |
|------|------|
| 済み | 「できたか確かめる」の状態になっている。根拠（ファイルと行）を示せる |
| 対象外 | 「対象」に当てはまらない（画面の無い PJ など） |
| 見送り | 設定の `changelog_skip` にある。または、使わないと決めた記録がほかにある（`app_check: false`、`gate: false`、理由と期限のある `testing.rules` の引き下げ、拡張の「省略」） |
| 任意 | 「任意」と書かれていて、まだ入れていない |
| **まだ** | 上のどれでもない。判断できないときも「まだ」とし、分からない点を書く |

「まだ」と「任意」を、次の表で示す。ほかは件数だけでよい。「まだ」が無ければ「更新後にやること: なし」と書く。

```
更新後にやること（スキルの版: 1.9）

| 版 | 判定 | やること | 行わないと |
|----|------|---------|-----------|
| 1.7 | まだ | 静的検査を入れる（`/base-setup testing`） | スキルを使わない変更で違反が止まらない |
```

- MUST: 前に更新した版や、前回の実行を理由に、古い版を飛ばさない。済んだかどうかは PJ の今の状態だけで決める
- MUST: 確かめる方法がファイルの書き換えやコマンドの実行を伴うとき（`.only` を書いて lint を落とすなど）は、ここでは行わず、設定とファイルを読んで判定する
- MUST: `--check` では表を示すだけにし、質問も書き込みもしない
- 引数なしでは、「まだ」を手順 3 の当てはまる段階で 1 つずつ聞く（既にその段階で聞くものと重ねない）。選択肢は次の 3 つ
  - `今、行う` — 手順 4 で入れる。スキルの追加など、ユーザーが実行するコマンドは示して待つ
  - `後で行う` — 何も書かず、報告に残す。次の実行でまた知らせる
  - `この PJ では行わない` — 理由を聞き、`changelog_skip` に書く（`references/config.md`「更新後にやることの見送り」）。`testing`・`app_check`・`gate` のように、使わないことを書く場所が既にあるものは、そちらに書く

### 3. 質問

表で「未定」の項目と、検出では決められない次の項目を、**1 つずつ** `AskUserQuestion` で聞く。
推奨の選択肢を先頭に置き、選ぶと何が変わるかを一言添える。答えが出ている項目は飛ばす。

#### 1/7 基本

ベースブランチとマージ戦略。候補が複数あるときだけ聞く。

#### 2/7 PJ 管理

- Issue を GitHub Projects に紐づけるか。紐づけるなら、どのプロジェクトか
- 紐づける場合、Status や Iteration などの運用があるか。`gh project field-list <番号> --owner <owner> --format json` で実在するフィールドと選択肢を示して聞く
- Issue の種別とラベルの対応。`gh label list` に無いラベルは、作るか、付けないかを聞く

フィールドの運用は設定項目に無いため、`extensions/common.md` に書く。

#### 3/7 テストと検証コマンド

標準のテストルール（`references/testing.md`）を既定で使う。次の順に進める。

1. **現状との差を示す。** ルールごとに「満たしている / 満たしていない / 対象外」を、根拠（ファイルと行、実際のコマンド）と一緒に表にする
2. **満たしていない `must` を 1 つずつ聞く。** 選択肢は次の 3 つ
   - `今、整える` — 手順 4 で仕組みを入れる
   - `期限を決めて後で整える` — `level: should` に下げ、理由と期限を設定に書く。整える作業は、セットアップの後に `/issue-create` で `[基盤]` の Issue にする
   - `この PJ では使わない` — `level: off` にし、理由と `until: none` を設定に書く
3. **PJ として厳しくしたいものを 1 回だけ聞く。** `should` のルールから `must` に上げるものと、カバレッジの下限（既定 80%）
4. **検証コマンドを決める。** 見つかったコマンドを `verify` に割り当てる。インテグレーションテストと E2E は、必要な環境・作り直すデータ・かかる時間を確認し、毎回実行するか、特定のファイルが変わったときだけ（`paths`）かを聞く

- MUST: `must` の一覧と、下げると何が守られなくなるかを示してから聞く。まとめて下げる選択肢を出さない
- MUST: `behavior-tests` は、既存のテストをすべて調べず、層ごとに数件を見て傾向を示す。このルールが push を止めるのは、これから足す・変えるテストだけなので、既存の違反を理由に引き下げを勧めない。直す作業は Issue にすることを提案する
- MUST: 既存のコードのカバレッジが下限に届かない場合は、**今の値を実測して** 示す。`期限を決めて後で整える` では、`coverage` を今の値（小数点以下切り捨て）にして、それより下がらないようにする

#### 4/7 動作確認と録画

画面のある PJ だけで行う。画面が無ければ聞かずに飛ばし、`app_check` を書かない。

1. **現状を示す。** 確認の流れの 5 段階ごとに、「ある（場所）/ 一部だけ / 無い」を表にする。複数のドキュメントに分かれていれば、すべての場所を書く
2. **取り決めを使うか聞く。** 使わない場合は `app_check: false` と書いて次へ進む（次の実行で同じことを聞かないため）。「後で決める」なら書かない
3. **録画の取り決めを聞く。** `references/app-check.md`「PJ ごとの設定」の既定値を 1 つの表で示し、変えるものだけを決める。次の 3 つは、表の確認で済ませず 1 つずつ聞く
   - どういう変更のときに録るか（`video.when`）。録画しないことも選べる
   - 誰に、どこで見せるか（`video.share`）。リポジトリに入れるか（`video.commit`）。リポジトリや PR が公開なら、そのことを添える
   - 標準ルールのほかに、映してはいけないものがあるか
4. **足りない段階を埋める。** 使うユーザー、データの用意、片付けで戻すもののうち、調べて分からないものだけを聞く
5. **ルールのレベルを変えるか、1 回だけ聞く。** `safe-target` と `no-real-data` は下げられないことを添える

- MUST: 既に録画の手順がある PJ では、目的（顧客への報告など）と道具を確かめ、置き換えるか、別の目的として並べるかを聞く

#### 5/7 ドキュメント

- プロダクトドキュメントを使うか、置き場所はどこか
- 実装に合わせて更新したい PJ 独自のドキュメントがあるか（`docs/` などで見つけたものを候補に示す）。あれば `extensions/products-doc-manage.md` に「対象のドキュメント」の表で書く（`references/docs-targets.md`「PJ ごとに変える」）
- 反映する時点（`docs_timing`）。実装と同じコミットに含めるなら `before_commit`、push の前にまとめるなら `before_push`

#### 6/7 追従ルール

`CLAUDE.md` や以前のスキルから見つけた「あるファイルを変えたら別のファイルも変える」ルールを示し、`follow_ups` に入れるものを聞く。見つからなければ、そういうルールがあるかを 1 回だけ聞く。

#### 7/7 進め方の好み

- コミットと PR をスキルで行う決まりを `CLAUDE.md` に足すか（下の「スキルを必ず使う決まり」。既に同じ内容があれば聞かない）
- push の関門と秘密情報のスキャンを入れるか（下の「push の関門とスキャンを入れる」）。**入れるのを勧め**、どちらか片方だけも選べることと、次を添える。`gate: false` なら関門を聞かない
  - 関門: 検証とレビューを通した記録が無い Claude の push を止める。コミットを足すたびに検証をやり直すので、その時間（`verify` の合計の目安）も示す。人の push は変わらない
  - スキャン: コミット前と CI で、同じ規則で調べる。人のコミットにも効く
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
| テストの仕組み | 手順 3 で「今、整える」を選んだもの。下の「テストの仕組みを入れる」に従う |
| 動作確認のドキュメント | `app_check` を使うときだけ。[`templates/app-check.md`](templates/app-check.md) を土台に、置き場所は `<docs_root>/app-check.md`（`docs_root` を使わない PJ では `.claude/issue-base/app-check.md`）を既定とする。今ある手順はリンクにする。「見せ方の一覧」には、よく使う画面を 3 つまで、実際のコードから行き方と結果を調べて書く |
| `.gitignore` | `video.commit` が `false` で、`video.dir` がまだ対象外になっていないときだけ 1 行足す |
| `scripts/push-gate.sh`・`scripts/secret-scan.sh`・`.gitleaks.toml`・git フック・CI | 手順 3 で入れると答えたものだけ。下の「push の関門とスキャンを入れる」に従う |
| `CLAUDE.md` | 手順 3 で足すと答えたときだけ、「スキルを必ず使う決まり」を末尾に足す。無ければ作る |
| `.github/ISSUE_TEMPLATE/feature.md` | 使えるテンプレートが無いときだけ `assets/feature.md` を置く |

- MUST: 既存の `.claude/issue-base.yml` は、足りないキーの追記と、手順 3 でユーザーが変えると答えた値の変更だけを行い、コメントを残す
- MUST: 既存の Issue テンプレートに `# spec-analyze で記載` と `# task-plan で記載` が無い場合は、追記するか、別のファイルとして置くかを確認する
- MUST: 存在しないラベルの作成（`gh label create`）は、名前を示して承認を得てから行う
- MUST: `.claude/issue-base.yml` と `extensions/` に、トークン・パスワード・個人情報を書かない
- NEVER: `.claude/skills/` の中を書き換える
- MUST: テストと動作確認のドキュメントは、**無いときに作る** のと、取り決めを変えたときにかかわる箇所を直すのだけを行う。コードの変化で古くなった記述は `/products-doc-manage testing`・`/products-doc-manage app_check` を案内する
- プロダクトドキュメントの雛形は、このスキルでは作らない。手順 6 で `/products-doc-manage --init` を案内する

#### スキルを必ず使う決まり

スキルは呼ばれなければ働かず、レビューや検証が抜けても何も失敗しない。会話の最初から読まれる `CLAUDE.md` に書いておく。

```markdown
## コミットと PR

- コミットは必ず `/commit`、push と PR の作成は必ず `/pr-create` で行う。PR を作った後の push も同じ。クラウドやプロジェクトのスレッドでも省かない
- その場で承認を取れないときは、承認の取り方だけを変える（`.claude/skills/commit/references/gh-conventions.md`「その場で承認を取れない環境」）
- `--no-verify`、フックの無効化、GitHub の API でのコミットで、確認を避けない
- 最初のコミットの前に git フックが有効か確かめる。無効なら `<有効にするコマンド>` を実行する
```

- 最後の行は、git フックがある PJ だけに入れ、コマンドを実際のものにする
- MUST: 既にある記述は変えず、足りない行だけを足す

#### push の関門とスキャンを入れる

| 入れるもの | 雛形 | 置き場所 |
|-----------|------|---------|
| push の関門 | [`push-gate.sh`](templates/push-gate.sh) | `scripts/push-gate.sh`。pre-push フックから `./scripts/push-gate.sh pre-push` を呼ぶ。設定に `gate` を足す（`references/config.md`「push の関門」） |
| コミット前のスキャン | [`secret-scan.sh`](templates/secret-scan.sh)・[`gitleaks.toml`](templates/gitleaks.toml) | `scripts/secret-scan.sh` と `.gitleaks.toml`。pre-commit フックから `./scripts/secret-scan.sh staged` を呼ぶ |
| CI のスキャン | [`ci.yml`](templates/ci.yml) の `secret-scan` ジョブ | 既存の CI に足す。必須チェックを変えずに効かせたい PJ では、既に必須のジョブの手順に入れる（checkout の `fetch-depth: 0` も要る） |

- MUST: フックの置き場所は今の仕組みに合わせる。husky・lefthook などがあれば、その設定に 1 行足す（pre-push には標準入力を渡す。lefthook は `use_stdin: true`）。無ければ `.githooks/` に置き、`git config core.hooksPath .githooks` で有効にする。Node.js の PJ なら `package.json` の `prepare` に入れると、ほかの人の clone でも有効になる
- MUST: `core.hooksPath` を変える前に、今の `git rev-parse --git-path hooks` にあるフックが使われなくならないか確かめる
- MUST: スクリプトとフックに実行権限を付ける（`git add --chmod=+x`）
- MUST: 既に秘密情報のスキャンがある PJ では、置き換えず、CI でも同じ規則で動いているかだけを見る。`.gitleaks.toml` も上書きしない
- MUST: `gate` を入れるときは、`verify` に実際の検証コマンドが書かれていることを確かめる。関門は `verify` の名前をすべて求める
- `push-gate.sh` の `EXEMPT` は空のままを既定とする。文書だけの変更で検証を省きたい PJ でだけ、動作に影響しない場所に絞って書く。スキル集や、文書から作るサイトのように、Markdown が動作を決める PJ では書かない
- MUST: `.gitleaksignore` がある PJ では、中身を `.gitleaks.toml` の `[[allowlists]]` に理由付きで移す（スクリプトは `.gitleaksignore` があると止まる）
- 関門が見るのは push する最後のコミットの中身だけ。途中のコミットにだけあった秘密情報は、スキャンで見つける。両方を入れるのを勧める
- スキャンを入れる前からある値は見つからない。過去の履歴も調べるかをユーザーに聞く
- 止められないもの（`--no-verify`、フックの無効化、GitHub の API でのコミット、行っていないレビューの記録）があることを伝え、「スキルを必ず使う決まり」も一緒に入れる

#### テストの仕組みを入れる

雛形は `templates/` にある。TypeScript（Vitest / Playwright / GitHub Actions）用なので、別の言語や道具を使う PJ では **同じルールを満たす設定** を、その道具の書き方で作る。

| 守るルール | 入れるもの | 雛形 |
|-----------|-----------|------|
| `coverage`・`unit-without-env`・`isolated-db`・`integration-for-db` | ユニットとインテグレーションを分けたテストの設定と、カバレッジの下限 | [`vitest.config.mts`](templates/vitest.config.mts) |
| `e2e-main-flows`・`no-hidden-failures`・`mobile-viewport` | E2E の設定 | [`playwright.config.ts`](templates/playwright.config.ts) |
| `behavior-tests`・`boundary-mocks`・`no-hidden-failures`・`no-test-gaming` のうち、機械で見分けられるもの | 静的検査の設定。`BOUNDARIES` をテストのドキュメントの境界と同じにする | [`eslint.testing.mjs`](templates/eslint.testing.mjs) |
| `ci-gate`・`unit-without-env` | CI。test ジョブには環境変数を渡さない | [`ci.yml`](templates/ci.yml) |
| `boundary-mocks`・`coverage-map`・`spec-expectations`・`no-test-gaming` | テストのドキュメント。境界の一覧を実際のコードから埋め、「AI がテストを書くとき」を載せる | [`testing.md`](templates/testing.md) |

- MUST: 既にある設定は置き換えず、足りない部分だけを足す。パス・パッケージ管理の道具・Node.js の版・ベースブランチは PJ に合わせる
- MUST: `verify` と CI が実行するテストのコマンドで、カバレッジの下限が判定されるようにする（下限を設定に書いただけでは、判定されない道具がある）
- MUST: 静的検査を入れたら、`.only`・境界でない自前のモジュールの `vi.mock`・アプリのコードでの `NODE_ENV === "test"` を 1 つずつ一時的に書き、`verify.lint` が失敗することを確かめてから消す。PJ に `no-restricted-syntax` が既にあれば、片方が効かなくなるので 1 つにまとめる
- MUST: 静的検査で既存の違反が出たら、件数と内容を示し、直すか、今ある分だけを記録して通すか（ESLint 9.24 以降は `eslint --suppress-all` で `eslint-suppressions.json` に残る）を聞く。新しい違反は止まる。ルールを消して通さない
- MUST: 使わない層の設定は入れない。DB を使わない PJ にインテグレーションテストの設定を置かない
- MUST: 入れるパッケージと変更するファイルを先に示し、承認を得る。版は、入れる時点の安定版を確認して決める
- MUST: 入れた層ごとに、**実際のコードを確かめるテストを 1 件** 書く。`references/testing.md`「良いテストの基準」を満たし、必ず成功するだけのテストにしない
- MUST: 境界の一覧にするのは、外部とつながる場所だけ。今のテストが自前のモジュールを偽物にしていても、それを境界に数えない。既存の違反は件数を示し、直す作業を Issue にすることを提案する
- MUST: `ci-gate` のために CI の結果をマージの必須チェックにするには、リポジトリの管理者の設定が要る。設定する場所（Settings → Rules）と、対象のジョブ名を案内する。ユーザーの承認なしに変えない
- テストのドキュメントの置き場所は `<docs_root>/testing.md` を既定とし、`testing.doc` に書く。`CLAUDE.md` から読み込む 1 行を足すことを提案する。スキルを使わずに実装するときにも、「AI がテストを書くとき」が読まれるようにするため
- 既にテストのドキュメントがあり、「AI がテストを書くとき」に当たる内容が無ければ、雛形のその節だけを足すことを提案する

### 5. 動作テスト

設定が実際に使えることを確かめる。結果は **成功 / 失敗 / 未実施（理由）** で記録する（13 は「警告」、14 は「未設定」も使う）。

| # | 確認すること | 方法 |
|---|-------------|------|
| 1 | 設定ファイルが YAML として読める | 手元にある YAML を読めるコマンドで読む。無ければ目視とし、その旨を記録する |
| 2 | ベースブランチが実在する | `git fetch origin <base>` |
| 3 | 設定したパスが実在する | `issue_template`・`docs_index`・`docs_root`・`follow_ups` の `paths`・図の `sources` を調べる。glob は 1 件以上一致するか |
| 4 | ラベルが実在する | `labels` の値を `gh label list --limit 200` と突き合わせる |
| 5 | Projects を読める | `gh project view <番号> --owner <owner>`。拡張に書いたフィールド名と選択肢も突き合わせる |
| 6 | Issue テンプレートに必要な見出しがある | `references/issue-sections.md` の見出しと突き合わせる |
| 7 | 検証コマンドが通る | `verify` の各項目を、書いた順に実際に実行する |
| 8 | テストルールが設定どおりか | `must` のルールごとに「守る仕組み」が実在するか確かめる。`reason` / `until` の無い引き下げと、期限を過ぎた引き下げが無いか |
| 9 | カバレッジの下限が効く | 下限を一時的に 100% にして実行し、テストのコマンドが失敗することを確かめる（実測が 100% の場合は設定の確認だけでよい）。設定ファイルは変えず、コマンドの引数で渡す |
| 10 | 追従ルールのコマンドが動く | `follow_ups` の `run` を実行し、`outputs` に意図しない差分が出ないか見る |
| 11 | 動作確認の取り決めが設定どおりか | `app_check` があるときだけ。`doc` が実在し、5 段階が `<...>` のまま残っていないか。下げられないルールの引き下げと、`reason` / `until` の無い引き下げが無いか |
| 12 | 動作確認と録画ができる | `app_check` があるときだけ。`/app-check` の手順（手順 1 の承認は下の一覧で得る）で、`doc` のとおりに起動し、「見せ方の一覧」の行き方をたどる。データを変えない操作（画面を開いて移動するなど）を 10 秒ほど録る。`video: false` なら画面の画像を残す。映っている内容を確かめ、片付けた後も証拠が残り、`git status` に出ないこと（`commit: true` の場合を除く）を見る |
| 13 | git フックが有効か | git フックがある PJ だけ。下の「git フックの確認」に従う |
| 14 | スキルを使う決まりが読まれるか | `CLAUDE.md`（読み込んでいるファイルを含む）に、コミットと PR をスキルで行う決まりがあるか。無ければ「未設定」とし、`/base-setup` で足せることを伝える |
| 15 | push の関門が効くか | `gate` があるときだけ。使い捨ての clone（送り先はローカルの bare リポジトリ）で、記録なしの push が止まる・記録があれば通る・人の push（`env -u CLAUDECODE git push`）は止まらない、の 3 つを見る。記録を作る検証は `true` に置き換えてよい。**GitHub には push しない** |
| 16 | 秘密情報のスキャンが効くか | スキャンがあるときだけ。使い捨ての clone で、その場で作った偽のトークンをステージし、コミットが止まることを見る。値をファイルや報告に残さない |

- MUST: 7・9・10・12 は、実行するコマンドの一覧を示して承認を得てから実行する。データを作り直すもの、時間のかかるものは、その旨を添える
- MUST: 12 で使う録画のスクリプトは、PJ に既にあるものか、スクラッチパッドに置いた一時的なものを使う。撮った動画はユーザーに見せ、見やすさを確かめてもらう
- MUST: `cleanup` があれば、成否にかかわらず最後に実行する。`paths` や `when` の条件は、このテストでは無視して実行する
- MUST: 失敗したら、**設定の誤り**（コマンド名・パス）、**環境の不足**（コンテナ未起動・依存の未インストール）、**元からのコードの失敗** のどれかを切り分ける
  - 設定の誤りは、修正案を示して承認を得て直し、その項目だけをやり直す
  - 環境の不足は、必要な操作を案内する
  - 元からのコードの失敗は、このスキルでは直さない。Issue にすることを提案する
- MUST: テストで生まれた差分は元に戻してよいか確認する。書き込み前からあった変更には触れない
- NEVER: テストを通すために、検証コマンドを弱めたり、失敗する項目を黙って外したりする
- NEVER: 確認のために Issue や PR を実際に作る（ユーザーが頼んだ場合を除く）

#### git フックの確認

1. `git rev-parse --git-path hooks` の場所に、PJ が用意したフック（`pre-commit`・`pre-push` など）があり、実行できるか（`test -x`）を見る。husky や lefthook などを使う PJ では、その道具が作る入口があるかを見る
2. フックが呼ぶコマンドが、この環境にあるかを見る（`command -v` など）。フックが自分で道具を入れる場合は、そのことを書く
3. 有効にしている方法を調べる。**Claude Code のフック（`.claude/settings.json` の `SessionStart` など）だけに頼っている場合は「警告」** とする。クラウドのセッションには、リポジトリの Claude Code のフックが動かないものがある（プロジェクトのスレッド、複数のリポジトリを開いたセッション。[公式の説明](https://code.claude.com/docs/en/settings#settings-in-cloud-sessions)）

無効か警告のときは、次を案内する。

- この clone で有効にするコマンド（PJ にあるもの。無ければ `git config core.hooksPath <フックの場所>`）
- クラウドの環境を使う PJ では、環境のセットアップスクリプトにも有効にする処理と道具の導入を足すこと。`core.hooksPath` なら `git config --system core.hooksPath <フックの場所>` でよい。ただし、その環境で開くすべてのリポジトリで、同じ場所にあるフックが動くようになる。信頼できないリポジトリも開く環境では使わず、clone ごとに有効にする
- 上の「スキルを必ず使う決まり」の最後の行

- MUST: `--check` では状態を示すだけで、`git config` を変えない
- NEVER: husky や lefthook などが管理している `core.hooksPath` を上書きする

### 6. 報告

```
セットアップ結果: 完了 / 一部未完了

| 確認 | 結果 | 補足 |
|------|------|------|
| 設定ファイル | 成功 | |
| verify.e2e | 未実施 | Docker が起動していない |

更新後にやること: <まだのもの。無ければ「なし」>
後で決める項目: <あれば>
```

- MUST: 失敗・未実施・警告・未設定か、更新履歴の「まだ」が 1 つでもあれば「一部未完了」とし、完了させるために必要な操作を書く
- 次の順で案内する
  1. `/commit` で設定をコミットする（`.claude/` と `skills-lock.json`。変えた場合は `CLAUDE.md`、置いた場合は Issue テンプレートも）
  2. プロダクトドキュメントを使うが、まだ無い場合は `/products-doc-manage --init`
  3. 最初の機能を `/issue-create` で起票する
- 設定を後から変えるときは、`/base-setup <項目>` か、ファイルの直接編集でよいことを伝える
- 実装に合わせたドキュメントの更新は、README も含めて `/products-doc-manage` が行うことを伝える

---

## ルール

- MUST: 調べれば分かることを質問しない。質問は 1 つずつ行う
- MUST: 書き込み・コマンドの実行・GitHub への変更の前に、内容を示して承認を得る
- MUST: 実行していない確認を「成功」と書かない
- MUST: PJ 固有の内容は `.claude/issue-base.yml` か `.claude/issue-base/extensions/` に書く
- NEVER: 既存の設定値やコメントを、確認なしに変える・消す
- NEVER: コミットや push をこのスキルの中で行わない
