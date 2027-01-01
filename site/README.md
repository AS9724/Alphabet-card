# ゲームサイト

`games/` の各ゲームと Alphabet Card（このリポジトリの `client/`）、一覧のトップページをまとめて公開するサイト。

- 組み立て: リポジトリの一番上で `npm run build:site` → `site/dist/` ができる
- 公開先は Vercel。`main` に送ると自動で更新される（設定は一番上の `vercel.json`）
- シェア画像などに使うURLは `site.json` の `url`。ドメインを変えたらここも直す
- サイト名・紹介文・並び順も `site.json`

## ゲームを足す

1. `games/<id>/` に `index.html` 一式を置く（ファイルは相対パスで読み込む）
2. `site.json` の `games` に1件足す
3. `assets/poster/<id>.webp`（640×800）と `assets/og/<id>.jpg`（1200×630）を置く

## ゲームを外す

`site.json` の `games` から消して、`retired` に id を足す。ファイルは `games/` に残り、前のURLはトップへ移る。戻す時は逆にする。id を変えた時は `moved` に前の id と今の id を書く。

セーブデータは全ゲームで同じ場所に入るので、localStorage のキーはゲームごとに変える。

`poliparty-3d` は別のリポジトリで作っている。直す時はそちらを直し、`node seito-3d/tools/site.js <ここの games/poliparty-3d>` で写す（ここでは直接直さない）。

## Alphabet Card のネット対戦

- 保存場所は Firebase（Realtime Database と匿名ログイン）。接続先は `client/src/lib/online/config.ts` の `project`。`projectReady` が `false` の間、対戦ボタンは出ない
- だれが何を書けるかは `firebase/database.rules.json`。変えたら Firebase の画面の「ルール」にも貼る
- 手元で試すとき: `npx firebase-tools@14 emulators:start --only auth,database --project demo-cards` を動かし、`VITE_FIREBASE_EMULATOR=1` を付けてビルドする

## 日本統一のレベルと盤面

- レベルの条件は `games/toitsu/index.html` の `LV`（手数、最初の自分の県、目標の個数、相手の数）
- 盤面は `games/toitsu/boards.js`。どれも勝てる手順を確かめてある。`LV` や対戦のルールを変えたら、`tools/toitsu-boards.cjs` で作り直して `check` を通す
