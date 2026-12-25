# BattleGame(BRAVE FIGHTERS)

ブラウザだけで動く2D対戦格闘ゲーム。素の JavaScript(約1.1万行・48ファイル)で、ビルド・サーバー・ネット接続は不要。`index.html` をダブルクリックすると起動する。

詳しい仕様と変更の記録は `docs/設計書.md` を参照。

---

## 1. アーキテクチャ

### 6つの層

上の層だけが下の層を知る、一方向の構造。すべて `window.Game` という1つの名前空間の下に置く。

| 層(フォルダ) | 名前空間 | 役割 |
| --- | --- | --- |
| `scenes/` | `Game.Scenes` | 画面ごとの進行(タイトル・キャラ選択・VS・対戦) |
| `render/` | `Game.Render` | 状態を読んで描くだけ(背景・キャラ・UI・文字) |
| `game/` | `Game.Logic` | ルール(キャラの動き・当たり判定・飛び道具・CPU) |
| `core/` | `Game.Core` | 基盤(入力・ループ・画面切替・音・戦績) |
| `data/` | `Game.Data` | 絵の生成と配色 |
| `config/` | `Game.Config` | 調整値の置き場(数値だけ) |

- ルールと見た目を分ける:`game` は `render` を知らない。絵や演出を変えても、判定は変わらない。
- 実際のコードで数えた参照(2026-12-24):`game` → `render` は 0件。`render` → `game` は5件で、どれも状態(当たり判定の枠・飛び道具の一覧・キャラの状態)を読むだけ。下の層から上の層への参照は、`core/fullscreen.js` が全画面の切り替え時に `render/renderer.js` で画面を合わせ直す1か所だけ(描画がなくても止まらないよう、あるときだけ呼ぶ)。

### 読み込みと起動

`index.html` が59本の `<script>` を、次の順に読み込む(ES Modules は使わない。`file://` で動かすため)。

```
namespace.js → config/(12) → data/(3) → assets/*.data.js(11)
  → core/(9) → game/(6) → render/(12) → scenes/(4) → main.js
```

- 各ファイルは、読み込まれた時点で自分を `Game` の下に登録するだけ。ほかのファイルの中身は、実際に呼ばれたときに探す。
- そのため読み込み順が効くのは、読み込み時に相手を使う3か所だけ:`data/vec.js` は `data/sprites.js` の後、`scenes/` の4本は `core/sceneManager.js` の後(自分を登録する)、`config/music.songs.js` は `config/music.config.js` の後(曲を書き足す)。
- 最後の `main.js` が起動する:部品の初期化(Input・Debug・Sound)→ 画面の準備(Renderer・Fullscreen)→ 絵の読み込みを待つ(Sprites・Portrait の preload)→ `SceneManager.go('title')` → `Loop.start`。

### ゲームループ

- 更新は固定60Hz。経った時間ぶん、1/60秒ずつ `update` を進める(1回の上限は250ms)。描画は、その時点の状態を1回だけ描く。処理が重くなっても、ゲームの進む速さは一定。
- 画面(シーン)は `enter(params)`・`update()`・`render()` を持つ1つのオブジェクト。`SceneManager.register` で登録し、`SceneManager.go('battle', { mode, level, chars, ex, stage })` で切り替える。画面どうしは、受け渡す値だけでつながる。
- 画面の流れ:タイトル → キャラ選択 → VS → 対戦 → 結果(再戦 / キャラ選択 / タイトル)。ほかにトレーニング。

### 対戦の1コマ(`scenes/battle.js`)

1. ヒットストップ中なら何も進めない
2. 入力:キー・パッドを論理入力に直す(CPU も同じ形の入力を作る)
3. キャラ:`Fighter.update` を2人ぶん(状態機械)
4. 押し合いを直し、飛び道具を進める
5. 当たり判定:近接技 → 飛び道具 → 投げ の順
6. 勝敗:KO・時間切れでラウンド終了。試合の勝ちは戦績に記録

描画は別の流れで、背景 → キャラ(影・オーラ・本体)→ 飛び道具 → エフェクト → UI の順に重ねる。UI だけは画面揺れの影響を受けない。

---

## 2. ディレクトリ構成

### ルート

ゲームが読み込むのは上の5つだけ(配布するときはこの5つを渡す)。`docs/` と `tools/` は制作のための材料。

| フォルダ・ファイル | 中身 |
| --- | --- |
| `index.html` | 画面の枠と、スクリプトの読み込み順 |
| `css/` | 画面の見た目 |
| `js/` | プログラム本体(約790KB) |
| `assets/` | 絵・背景・音楽(約96MB) |
| `licenses/` | 埋め込みフォントのライセンス文 |
| `docs/` | 設計書・キャラのコンセプト画像・ポーズの見本・ステージの描き直しの見本 |
| `tools/` | 写真や絵から素材を作る Python |

### `js/`

| フォルダ | 本数 | 行数 | 主なファイル |
| --- | ---: | ---: | --- |
| `config/` | 12 | 2,423 | `moves`(技ライブラリ)・`characters`(キャラの定義・隠しキャラ)・`display`(画面・ステージ一覧)・`music` |
| `data/` | 3 | 2,530 | `sprites`(絵の生成とシート)・`palettes`(配色)・`vec`(手描き調) |
| `core/` | 9 | 1,048 | `input`・`inputHistory`・`loop`・`sceneManager`・`sound`・`music`・`record`(戦績)・`fullscreen`・`debug` |
| `game/` | 6 | 1,307 | `fighter`(状態機械)・`character`(定義と技の合成)・`combat`・`physics`・`projectile`・`ai` |
| `render/` | 12 | 3,089 | `renderer`・`ui`・`font` / `fontData`(埋め込みフォント)・`effects`・`moveFx`・`background`・`portrait`・`stage○○`(自動で描く背景4つ) |
| `scenes/` | 4 | 1,018 | `title`・`select`・`versus`・`battle` |

ほかに `namespace.js`(`Game` の作成)と `main.js`(起動)。

### `assets/`

素材は「画像+データ」の組で置く。`file://` では JSON を読めないため、コマの座標などのデータは `.js` に書いて `<script>` で読み込む。

| 素材 | 数 | 中身 |
| --- | ---: | --- |
| キャラの絵のシート | 9×2 | `○○_sheet.png`(1P)と `○○_sheet_2p.png`(2Pカラー)、コマの位置の `○○_sheet.data.js` |
| キャラの立ち絵 | 9×2 | `portrait_○○.png` などと `_2p`(選択画面・VS画面の上半身) |
| ステージ背景の画像 | 7 | `stage_○○.jpg / .png`(ほかに、コードで自動で描く背景が5つ) |
| BGM | 11 | `bgm/*.mp3` と `bgm/CREDITS.md`(出典・ライセンス) |
| 飛び道具の絵 | 1 | `koshika_truck.png`(キッチンカー。読めないときは手描きで代わりに描く) |

埋め込みフォント(Russo One・Bungee、SIL OFL 1.1)は `js/render/fontData.js` に入っている。

### 拡張するときに触る場所

| やりたいこと | 触る場所 |
| --- | --- |
| 数値を調整する(ダメージ・速さ・CPU の強さ) | `js/config/*.config.js` |
| 技を足す | `config/moves.config.js`(コマンドは `config/input.config.js`) |
| キャラを足す | `config/characters.config.js` と、絵のシート(`assets/`) |
| ステージを足す | 画像(`assets/`)と `config/display.config.js` の一覧 |
| 見た目を変える | `render/` と `data/` だけ(ルールは触らない) |
