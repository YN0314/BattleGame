# 絵(スプライトシート)の差し替え方

ゲームの絵は、2通りの方法で用意できます。

| 方法 | 内容 |
| --- | --- |
| 自動生成(`style: 'karate'` / `'shirt'`) | 関節の位置から計算して描く。いまの HERO・NAKAGAWA |
| 画像(`style: 'sheet'`) | PNGのスプライトシートを切り出して使う。手描きの絵はこちら |

画像の見た目で、足りないポーズや読み込めない画像は、自動生成の絵(`fallback`)で補われます。少しずつ差し替えられます。

## 手順

1. **絵を描く。** Aseprite などで、ポーズごとにタグを付けて描く(下の「ポーズ名」)。足元の位置がコマごとにそろうようにする。
2. **書き出す。** Aseprite の File > Export Sprite Sheet で、JSON Data と Tags を有効にして書き出す。
3. **変換する。** `python3 tools/aseprite_to_sheet.py 書き出したJSON 名前 --art-scale 1`
   → `assets/名前.data.js` ができる。PNG は `assets/名前_1p.png`(2P色があれば `名前_2p.png`)に置く。
4. **登録する。**
   - `index.html` の `<script src="assets/名前.data.js">` を、`assets/nakagawa_sheet.data.js` などの行の下に足す。
   - `js/data/palettes.js` の `Game.Data.Looks` に `{ style: 'sheet', sheet: '名前', fallback: 'hero', palettes: Game.Data.Palettes }` を足す。
   - `js/config/characters.config.js` のキャラの `sprite` にその名前を書く(`order` にも並べる)。

見本は `kira_sheet`(`assets/kira_sheet.data.js` と `assets/kira_sheet.png`)です。構成はこれと同じです。
(以前の見本 `hero_sheet` は、どの見た目からも使われていなかったため 2026-12-18 に削除した。自動生成の絵を画像に書き出したいときは、`tools/export_sheet.py` が使える。)

## 切り出し定義の形式(`assets/名前.data.js`)

```js
Game.Data.Sheets.名前 = {
  image: ['assets/名前_1p.png', 'assets/名前_2p.png'],   // 1P用・2P用(1枚だけでも可)
  artScale: 1,           // 絵の1ドットが、ゲームの座標の何分の1か。2なら絵のドット2個 = 1単位
  loop: ['idle', 'walk'],// 繰り返すポーズ(省略時は idle / walk / dizzy)。ほかは最後のコマで止まる
  frames: {
    idle: [ { x: 0, y: 0, w: 64, h: 80, ox: 32, oy: 78 }, ... ],
    standPunch: [ ... ]
  }
};
```

- `x, y, w, h` : 画像内の切り出し範囲(絵のドット)
- `ox, oy` : その範囲の中での足元の位置(絵のドット。ここがキャラの座標になる)
- `hurt`(省略可) : コマごとの喰らい判定 `[[x0,y0,x1,y1], ...]`。ゲームの座標で、足元が原点、右向き。省略すると、同じ名前のポーズの関節から自動で作る

## ポーズ名

コマ数は目安です(多くても少なくても動きます)。技のポーズは、攻撃の段階(発生前 / 攻撃中 / 硬直)で frame が 0 → 1 → 2 と進みます。

| ポーズ | コマ数の目安 | 使われる場面 |
| --- | --- | --- |
| idle / walk | 4 / 6(繰り返し) | 立ち / 歩き |
| jump / crouch / crouchGuard / guard | 1 | ジャンプ / しゃがみ / ガード |
| standPunch / standKick / crouchPunch / crouchKick / jumpPunch / jumpKick | 3 | 通常技(発生前 / 攻撃中 / 硬直) |
| fireball / uppercut / uppercutLand / flashkick | 3 / 3 / 1 / 3 | 必殺技 |
| throw / slam | 3 / 4 | 投げ・叩きつけ |
| hit / down / dizzy | 1 / 1 / 4 | やられ / ダウン / 気絶 |

`Game.Data.Sprites.list()` をブラウザのコンソールで実行すると、現在のポーズ名とコマ数が確認できます。

## 2P カラー(同じキャラ同士で戦うときの色違い)

シートの `image` を `['1P用.png', '2P用.png']` の 2 枚にすると、2P 色のコマを使える(2P 用は、1P 用と同じ大きさ・同じコマ割り)。立ち絵は `palettes.js` の `portrait.image2p`。
2P 側が 2P 色になるのは、1P 側と同じキャラのときだけ(`Game.Logic.Character.paletteFor`)。2P 用の画像は、起動のあとに裏で読み込む。
いまの 9 キャラの 2P 用画像(`*_2p.png`)は `tools/make_2p_colors.py` が元の絵から作っている(色を直したいときは、この中の `COLORS` を直して再実行。`--preview` で確認画像だけ出せる)。
