# 動作確認と録画の標準ルール（issue-base 共通）

アプリを実際に動かして確かめ、必要なときは操作の動画を残すための標準ルール。設定に `app_check` があるときに効く（`/base-setup` が書く）。
`app_check` が無い PJ と `false` の PJ、画面の無い PJ では適用しない。

E2E は「前からある動きが壊れていないか」を毎回自動で調べるもの、動作確認は「今回の変更がどう動くか」を人に見せるもの。
操作の部品（ログインなど）は共有してよいが、片方をもう片方の代わりにしない。

---

## 確認の流れ

| 段階 | 行うこと | PJ のドキュメントに書くこと |
|------|---------|---------------------------|
| 1. 起動 | 手元の環境を立ち上げる | コマンド、初回と 2 回目以降の違い |
| 2. 状態の確認 | 操作してよい状態か確かめる | 使える状態の見分け方、確認先の URL |
| 3. 操作 | 利用者と同じ道すじで動かす | 使うユーザー、データの用意、操作の道具 |
| 4. 証拠の保存 | 動画・画面・出力を残す | 置き場所、録画のコマンド |
| 5. 片付け | 始める前の状態に戻す | 戻すものと、残すもの |

---

## ルール

レベルは `must`（必須）・`should`（推奨）・`off`（使わない）。PJ はこの既定から変えるものだけを設定に書く。

| ID | 既定 | ルール |
|----|------|-------|
| `safe-target` | must | 手元か、確認専用の環境だけを操作する。本番と、ほかの人が使っている環境を操作しない |
| `no-real-data` | must | 実在の人・会社の情報と、パスワード・トークンなどの秘密情報を映さない。架空のデータを使い、ログインは録画を始める前に済ませる |
| `ready-first` | must | 操作の前に、確かめたい版のコードが動いていて、画面が使える状態であることを確かめる |
| `real-path` | must | 利用者と同じ画面の操作で確かめる。DB の書き換えや内部の関数の呼び出しで、結果だけを作らない（前提のデータを用意する場合を除く） |
| `action-and-result` | must | 操作と、その結果の両方を残す。最後の画面だけを証拠にしない |
| `honest-result` | must | 確かめられなかったものは「未確認」とし、理由を書く。別の操作で代えた場合は、代えたことを書く |
| `own-cleanup` | must | 自分が起動したものと、自分が作ったデータだけを片付ける。証拠は消さない |
| `video-on-purpose` | should | 録画は、見せる操作の台本があるときだけ行う。台本を書く基準は `video.when` |
| `short-video` | should | 1 本に流れは 1 つ。`video.max_seconds` に収め、長くなる流れは分ける |
| `watchable` | should | 人が目で追える速さで操作し、結果の画面で 1 秒以上止める。録った後に、画面が空でないことと、操作と結果が映っていることを確かめる |
| `saved-value` | should | 保存する操作は、開き直した画面でも値が残っていることまで見せる |
| `link-existing` | should | PJ に今ある手順は書き写さず、リンクでつなぐ。無いものだけを書く |

- MUST: `must` を満たさない動画や結果は、確認の証拠として使わない
- MUST: `safe-target` と `no-real-data` は、どの PJ でも下げない
- MUST: ほかの `must` を下げるときは、`testing.md`「PJ ごとの設定」と同じく `reason` と `until` を書く。どちらかが無い引き下げは無効とし、`must` として扱う

---

## PJ ごとの設定

```yaml
app_check:
  doc: docs/products/app-check.md   # 動かし方のドキュメント（確認の流れの 5 段階）
  video:
    when: 画面の見た目か操作の流れが変わるとき   # /task-plan が台本を書く基準
    viewports: [desktop]            # desktop | mobile。両方なら 1 本ずつ録る
    max_seconds: 90                 # 1 本の長さの上限
    format: mp4                     # mp4 | webm
    dir: .artifacts/videos          # 保存する場所
    commit: false                   # リポジトリに入れるか
    share: 完了の報告に添付する        # 誰に、どこで見せるか
    keep: PR をマージするまで          # いつ消してよいか
  rules:                            # 既定から変えるものだけ書く
    saved-value: must
```

- `video` の項目を省略したら、上の例の値を使う。録画しない PJ は `video: false` と書く
- MUST: `commit: false` なら、`dir` を `.gitignore` に入れる
- 値で表せないこと（起動の手順、使うユーザー、片付け方など）は `doc` に書く。パスワードは書かず、置いてある場所だけを書く

---

## 録画の方法

**既にある道具を優先する。** E2E に Playwright を使っている PJ では、Playwright で録ると、ログインの部品をそのまま使える。

```js
const size = { width: 1280, height: 720 };          // mobile は 375 x 667
const browser = await chromium.launch({ slowMo: 500 });
const context = await browser.newContext({
  viewport: size,
  recordVideo: { dir, size },                       // size を省くと縮小される
  // storageState: "<ログイン済みの状態のファイル>",   // ログインは録画の外で済ませる
});
const page = await context.newPage();
try {
  // 台本の操作。結果が出るのを待ち、見せたい結果ごとに止めてから次へ進む
  await page.waitForTimeout(1500);
} finally {
  await context.close();                            // 閉じた時点で動画が書き出される
  await page.video().saveAs(`${dir}/<名前>.webm`);
  await page.video().delete();                      // 自動で付いた名前の元ファイルを消す
  await browser.close();
}
```

```bash
# mp4 に変換する（スマートフォンでも再生しやすい）
ffmpeg -y -i <名前>.webm -c:v libx264 -pix_fmt yuv420p -movflags +faststart <名前>.mp4
# 1 秒ごとの画面を 1 枚に並べ、映っている内容を確かめる（4x6 で 24 秒分。長さに合わせて増やす）
ffmpeg -y -i <名前>.mp4 -vf "fps=1,scale=480:-2,tile=4x6" -frames:v 1 <名前>.png
```

- Playwright の録画は WebM だけなので、`format: mp4` には `ffmpeg` が要る。無い環境では WebM のまま残し、そのことを報告に書く
- ファイル名は `<Issue 番号>-<流れ>-<画面の幅>` とする（例: `12-create-item-desktop.mp4`）。PJ に決まりがあれば、それに従う

---

## 各スキルでの扱い

- `/base-setup` — 取り決めを聞いて設定と `doc` を書き、短い録画を 1 本撮って動くことを確かめる
- ほかのスキルは、まだこの設定を読まない。`/task-plan` の台本と `/pr-create` の録画は、対応した時点でここに書く
