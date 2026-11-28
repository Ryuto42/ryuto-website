# ryuto.pages.dev

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="昼の部屋。本棚・ベッド・机でパソコンに向かう住人と、ご飯を食べるトイプードル" width="880">
</p>

小林 琉斗のポートフォリオサイトです。ページ全体がひとつの 3D の部屋になっていて、トイプードルを連れて歩きながら、本棚（Works）・ノート PC（About）・郵便受け（Contact）・住人（Profile）をのぞいていきます。

部屋の家具も、犬も、住人も、その動きもすべて Blender の Python スクリプトで作り、React Three Fiber で動かしています。見ている人の時刻に合わせて、窓の外の空や部屋の明かり、住人の過ごし方が変わります。

| Works | About | Profile |
|:---:|:---:|:---:|
| <img src="docs/screenshots/works.jpg" alt="本棚から本が飛び出して開き、右に作品の説明が出る Works" width="280"> | <img src="docs/screenshots/about.jpg" alt="ノート PC の画面がそのまま macOS 風のデスクトップになる About" width="280"> | <img src="docs/screenshots/profile.jpg" alt="住人の顔を丸く切り抜いたプロフィール" width="280"> |

## 特徴

- 床のクリック・キーボード・タップで犬を歩かせ、物の前で Enter を押すとそのページが開く
- 本棚の本は作品ごとに装丁が違い、押すと飛び出して開いて README の画像を見せる
- ノート PC に寄ると、画面がそのまま使用技術やモデルを見られるデスクトップになる
- 住人をタップすると顔に寄り、丸く切り抜いた顔のまわりにプロフィールが開く
- 時刻で変わる空と照明、毛を重ねて描いたトイプードル、読み込みに合わせて膨らむ鼻ちょうちん

犬の毛は、体の形を少しずつ膨らませた 20 枚の殻に巻き毛の模様を描いて重ねています。毛先のふちは画素の大きさに合わせてなめらかにし、動いてもちらつかないようにしました。

重さにも気を配っています。画面に小さく映るときは毛の枚数を減らし、近くで見るときだけ細かくします。操作がないときは描く回数を落とし、2 回目からはモデルをキャッシュから一瞬で読み込みます。

## 昼と夜

<p align="center">
  <img src="docs/screenshots/night.jpg" alt="夜の部屋。窓の外が暗くなり、デスクライトがともる" width="49%">
  <img src="docs/screenshots/not-found.jpg" alt="404 のページで眠るトイプードルと鼻ちょうちん" width="49%">
</p>

夜になると窓の外が暗くなり、デスクライトと天井の明かりがともります。23 時から朝 6 時までは、住人はベッドで、犬は寝床で眠っています。見つからないページでも、犬が丸くなって眠っています。

## スマホ

<p align="center">
  <img src="docs/screenshots/mobile.jpg" alt="スマホでのホーム・Works・Profile" width="880">
</p>

スマホでは床のタップで犬を歩かせます。下のナビからいつでも各ページへ移れて、3D が使えない端末や通信を節約したいときは 2D の版で表示します。

## 技術

| 分類 | 内容 |
|---|---|
| 画面 | React 19（React Compiler）、React Router 8（事前生成）、TypeScript、Tailwind CSS 4、View Transitions |
| 3D | three.js、React Three Fiber、drei、毛を重ねて描くシェーダー（シェル法） |
| モデル | Blender（Python スクリプトで生成）、glTF Transform（meshopt 圧縮・WebP テクスチャ） |
| データ | GitHub GraphQL API（Works をビルド時に取得） |
| 配信 | Cloudflare Pages、Cloudflare Workers（毎日の作り直し） |

## 動かし方

```bash
npm install
npm run dev
```

表示された URL を開きます。URL の最後に付けて、見た目を確かめられます。

| 指定 | 内容 |
|---|---|
| `?quality=high` / `medium` / `low` | 描き方の質を固定する |
| `?hour=21` | 時刻を指定する（昼と夜の見た目） |
| `?lite` | 3D を使わない 2D の版で表示する |

本番と同じ形で確かめるときは、次のコマンドで作って配ります。Cloudflare Pages と同じく、`public/_headers` のキャッシュ指定や末尾の `/`、404 を再現します。

```bash
npm run preview
```

## Works の更新

Works は、ビルドの前に GitHub から集めています。リポジトリの説明・言語・コミット・README の最初の画像と段落を `app/data/works.json` と `public/works/` に保存し、本棚の本と作品ページにします。

載せるリポジトリは、リポジトリ直下の `works.allow.txt` に 1 行に 1 つ書きます。private のリポジトリの名前を含むので、このファイルと集めたデータは Git に入れません。private のリポジトリは GitHub へのリンクを付けずに紹介します。

```bash
npm run fetch-works
```

トークンは `GITHUB_TOKEN`、なければ `gh auth token` を使います。

### 毎日の自動更新

GitHub には何も残さず、Cloudflare の中だけで毎日作り直します。

1. Cloudflare Pages のビルドコマンドを `npm run fetch-works && npm run build`、出力先を `build/client` にします。
2. Pages の「変数とシークレット」に、`GITHUB_TOKEN`（private も読めるトークン）、`WORKS_ALLOW`（`works.allow.txt` の中身）、`NODE_VERSION`（`24`）を暗号化して入れます。
3. Deploy Hook を作り、その URL を `cloudflare/daily-rebuild` の Worker に秘密の値として入れて公開します。毎日 6:00（日本時間）に作り直しが始まります。

```bash
cd cloudflare/daily-rebuild
npx wrangler secret put DEPLOY_HOOK_URL
npx wrangler deploy
```

トークンや許可リストが空のときは、空の Works のまま公開しないよう作り直しが失敗し、前の版が残ります。

## モデルの作り直し

モデルは `blender/` のスクリプトから作り直せます。形や動きの数値を直してから Blender をコマンドで動かし、書き出したモデルを圧縮して `public/models/` に置きます。

```bash
blender --background blender/dog_poodle.blend --python-expr "import sys; sys.path.insert(0, 'blender'); import dog_real_fix as F; F.reshape4(); F.bake_all(); import bpy; bpy.ops.wm.save_mainfile()"
blender --background blender/dog_poodle.blend --python-expr "import sys; sys.path.insert(0, 'blender'); import export; export.export_dog_real()"
npx gltf-transform optimize blender/out/dog.glb public/models/dog.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify false --palette false --join false --instance false
```

モデルの URL には中身から作った版番号が付くので、置き換えると次の訪問から新しいモデルが読み込まれます。

## フォルダ

```
app/
  routes/     各ページ（Works・About・Contact・Profile・404）
  scene/      3D の部屋（犬・住人・本棚・カメラ・リキッドグラス）
  ui/         ページの枠・ナビ・PC のデスクトップなど
  data/       プロフィール・作品・スキルの内容
blender/      モデルとアニメーションを作る Blender の Python スクリプト
scripts/      Works の取得、確認用の配信サーバー
cloudflare/   毎日サイトを作り直す Worker
public/       モデル（glb）と Works の画像
docs/         README の画像
```

## ライセンス

ソースコード・3D モデル・画像・文章・デザインを含め、All rights reserved です。読んで参考にするのは自由ですが、複製・再配布・再利用はご遠慮ください。詳しくは [LICENSE](LICENSE) を見てください。使っている第三者のライブラリ・フォント・アイコンは、それぞれのライセンスに従います。
