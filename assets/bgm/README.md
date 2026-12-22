# BGM の置き場所(assets/bgm/)

音声ファイルの BGM を置くフォルダ。ここに置いたファイルを、ゲームが `<audio>` で流す(`js/core/music.js`)。ファイルは `.mp3` / `.ogg` / `.wav`。**ファイル名は自由**。どの場面でどのファイルを流すかは、`js/config/music.config.js` の `files` に書く。

## いまの割り当て(`music.config.js` の `files`)

| 場面 | 曲のキー | ファイル | 音量の倍率(gain) |
| --- | --- | --- | --- |
| タイトル画面 | `title` | `Who_Is_the_Champion.mp3` | 0.64 |
| キャラ選択画面 | `select` | `GEARS.mp3` | 0.69 |
| 対戦:STATION FRONT | `battle1` | `強い者との戦い.mp3` | 0.51 |
| 対戦:KABUKICHO | `battleKabukicho` | `Crescendo_Jitter.mp3` | 0.32 |
| 対戦:KANDA MYOJIN | `battleKanda` | `Certain_Victory.mp3` | 0.68 |
| 対戦:BRICK STATION(東京駅) | `battleTokyo` | `Metal_Talons.mp3` | 0.54 |
| 対戦:DOWNTOWN | `battleKaraoke` | `BARRAGE_OF_FISTS.mp3` | 0.69 |
| 対戦:SCRAMBLE CROSSING | `battleScramble` | `Fighting_spirits.mp3` | 0.75 |
| 対戦:SMOKING AREA | `battleSmoking` | `タイマン_Duel.mp3` | 0.63 |
| 対戦:SEIBU FRONT | `battleSeibu` | `FIGHTING_STANCE.mp3` | 0.74 |
| 対戦:PHOTO | `battlePhoto` | (ファイルなし。楽譜の曲 SEIBU BREEZE) | - |
| 対戦:NIGHT CITY | `battleNight` | (ファイルなし。楽譜の曲 NEON DOWNTOWN) | - |
| 対戦:AKIHABARA | `battleAkihabara` | (ファイルなし。楽譜の曲 SCRAMBLE RUSH) | - |
| 対戦:BRAVE ROOM | `battleBraveRoom` | (ファイルなし。楽譜の曲 SMOKING AREA) | - |
| 勝ち(1回だけ流れて止まる) | `win` | `ゲームクリアー！.mp3` | 0.97 |
| VS 画面・負け・引き分け | `versus` `lose` `draw` | (ファイルなし。これまでの自作の短い曲) | - |

「とりあえず」の割り当て。入れ替えたいときは、`files` の `src` を書き換えるだけ(再読み込みで反映)。ステージと曲の組み合わせを変えるときは、`stageSongs` の曲のキーを書き換える。
**ステージごとに別の曲にしている(重複なし)**。音声ファイルの曲は 8 つなので、PHOTO・NIGHT CITY・AKIHABARA・BRAVE ROOM の 4 つは、ゲーム内蔵の楽譜の曲に別名をつけて流している(`music.songs.js` の最後)。音声ファイルを足したら、`files` に同じ曲のキー(`battlePhoto` など)で書くと差し替わる。ステージを足して曲を決め忘れ、同じ曲になるステージができると、起動時にコンソールへ `[BGM] 同じ曲を流すステージ: …` と出る(`Game.Core.Music.stageDuplicates()` でも調べられる)。
`battleKabukicho`・`battleKanda` は音声ファイルだけの曲(楽譜はない)。ファイルが読み込めないときは、`battle1` の楽譜を流す(`js/config/music.songs.js` の最後)。

## 使い方

- **曲を足す・替える**: ファイルをこのフォルダに置き、`music.config.js` の `files` に `曲のキー: { src: 'assets/bgm/ファイル名', gain: 倍率 }` を書く。曲のキーは、場面の対応表(同じファイルの `scenes` `stageSongs` `jingles`)の値。
- **ファイルを使わない曲に戻す**: `files` からその行を消す(自作の楽譜の曲が鳴る)。ファイルが見つからない・読み込めないときも、自動で楽譜の曲に戻る(コンソールに1度だけ知らせる)。
- **1回だけ鳴らす曲(VS・勝ち・負け・引き分け)**: ファイルを当てれば、1回だけ流れて止まる。それ以外は、くり返す。
- **音量(gain)**: 曲ごとの音量差をそろえる倍率。ファイルの音量を `ffmpeg -i ファイル -af ebur128 -f null -` で測り(出てくる `I:` の値)、`gain = 10^((-13.5 - I) / 20)` で決める(-13.5 は自作の曲の音量)。再生の音量は 1 より大きくならないので、音の小さい曲に合わせるときは、ほかの曲の gain を下げてそろえる。
- ポーズ・KO の音量下げ、M キーの消音、BGM 全体の音量(`music.config.js` の `volume`)は、ファイルの曲にも効く。

## 置くときの目安

- 形式は `.mp3` か `.ogg` がおすすめ(小さい)。くり返す曲は、終わりと始まりがつながるものを選ぶ(つなぎ目で、ごく短い切れ目が入ることがある)。
- ファイルの名前に日本語を使ってもよい。
- `index.html` を直接開いて(`file://`)遊ぶときも動く。

## 権利について(必ずやること)

- 置いた曲は、**ダウンロード元の利用条件(ライセンス・クレジット表記・再配布の可否)を確認する**。
- どの曲を、どこから、どの条件で使っているかを、このフォルダの `CREDITS.md` に1曲ずつ書く。
- ゲームを他の人に配るときは、条件にあわせて、タイトル画面か説明書きにクレジットを出す。
