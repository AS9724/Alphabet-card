# Alphabet Card Game — デプロイガイド

このプロジェクトは React (Vite) で構築されています。以下の手順でウェブ上にデプロイすることをお勧めします。

## 推奨プラットフォーム
1. **Vercel** (最も簡単、プロジェクトルートを認識)
2. **Netlify**
3. **GitHub Pages**

## デプロイ手順 (Vercel/Netlify)

### 1. リポジトリの準備
プロジェクトを GitHub / GitLab / Bitbucket にプッシュしてください。

### 2. ビルド設定
ホスティングサービスの管理画面で以下の設定を入力します。

- **Build Command**: `npx vite build`
- **Output Directory**: `dist/public`
- **Install Command**: `npm install --legacy-peer-deps`（pnpm の場合は `pnpm install`）

Vercel では Build Command と Output Directory は `vercel.json` に設定済みです。

### 3. 環境変数 (必要に応じて)
現在、このゲームは純粋なフロントエンドアプリケーションとして動作するため、特別な環境変数の設定は不要です。

## ローカルでの検証
デプロイ前に、以下のコマンドで本番用ビルドが正常に動作するか確認してください。

```bash
# ビルドの実行
npx vite build

# ローカルでのプレビュー
npx vite preview
```

## 注意事項
- `client/public/uni.webp` などの静的資産が正しく読み込まれていることを確認してください。
- ブラウザのキャッシュが原因で古いUIが表示される場合は、シークレットモードで確認してください。
