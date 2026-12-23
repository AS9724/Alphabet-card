# ゲームサイト

`games/` の各ゲームと Alphabet Card（このリポジトリの `client/`）、一覧のトップページをまとめて公開するサイト。

- 組み立て: リポジトリの一番上で `npm run build:site` → `site/dist/` ができる
- 公開先は Vercel。`main` に送ると自動で更新される（設定は一番上の `vercel.json`）
- シェア画像などに使うURLは Vercel のドメインが自動で入る。別の場所に置くときだけ `site.json` の `url` に書く
- サイト名・紹介文・並び順も `site.json`

## ゲームを足す

1. `games/<id>/` に `index.html` 一式を置く（ファイルは相対パスで読み込む）
2. `site.json` の `games` に1件足す
3. `assets/poster/<id>.webp`（640×800）と `assets/og/<id>.jpg`（1200×630）を置く

セーブデータは全ゲームで同じ場所に入るので、localStorage のキーはゲームごとに変える。
