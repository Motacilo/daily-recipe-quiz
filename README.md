# レシピクイズ（daily_recipe_quiz）

毎日1問、材料が隠れた「穴あきレシピ」から料理名を当てるWebゲーム（TypeScript + Vite）。企画は `docs/企画設計書_v0.2.md`（v0.1 はヒント6段階の旧案）。

## 使い方

```bash
npm install
npm run dev        # 開発サーバー
npm test           # 問題データの検証・ロジック・画面のテスト
npm run build      # 型チェック + 本番ビルド（dist/）
```

## 構成

- `data/questions.json` … 問題データ（出題順に並べる。先頭が最初の日）。スキーマは `src/core/types.ts`
- `src/config.ts` … `TEST_MODE`
- `src/core/` … ゲームの中核（DOM 非依存）
  - `normalize.ts` 入力の正規化（全角半角・カナ・長音・小書き文字）
  - `judge.ts` 判定（正解 / おしい / 不正解）
  - `date.ts` 日本時間の日付、出題する問題の選び方（`START_DATE` から1日1問、使い切ったら先頭に戻る）
  - `game.ts` 1問ぶんの進行（穴の埋まり方、得点、同じ答えの再入力は回数を使わない）
- `src/ui/` … 画面（今日の問題・結果・遊び方）と `localStorage` 保存（キー `daily-recipe-quiz-v1`）
- `assets/image/` … 効果音（mp3。正解・不正解・ボタン）。`src/ui/sound.ts` が鳴らす。回答の「答える」ボタンでは、ボタン音を鳴らさない
- `tests/` … Vitest（画面のテストは jsdom）。問題データの検証も含む

## 友人テスト用の問題一覧

`node scripts/make-test-sheet.mjs` で、`docs/友人テスト用_問題一覧.html` を作る（ブラウザで開く）。答えとヒントは折りたたまれていて、問題を直したら作り直す。印刷すると、答えとヒントは出ない。

## 公開日

- 出題の起点は `src/core/date.ts` の `START_DATE`。公開日に合わせて変える。

## 問題の書き方

- `steps`: レシピの工程。材料や調味料にしたい所を `{0}` `{1}` … と書く。同じ番号は同じ材料（画面では ①②… で示す）
- `blanks`: 穴に入る材料。**明かす順**に並べる。外すたびに先頭から1つずつ埋まり、6回目の回答の前に見えるのは先頭5つまで
- 料理名の一部になる材料（「ぶり大根」の「ぶり」「大根」など）は、6つ目以降に置く
- `steps` の穴の外の文に、料理名・読み・別名をそのまま書かない（テストが確認する）
- 材料と工程は自分の言葉で書く。レシピサイトの文章を写さない

## テストモード

- `src/config.ts` の `TEST_MODE` が `true` の間は、日付に関係なく何問でも遊べる（前へ／次へ／ランダム／もう一度やる）。記録は問題ごとに残る。
- 公開するときは `false` にする。`?daily=1` を付けると、テストモードのまま1日1問の動きを試せる。
- `?q=d0005`（または `?q=5`）で、その問題から始められる。
- 1日1問のモードでは、`?date=2026-11-25` で、その日の問題を遊べる。

## 現在の状態

M0（30問）と M1（穴あきレシピの画面とロジック、テストモード）まで。共有カード・統計・過去問・100問への増量（M2）は未着手。
問題の答えは静的ファイルに平文で入っている。ハッシュ化と日ごとの配信は M2 で行う（企画設計書 §4.3）。

## 問題データ（607問）の作り方・直し方

- 最終データは `data/questions.json`（607問、約2年分）。手で直さず、元データを直して作り直す。
- 元データ: `data/work/candidates.txt`（料理名と知名度）、`data/work/batches/*.txt`（レシピ。書式は `scripts/build-questions.mjs` の冒頭）、`data/work/base30.json`（最初の30問）。
- 作り直し: `node scripts/build-questions.mjs`（エラーがあれば場所を表示する。`--remain` でレシピ未作成の候補を表示）。
- 知名度（`fame` 1〜5）は作者の主観の推定。難易度は知名度から自動で決まる。
- おやつ・デザートはタグ `おやつ` で絞り込める（49問）。
- 一覧ファイル: `docs/料理一覧_レシピ・知名度.xlsx`（料理名・レシピ・知名度・穴の順番）。
- START_DATE から数えて607日目で最初の問題に戻る。

## GitHub Pages で公開する

1. GitHub で新しいリポジトリを作る（無料プランで Pages を使うなら公開リポジトリ）。
2. このフォルダで `git init -b main` → `git add .` → `git commit -m "初回"` → `git remote add origin <URL>` → `git push -u origin main`。
3. GitHub の Settings → Pages → Source を「GitHub Actions」にする。
4. push のたびに `.github/workflows/deploy.yml` がテスト・ビルド・公開を行う。URL は `https://ユーザー名.github.io/リポジトリ名/`。
5. 本番公開前に `src/config.ts` の `TEST_MODE` を `false` にする（開始日は 2026-11-23）。
