// 画面・描画に関する設定。
Game.Config.display = {
  width: 384,              // ゲーム内の座標系の幅(判定や物理はこの単位で動く)
  height: 224,             // ゲーム内の座標系の高さ
  floorY: 192,             // 地面の高さ(キャラの足元のY座標)

  pixelScale: 4,           // 描画の細かさ(1=粗い、2=2倍、4=4倍)。キャラ・背景・文字・演出のすべてがこの細かさで描かれる。変更後はリロード
  characterScale: 1.5,     // 全キャラの大きさの倍率(1=そのまま、0.9=1割小さく)。足元を中心に、絵も当たり判定(体の寸法・喰らい判定・技の判定・投げの距離)も同じ倍率で拡大・縮小する。キャラごとの倍率(characters.config.js の scale)と掛け合わさる。変更後はリロード
  font: { style: 'smooth' },   // 画面の文字。'smooth' = 埋め込みのフォントで細かく描く(英数字は Russo One、タイトルのロゴは Bungee。render/fontData.js)、'pixel' = もとの3x5ドットの文字
  maxScale: 2,             // 画面への拡大倍率の上限(キャンバスの1ドットを画面で何倍にするか。ウィンドウに合わせて自動で縮小される)
  // 全画面(js/core/fullscreen.js)。keys = 切り替えるキー(KeyboardEvent.code。ゲームの操作キーと重ならないものにする)、doubleClick = 画面のダブルクリックでも切り替える。
  //   全画面のあいだは、説明のパネルを隠して画面を窓いっぱいに広げる(倍率の上限 maxScale は効かない)。F11(ブラウザ自身の全画面)でも同じ表示になる
  fullscreen: { keys: ['KeyZ'], doubleClick: true },

  // キャラ選択画面の顔サムネイル。全キャラで「頭(髪の先〜あご)」の大きさと位置をそろえて切り出す。
  thumb: {
    headFrac: 0.46,        // 頭の高さが、サムネイルの高さに占める割合(大きくすると顔がアップになる)
    centerY: 0.40,         // 頭の中心の高さ(サムネイルの上端から、高さに対する割合)
    // キャラごとの頭の位置と大きさ [中心の右(+)・左(-), 中心の高さ(足元から上), 頭の高さ](ゲーム単位。キー = characters.config.js の sprite)。
    // 新しいキャラを足したら、ここに頭の位置を足す(無いときはシートの face か、下の default で切り出す)
    heads: {
      hero:            [1.5,  44.0, 12.0],
      nakagawa_design: [1.0,  44.5,  9.5],
      imai_a:          [1.5,  42.5, 12.0],
      kira_v:          [2.0,  43.8, 12.5],
      koshika_v:       [1.0,  44.0, 13.0],
      nakano_v:        [2.0,  44.0, 11.5],
      takahashi_v:     [1.5,  44.5, 11.5],
      ishii_v:         [1.3,  43.5, 12.0],
      matsuzaki_v:     [2.5,  44.5, 11.0],
      sasaki_v:        [2.0,  44.5, 13.5],
      sasaki_white:    [1.25, 45.25, 8.0],
      takahashi_k:     [-1.2, 42.5, 12.0],
      ishii_k:         [0.5,  42.5, 11.0]
    },
    default: [1.5, 44.0, 12.0]
  },

  debug: true,             // 画面下のデバッグ表示(H キーで当たり判定の箱を表示)

  anim: {                  // アニメーション1コマの長さ(フレーム)
    idle: 20,
    walk: 6,
    tweenSteps: 3,         // ポーズとポーズの間に作る中間コマの細かさ(3 = 間を3段階に分ける。1で中間なし)
    // 待機のコマが1枚しかない画像のキャラ(NAKAGAWA・IMAI・ISHII・TAKAHASHI)に足す、呼吸のような待機の動き。腰から上がゆっくり伸び縮みする。
    //   見た目ごとに palettes.js の Looks[名前].idleMotion = { rise: 0.6 } で変えられる(false でその見た目だけ止める)
    sheetIdle: {
      frames: 4,           // 1周のコマ数(1コマ = anim.idle フレーム。4 なら 80 フレーム = 約1.3秒で1周)
      rise: 1.6,           // いちばん伸びたとき、頭が上がる高さ(ゲーム単位。大きいほど大きく動く。0 で止める)
      hip: 22,             // ここより下は動かさない(足元からの高さ。ゲーム単位)
      top: 50              // 頭のてっぺんの高さ(足元から。ここで動きが最大になる)
    }
  },

  stage: {                 // 背景
    parallax: 14,          // 戦っている2人の位置に合わせて層がずれる量(ゲーム単位。0でずれなし)
    animate: true,         // false で、星・窓・雲・観客の動きを止める
    id: 'street',       // 使うステージ(下の list のキー。'night' = 夜の街)。対戦中に B キーで切り替えられる
    // ステージ一覧。builder = 自動で描くステージ(render/stageXxx.js)、image = tools/make_stage.py で作った画像、parallax = 2人に合わせてずれる量(0〜1)
    list: {
      street: { builder: 'StageStreet', name: 'STATION FRONT' },                       // 駅前の喫煙所(池袋の写真をもとにデフォルメして自動で描く)
      tokyo: { image: 'assets/stage_tokyo_station.jpg', parallax: 0.5, name: 'BRICK STATION' },     // 赤レンガの駅舎(東京駅の写真。2026-11-30 に写真へ差し替え。手描き版 js/render/stageTokyo.js は 2026-12-23 に外した。戻すときは git の履歴から戻し、index.html で読み込んで { builder: 'StageTokyo', name: 'BRICK STATION' })
      karaoke: { builder: 'StageKaraoke', name: 'DOWNTOWN' },                     // 繁華街の交差点(カラオケ店のある街角の写真をもとにデフォルメして自動で描く)
      scramble: { image: 'assets/stage_shibuya.jpg', parallax: 0.5, name: 'SCRAMBLE CROSSING' },   // スクランブル交差点(渋谷の写真。2026-11-30 に写真へ差し替え。手描き版 js/render/stageScramble.js は 2026-12-23 に外した。戻すときは git の履歴から戻し、index.html で読み込んで { builder: 'StageScramble', name: 'SCRAMBLE CROSSING' })
      kabukicho: { image: 'assets/stage_kabukicho.jpg', parallax: 0.5, name: 'KABUKICHO' },       // 歌舞伎町一番街のゲート(写真。2026-11-30 に追加)
      akihabara: { image: 'assets/stage_akihabara.jpg', parallax: 0.5, name: 'AKIHABARA' },       // 秋葉原の通り(写真。2026-11-30 に追加)
      kanda: { image: 'assets/stage_kanda_myojin.jpg', parallax: 0.5, name: 'KANDA MYOJIN' },     // 神田明神の境内(写真。2026-11-30 に追加)
      braveroom: { image: 'assets/stage_braveroom_ai.jpg', parallax: 0.5, name: 'BRAVE ROOM' },     // オフィスの奥の部屋(Gemini で描き直した docs/stage_by_gemini/BraveRoom.jpg を、tools/make_stage_photo.py で画面の大きさに合わせたもの。2026-12-21)
      photo: { image: 'assets/stage_ikebukuro.png', parallax: 0.5, name: 'PHOTO' },   // 写真をそのままドット絵にしたもの(参考)
      smoking: { builder: 'StageSmoking', name: 'SMOKING AREA' },                         // 喫煙所の囲い(photo/stages/ikebukuro_smoking.png の写真をもとにデフォルメして自動で描く)
      seibu: { builder: 'StageSeibu', name: 'SEIBU FRONT' },                              // 西武側の通り(photo/stages/seibu_front.png の写真をもとにデフォルメして自動で描く)
      night: { name: 'NIGHT CITY' }      // 画像なし = 自動生成の夜の街
    }
  },

  effects: {
    sparkFrames: 8,        // ヒット火花の長さ
    shakeHit: 1,           // ヒット時の画面揺れ(px)
    shakeKo: 3,            // KO時の画面揺れ(px)
    shakeFrames: 6,        // 画面揺れの長さ(フレーム)
    shakeKoFrames: 14
  },

  gauge: {                 // 体力ゲージ
    width: 144,
    height: 8,
    margin: 16,            // 画面端からの距離
    top: 12,
    trailSpeed: 0.006      // 減ったぶんの赤い帯が縮む速さ(1フレームあたりの割合)
  }
};
