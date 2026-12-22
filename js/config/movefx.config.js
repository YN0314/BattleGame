// 技ごとの演出(エフェクト)。蹴り技の名前に合わせた粒・軌跡・残像を、ここで決める。ゲームの強さ・判定には影響しない。
// どの技がどの演出を使うかは、moves.config.js の fx(この表のキー)。リロードすれば反映される。
//
// 演出 1 つの項目:
//   start      : 技の動き出し(startFrame、省略時は startup)で出す粒の一覧
//   startFrame : start を出すフレーム
//   trail      : { from, to, every, emit: [...] }  from〜to のフレームの間、every フレームごとに出す粒(軌跡)
//   at         : { フレーム: [粒...] }  決まったフレームに出す粒(連続蹴りの 1 発ごとなど)
//   land       : 技の空中から着地したときに出す粒
//   hit / guard: 当たった(ガードされた)位置に出す粒
//   ghost      : 残像の数  ghostEvery : 残像を残す間隔(フレーム)
//   flash      : 当たったときの画面全体の閃光 { color, ms(長さ), alpha(濃さ) }    flashAt : { フレーム: { color, ms, alpha } }
//   shake      : 当たったときの画面揺れ [大きさ, フレーム数]                       shakeAt : { フレーム: [大きさ, フレーム数] }
//   (投げの必殺技用:技のフレームは throw の attackFrame。at/trail に 'victim' 'vground' 'pair' を使える。hit の at は 'ground' 'victim')
//
// 粒 1 つの項目(表の { ... }):
//   shape  : rect(四角) disc(丸) ring(広がる輪) line(横の線) shard(とがった欠片) spark(星) text(文字) arrow(矢印)
//            candle(ローソク足) flame(炎) cloud(土ぼこり・煙) slip(辞令の紙) coin(金貨) clock(時計) crystal(氷の結晶)
//            streak(進む向きに伸びる細い線。集中線・放射) heart(ハート) seal(地面の魔法陣・印。grow で広がる)
//   at     : 出す場所 'feet'(足元) 'ground'(地面) 'body'(体) 'head'(頭) 'back'(背中の後ろ) 'tip'(蹴りの先)
//            投げの技では 'victim'(つかんでいる相手の体) 'vground'(相手の足元の地面) 'pair'(2人の真ん中)    ※ hit / guard は当たった位置('ground' と 'victim' も使える)
//   n      : 数(or [最小, 最大])    ox : 前へのずれ    oy : 下へのずれ    spread / spreadY : ばらつき
//   ang    : 出す向き(度)。0=前 90=上 180=後ろ(or [最小, 最大])    v : 初速(or 範囲)    g : 毎フレーム足す下向きの加速    drag : 速さの減衰(1=なし)
//   life   : 見えている長さ(フレーム)    size : 大きさ    grow : 毎フレームの大きさの増え方
//   color / color2 : 色(配列ならランダム)と縁の色    text : 文字(shape が text のとき)    up : 矢印の向き(true=上 / false=下)    wob : 横の揺れ幅
(function () {
  'use strict';

  const DUST = ['#e8e4dc', '#cfc9bd', '#b7b0a2'];

  // 投げの叩きつけの共通の衝撃(大きな星・2 重の輪・放射状の線・光の柱・土ぼこり)。色だけ技ごとに変える
  function slamImpact(main, light) {
    return [
      { shape: 'disc', at: 'victim', oy: 6, n: 1, size: 8, grow: 0.9, life: 7, color: '#ffffff', color2: main },
      { shape: 'ring', at: 'ground', n: 1, size: 6, grow: 3.8, life: 15, color: '#ffffff' },
      { shape: 'ring', at: 'ground', n: 1, size: 3, grow: 2.8, life: 20, color: main },
      { shape: 'streak', at: 'ground', n: 22, ang: [8, 172], v: [4, 10], drag: 0.9, size: 4.2, wd: 2, life: 13, color: ['#ffffff', light], color2: '#ffffff' },
      { shape: 'streak', at: 'ground', n: 6, ang: [80, 100], v: [5, 9], spread: 10, size: 6, wd: 3, life: 10, color: [light, '#ffffff'], color2: '#ffffff' },
      { shape: 'cloud', at: 'ground', n: 8, ang: [0, 180], v: [1.2, 2.8], drag: 0.9, size: [2.2, 4], life: 18, color: DUST }
    ];
  }
  const GREEN = '#3fd06a', RED = '#e8503f';

  Game.Config.moveFx = {
    // ======================================================================================================
    // 投げの必殺技(超必殺・投げ)の演出。つかむ → 持ち上げる(相手が回る) → 叩きつける、の 3 場面で出す。
    //   フレームは技の attackFrame(moves.config.js の liftStart = 持ち上げ開始、hitFrame = 叩きつけ)
    // ======================================================================================================

    // ---- 今井(経営革新):決裁印の魔法陣。つかむ → 足元に印が浮かぶ → 紙吹雪の中で宙返り → 巨大な印が押される ----
    restructure: {
      at: {
        1: [
          { shape: 'ring', at: 'pair', n: 1, size: 3, grow: 2.4, life: 10, color: '#ff6a5a' },
          { shape: 'spark', at: 'pair', n: 2, size: [4, 6], life: 10, color: '#ffffff', color2: '#ff5a4a' },
          { shape: 'streak', at: 'pair', n: 12, ang: [0, 360], v: [2.6, 5], drag: 0.86, size: 3.4, wd: 2, life: 10, color: ['#ffffff', '#ffb0a4'] }
        ],
        8: [
          { shape: 'seal', at: 'vground', n: 1, size: 10, grow: 0.7, life: 17, color: '#ff3a2a', color2: '#3a0808' },
          { shape: 'ring', at: 'vground', n: 1, size: 4, grow: 2, life: 12, color: '#ffd0c8' }
        ]
      },
      trail: { from: 8, to: 23, every: 2, emit: [
        { shape: 'slip', at: 'victim', n: 2, ang: [40, 140], v: [1.2, 2.6], g: 0.03, drag: 0.97, spread: 8, life: 26, color: ['#ffffff', '#fff0f0'], color2: '#6a3a3a' },
        { shape: 'streak', at: 'victim', n: 2, ang: 90, v: [3, 5], spread: 8, spreadY: 14, size: 3, life: 8, color: '#ff8a7a', color2: '#ffffff' }
      ] },
      hit: slamImpact('#ff5a4a', '#ffb0a4').concat([
        { shape: 'seal', at: 'ground', n: 1, size: 12, grow: 1.5, life: 28, color: '#ff3a2a', color2: '#3a0808' },
        { shape: 'slip', at: 'ground', n: 16, ang: [30, 150], v: [2, 5.6], g: 0.11, drag: 0.97, spread: 6, life: 38, color: ['#ffffff', '#fff0f0', '#ffc8d6'], color2: '#6a3a3a' },
        { shape: 'text', at: 'victim', oy: -40, text: 'APPROVED', n: 1, ang: 90, v: 0.22, life: 38, size: 2, color: '#ff4a3a', color2: '#2a0606' }
      ]),
      flash: { color: '#ffe6e0', ms: 190, alpha: 0.78 },
      shake: [5, 18]
    },

    // ---- 松崎(愛のムチ):ハグ → ハートが舞い上がる → 叩きつけで、ハートが弾ける ----
    toughlove: {
      at: {
        1: [
          { shape: 'ring', at: 'pair', n: 1, size: 3, grow: 2.2, life: 11, color: '#ff8fb8' },
          { shape: 'heart', at: 'pair', n: 6, ang: [30, 150], v: [1.2, 2.4], drag: 0.94, g: -0.02, size: [2, 3.4], life: 26, color: ['#ff4f86', '#ff7aa8', '#ffa0c0'], color2: '#6a0f2f' },
          { shape: 'streak', at: 'pair', n: 10, ang: [0, 360], v: [2.2, 4.6], drag: 0.86, size: 3.2, wd: 2, life: 10, color: ['#ffffff', '#ffc0d4'] }
        ],
        8: [{ shape: 'seal', at: 'vground', n: 1, size: 9, grow: 0.8, life: 16, color: '#ff5a90', color2: '#5a0a26' }]
      },
      trail: { from: 6, to: 21, every: 2, emit: [
        { shape: 'heart', at: 'victim', n: 1, ang: [70, 110], v: [0.8, 1.7], drag: 0.98, g: -0.01, wob: 3, spread: 10, size: [2, 3.2], life: 28, color: ['#ff4f86', '#ff7aa8', '#ffffff'], color2: '#6a0f2f' },
        { shape: 'spark', at: 'victim', n: 1, ang: [0, 360], v: 0.4, spread: 12, spreadY: 14, size: [1.6, 2.6], life: 10, color: '#ffffff', color2: '#ff8fb8' }
      ] },
      hit: slamImpact('#ff6a9a', '#ffb0cc').concat([
        { shape: 'seal', at: 'ground', n: 1, size: 11, grow: 1.4, life: 26, color: '#ff5a90', color2: '#5a0a26' },
        { shape: 'heart', at: 'victim', n: 12, ang: [20, 160], v: [2, 5], drag: 0.96, g: 0.07, size: [2.4, 4], life: 34, color: ['#ff4f86', '#ff7aa8', '#ffa0c0', '#ffffff'], color2: '#6a0f2f' },
        { shape: 'text', at: 'victim', oy: -40, text: 'LOVE', n: 1, ang: 90, v: 0.22, life: 36, size: 2, color: '#ff5a90', color2: '#4a0820' }
      ]),
      flash: { color: '#ffe6f0', ms: 190, alpha: 0.74 },
      shake: [4, 16]
    },

    // ---- 佐々木(デスマーチ):緑の文字と時計が渦を巻く → 叩きつけで ERROR ----
    deathmarch: {
      at: {
        1: [
          { shape: 'ring', at: 'pair', n: 1, size: 3, grow: 2.3, life: 10, color: '#7aff9a' },
          { shape: 'rect', at: 'pair', n: 10, ang: [0, 360], v: [1, 3], drag: 0.88, spread: 10, size: [1, 2.6], life: 9, color: ['#3fd06a', '#e8503f', '#ffffff'], color2: '#0b3a1a' },
          { shape: 'streak', at: 'pair', n: 12, ang: [0, 360], v: [2.6, 5], drag: 0.86, size: 3.4, wd: 2, life: 10, color: ['#ffffff', '#a8ffc0'] }
        ],
        8: [
          { shape: 'seal', at: 'vground', n: 1, size: 10, grow: 0.7, life: 17, color: '#3fd06a', color2: '#062a12' },
          { shape: 'clock', at: 'vground', n: 1, oy: -10, ang: 90, v: 0.6, size: 3.4, life: 16 }
        ]
      },
      trail: { from: 4, to: 21, every: 2, emit: [
        { shape: 'text', at: 'victim', n: 1, ang: [70, 110], v: [1.2, 2], spread: 12, spreadY: 10, size: 1, life: 18, text: ['0', '1', '0', '1', 'X'], color: '#3fd06a', color2: '#062a12' },
        { shape: 'rect', at: 'victim', n: [1, 2], ang: [0, 360], v: [0.4, 1.4], drag: 0.9, spread: 14, spreadY: 16, size: [0.8, 2.2], life: 6, color: ['#3fd06a', '#e8503f', '#ffffff'], color2: '#0b3a1a' },
        { shape: 'clock', at: 'victim', n: [0, 1], ang: [0, 360], v: [0.8, 1.6], drag: 0.96, spread: 8, size: [2.6, 3.4], life: 20 }
      ] },
      hit: slamImpact('#e8503f', '#a8ffc0').concat([
        { shape: 'seal', at: 'ground', n: 1, size: 12, grow: 1.5, life: 28, color: '#3fd06a', color2: '#062a12' },
        { shape: 'rect', at: 'victim', n: 16, ang: [0, 360], v: [1.2, 4.4], drag: 0.9, spread: 6, size: [1, 2.8], life: 14, color: ['#3fd06a', '#e8503f', '#ffffff'], color2: '#0b3a1a' },
        { shape: 'clock', at: 'victim', n: 4, ang: [30, 150], v: [1.6, 3.6], g: 0.1, drag: 0.97, size: [2.8, 3.8], life: 32 },
        { shape: 'text', at: 'victim', oy: -40, text: 'ERROR', n: 1, ang: 90, v: 0.22, life: 38, size: 2, color: '#ff5a4a', color2: '#2a0606' }
      ]),
      flash: { color: '#e0ffe8', ms: 190, alpha: 0.74 },
      shake: [5, 18]
    },

    // ---- 中川(コミット):連続で蹴る。差分(diff)の + と - が飛び散る ----
    commit: {
      start: [{ shape: 'cloud', at: 'feet', n: 2, ang: [150, 180], v: 0.8, drag: 0.9, size: [1.6, 2.6], life: 12, color: DUST }],
      trail: { from: 8, to: 24, every: 2, emit: [
        { shape: 'line', at: 'tip', n: 1, ang: 180, v: 0.3, spreadY: 7, size: [3, 5], life: 9, color: [GREEN, RED] }
      ] },
      at: {
        12: [{ shape: 'text', at: 'tip', text: '+', n: 1, ang: [50, 80], v: 1.2, life: 20, size: 2, color: '#6dff93', color2: '#0b3a1a' }],
        16: [{ shape: 'text', at: 'tip', text: '-', n: 1, ang: [100, 130], v: 1.2, life: 20, size: 2, color: '#ff7a6a', color2: '#4a0b0b' }]
      },
      hit: [
        { shape: 'text', text: '+', n: 1, ang: [40, 80], v: 1.4, life: 22, size: 2, color: '#6dff93', color2: '#0b3a1a' },
        { shape: 'text', text: '-', n: 1, ang: [100, 140], v: 1.4, life: 22, size: 2, color: '#ff7a6a', color2: '#4a0b0b' },
        { shape: 'line', n: 4, ang: [0, 180], v: [1, 2], spread: 6, size: [3, 5], life: 10, color: [GREEN, RED] }
      ],
      guard: [{ shape: 'line', n: 3, ang: [120, 180], v: [0.6, 1.4], size: [3, 4], life: 8, color: ['#8aa0a0', '#a0b0b0'] }]
    },

    // ---- 今井(トップダウン):上から急降下。赤い下向きの矢印と、着地の赤い輪 ----
    topdown: {
      start: [{ shape: 'cloud', at: 'feet', n: 3, ang: [60, 120], v: 1.2, drag: 0.9, size: [1.8, 2.8], life: 12, color: DUST }],
      trail: { from: 8, to: 40, every: 2, emit: [
        { shape: 'arrow', at: 'back', n: 1, up: false, ang: 90, v: 0.2, g: 0.05, spread: 3, size: 1.6, life: 14, color: '#ff6a5a', color2: '#4a0b0b' }
      ] },
      land: [
        { shape: 'ring', at: 'ground', n: 1, size: 3, grow: 1.0, life: 14, color: '#ff6a5a' },
        { shape: 'ring', at: 'ground', n: 1, size: 1, grow: 0.7, life: 12, color: '#ffd0c8' },
        { shape: 'cloud', at: 'ground', n: 6, ang: [0, 180], v: [0.8, 2], drag: 0.92, size: [2, 3.4], life: 16, color: DUST }
      ],
      hit: [
        { shape: 'arrow', n: 3, up: false, ang: [60, 120], v: [0.4, 1], g: 0.08, spread: 6, size: 2, life: 18, color: '#ff6a5a', color2: '#4a0b0b' },
        { shape: 'spark', n: 4, ang: [0, 180], v: [1.5, 3], drag: 0.9, size: [2, 3], life: 10, color: '#ffe0d8', color2: '#ff6a5a' }
      ],
      guard: [{ shape: 'ring', n: 1, size: 2, grow: 0.7, life: 10, color: '#ff9a8a' }]
    },

    // ---- 吉良(ゴーロング):大きく弧を描く飛び蹴り。ローソク足(チャート)が尾を引く ----
    golong: {
      ghost: 2, ghostEvery: 3,
      start: [{ shape: 'cloud', at: 'feet', n: 3, ang: [100, 170], v: 1.2, drag: 0.9, size: [1.8, 2.8], life: 12, color: DUST }],
      trail: { from: 7, to: 60, every: 2, emit: [
        { shape: 'candle', at: 'back', n: 1, ang: [150, 210], v: 0.3, spread: 3, size: [2.4, 3.6], life: 16, color: [GREEN, RED] }
      ] },
      land: [{ shape: 'cloud', at: 'ground', n: 6, ang: [0, 180], v: [0.8, 2], drag: 0.92, size: [2, 3.4], life: 16, color: DUST },
             { shape: 'candle', at: 'ground', n: 4, ang: [60, 120], v: [1.5, 2.5], g: 0.12, spread: 6, size: 3, life: 18, color: [GREEN, RED] }],
      hit: [
        { shape: 'candle', n: 5, ang: [30, 150], v: [1.4, 2.6], g: 0.1, spread: 4, size: [2.4, 3.6], life: 20, color: [GREEN, RED] },
        { shape: 'spark', n: 3, ang: [0, 180], v: [1.5, 3], drag: 0.9, size: [2, 3], life: 10, color: '#ffffff', color2: GREEN }
      ],
      guard: [{ shape: 'candle', n: 2, ang: [90, 160], v: [0.8, 1.4], g: 0.08, size: 2.4, life: 14, color: '#8aa0a0' }]
    },

    // ---- 小鹿(デリバリー):加速して滑り込む。タイヤの煙と速度線 ----
    delivery: {
      start: [{ shape: 'cloud', at: 'feet', n: 5, ang: [150, 185], v: [1, 2], drag: 0.9, size: [2, 3.4], life: 14, color: DUST }],
      trail: { from: 10, to: 24, every: 1, emit: [
        { shape: 'cloud', at: 'feet', n: 1, ang: [160, 200], v: 0.6, size: [1.8, 3], grow: 0.12, life: 12, color: DUST },
        { shape: 'line', at: 'body', n: 1, ang: 180, v: 0, spreadY: 14, size: [4, 7], life: 6, color: '#ffffff' }
      ] },
      hit: [
        { shape: 'rect', n: 6, ang: [0, 180], v: [1.2, 2.6], g: 0.12, size: [1, 1.6], life: 16, color: ['#ffb347', '#e8a020', '#fff2a8'] },
        { shape: 'spark', n: 3, ang: [0, 180], v: [1.5, 3], drag: 0.9, size: [2, 3], life: 10, color: '#fff2a8', color2: '#ff9a2a' }
      ],
      guard: [{ shape: 'cloud', n: 3, ang: [100, 180], v: [0.5, 1.2], drag: 0.9, size: [1.6, 2.6], life: 12, color: DUST }]
    },

    // ---- 松崎(スパルタ):盾を押し出す衝撃波。金色の輪と火花 ----
    sparta: {
      start: [
        { shape: 'ring', at: 'body', ox: 14, n: 1, size: 3, grow: 1.1, life: 11, color: '#f4e3a4' },
        { shape: 'ring', at: 'body', ox: 14, n: 1, size: 1, grow: 0.8, life: 10, color: '#ffffff' },
        { shape: 'spark', at: 'body', ox: 14, n: 5, ang: [0, 360], v: [1, 2.6], drag: 0.9, size: [2, 3], life: 12, color: '#ffe48a', color2: '#7a5412' }
      ],
      trail: { from: 0, to: 14, every: 3, emit: [
        { shape: 'spark', at: 'feet', n: 1, ang: [60, 120], v: 0.8, spread: 8, size: 2, life: 12, color: '#f4e3a4', color2: '#7a5412' }
      ] },
      hit: [
        { shape: 'shard', n: 6, ang: [0, 180], v: [2, 3.6], drag: 0.92, size: [2, 3], life: 12, color: ['#e0b44a', '#f4e3a4'], color2: '#4a3410' },
        { shape: 'ring', n: 1, size: 2, grow: 0.9, life: 11, color: '#f4e3a4' }
      ],
      guard: [{ shape: 'shard', n: 3, ang: [90, 180], v: [1, 2], drag: 0.92, size: 2, life: 10, color: '#c7a85a', color2: '#4a3410' }]
    },

    // ---- 中野(デプロイ):ロケットのように水平に飛ぶ。炎と排気 ----
    deploy: {
      ghost: 3, ghostEvery: 2,
      start: [
        { shape: 'flame', at: 'feet', n: 4, ang: [150, 190], v: [0.8, 1.8], size: [2.4, 3.6], life: [8, 12] },
        { shape: 'cloud', at: 'feet', n: 3, ang: [160, 200], v: [0.6, 1.4], drag: 0.92, size: [2, 3], life: 14, color: ['#d6dbe6', '#aab2c4'] }
      ],
      trail: { from: 4, to: 40, every: 1, emit: [
        { shape: 'flame', at: 'back', n: 2, ang: [160, 200], v: [0.4, 1.1], spread: 2, size: [2.2, 3.8], life: [7, 11] },
        { shape: 'cloud', at: 'back', n: 1, ang: [170, 190], v: 0.4, size: [1.8, 2.8], grow: 0.15, life: 16, color: ['#d6dbe6', '#aab2c4'] }
      ] },
      land: [{ shape: 'cloud', at: 'ground', n: 6, ang: [0, 180], v: [0.8, 2.2], drag: 0.92, size: [2, 3.4], life: 16, color: DUST },
             { shape: 'flame', at: 'ground', n: 3, ang: [60, 120], v: [0.8, 1.6], size: [2, 3], life: 10 }],
      hit: [
        { shape: 'flame', n: 6, ang: [0, 180], v: [1.2, 2.8], drag: 0.9, size: [2.4, 3.8], life: [8, 12] },
        { shape: 'text', text: 'OK', n: 1, ang: 90, v: 0.7, life: 22, size: 2, color: '#7af4ff', color2: '#0b3a4a' }
      ],
      guard: [{ shape: 'flame', n: 3, ang: [90, 180], v: [0.8, 1.6], drag: 0.9, size: [2, 3], life: 9 }]
    },

    // ---- 佐々木(ド根性):転がって勢いをつけてから蹴る。汗と、根性の炎 ----
    tryhard: {
      start: [{ shape: 'cloud', at: 'feet', n: 3, ang: [120, 170], v: 1.2, drag: 0.9, size: [1.8, 2.8], life: 12, color: DUST }],
      trail: { from: 0, to: 24, every: 2, emit: [
        { shape: 'disc', at: 'head', n: 1, ang: [90, 150], v: [0.8, 1.4], g: 0.12, spread: 4, size: 1.1, life: 14, color: ['#bfe8ff', '#ffffff'] },
        { shape: 'flame', at: 'back', n: 1, ang: [150, 210], v: 0.5, spread: 4, size: [2.2, 3.4], life: [8, 11] }
      ] },
      hit: [
        { shape: 'flame', n: 5, ang: [0, 180], v: [1.2, 2.6], drag: 0.9, size: [2.4, 3.6], life: [8, 12] },
        { shape: 'text', text: '!!', n: 1, ang: 90, v: 0.7, life: 20, size: 2, color: '#ffb02a', color2: '#4a1a04' }
      ],
      guard: [{ shape: 'disc', n: 3, ang: [90, 180], v: [0.8, 1.6], g: 0.1, size: 1, life: 10, color: ['#bfe8ff', '#ffffff'] }]
    },

    // ---- 高橋(定時スライド):17:30 に合わせて滑り込む。時計と砂ぼこり ----
    slide: {
      start: [
        { shape: 'text', at: 'head', oy: -4, text: '17:30', n: 1, ang: 90, v: 0.25, life: 26, size: 2, color: '#fff2a8', color2: '#3a2a04' },
        { shape: 'cloud', at: 'feet', n: 4, ang: [150, 185], v: [1, 2], drag: 0.9, size: [2, 3.2], life: 14, color: DUST }
      ],
      trail: { from: 10, to: 28, every: 1, emit: [
        { shape: 'cloud', at: 'feet', n: 1, ang: [150, 200], v: 0.7, size: [1.8, 3], grow: 0.12, life: 13, color: DUST },
        { shape: 'line', at: 'ground', oy: -3, n: 1, ang: 180, v: 0, spreadY: 4, size: [4, 7], life: 6, color: '#ffffff' }
      ] },
      hit: [
        { shape: 'clock', n: 1, ang: 90, v: 0.9, g: 0.04, size: 3.4, life: 20 },
        { shape: 'spark', n: 4, ang: [0, 180], v: [1.5, 3], drag: 0.9, size: [2, 3], life: 10, color: '#fff2a8', color2: '#ff9a2a' }
      ],
      guard: [{ shape: 'clock', n: 1, ang: 90, v: 0.6, size: 2.6, life: 14 }]
    },

    // ---- 石井(アイゼン):アイゼンで地面を踏みしめ、氷柱が前へ走る ----
    eisen: {
      start: [
        { shape: 'ring', at: 'ground', ox: 12, n: 1, size: 3, grow: 1.0, life: 12, color: '#cfeeff' },
        { shape: 'crystal', at: 'ground', ox: 12, n: 6, ang: [50, 130], v: [1.6, 3], g: 0.2, spread: 4, size: [1.4, 2.4], life: 18, color: ['#a8e0ff', '#7cc4f0', '#e6f6ff'], color2: '#1b3a5a' },
        { shape: 'cloud', at: 'ground', ox: 10, n: 3, ang: [0, 180], v: [0.6, 1.4], drag: 0.92, size: [1.8, 2.8], life: 14, color: ['#f4f8ff', '#cfe0f4'] }
      ],
      hit: [
        { shape: 'crystal', n: 6, ang: [20, 160], v: [1.6, 3], g: 0.16, spread: 3, size: [1.4, 2.4], life: 18, color: ['#a8e0ff', '#7cc4f0', '#e6f6ff'], color2: '#1b3a5a' },
        { shape: 'spark', n: 3, ang: [0, 180], v: [1.5, 3], drag: 0.9, size: [2, 3], life: 10, color: '#ffffff', color2: '#7cc4f0' }
      ],
      guard: [{ shape: 'crystal', n: 3, ang: [60, 150], v: [1, 2], g: 0.14, size: 1.6, life: 14, color: ['#a8e0ff', '#e6f6ff'], color2: '#1b3a5a' }]
    },

    // ======== →↓↘+キック(昇りの蹴り)========

    // ---- 中川(ヒールキック):後ろへ跳びながら、かかとで蹴り上げる。かかとの火花が弧を描く ----
    heelkick: {
      start: [{ shape: 'cloud', at: 'feet', n: 3, ang: [20, 70], v: 1.2, drag: 0.9, size: [1.8, 2.8], life: 12, color: DUST }],
      trail: { from: 4, to: 22, every: 1, emit: [
        { shape: 'shard', at: 'tip', n: 1, ang: [120, 240], v: [0.4, 0.9], size: [1.8, 2.6], life: 9, color: ['#ffd05a', '#ff9a2a'], color2: '#4a2a04' }
      ] },
      land: [{ shape: 'cloud', at: 'ground', n: 4, ang: [0, 180], v: [0.8, 1.8], drag: 0.92, size: [2, 3], life: 14, color: DUST }],
      hit: [
        { shape: 'spark', n: 5, ang: [0, 180], v: [1.5, 3.2], drag: 0.9, size: [2, 3.2], life: 11, color: '#ffe48a', color2: '#ff7a1a' },
        { shape: 'ring', n: 1, size: 2, grow: 0.9, life: 10, color: '#ffe48a' }
      ],
      guard: [{ shape: 'spark', n: 2, ang: [90, 180], v: [1, 2], drag: 0.9, size: 2, life: 8, color: '#d8c890', color2: '#7a5412' }]
    },

    // ---- 今井(昇進):バク宙しながら蹴り上げる。辞令(ピンクの紙)がひらひら舞う ----
    kaiko: {
      start: [
        { shape: 'text', at: 'head', oy: -6, text: 'UP!', n: 1, ang: 90, v: 0.3, life: 28, size: 2, color: '#ffd84a', color2: '#5a3a04' },
        { shape: 'cloud', at: 'feet', n: 3, ang: [100, 160], v: 1.1, drag: 0.9, size: [1.8, 2.8], life: 12, color: DUST }
      ],
      trail: { from: 5, to: 40, every: 2, emit: [
        { shape: 'slip', at: 'body', n: 1, ang: [90, 160], v: [0.5, 1.2], g: 0.045, drag: 0.98, spread: 8, life: 28, color: ['#ffc8d6', '#ffe0e8'], color2: '#6a2a3a' }
      ] },
      land: [{ shape: 'slip', at: 'ground', n: 4, ang: [60, 120], v: [0.8, 1.6], g: 0.05, spread: 8, life: 22, color: ['#ffc8d6', '#ffe0e8'], color2: '#6a2a3a' }],
      hit: [
        { shape: 'slip', n: 6, ang: [30, 150], v: [1, 2.4], g: 0.05, drag: 0.98, spread: 4, life: 28, color: ['#ffc8d6', '#ffe0e8'], color2: '#6a2a3a' },
        { shape: 'spark', n: 3, ang: [0, 180], v: [1.5, 3], drag: 0.9, size: [2, 3], life: 10, color: '#ffffff', color2: '#ff7a8a' }
      ],
      guard: [{ shape: 'slip', n: 2, ang: [90, 160], v: [0.6, 1.2], g: 0.05, life: 18, color: '#c9aab4', color2: '#4a2a34' }]
    },

    // ---- 吉良(損切り):前宙返りで斬り下ろす。赤いチャートが急落する ----
    stoploss: {
      start: [
        { shape: 'text', at: 'head', oy: -6, text: '-10', n: 1, ang: 90, v: 0.3, life: 26, size: 2, color: '#ff6a5a', color2: '#4a0b0b' },
        { shape: 'cloud', at: 'feet', n: 3, ang: [60, 120], v: 1.1, drag: 0.9, size: [1.8, 2.8], life: 12, color: DUST }
      ],
      trail: { from: 5, to: 40, every: 2, emit: [
        { shape: 'candle', at: 'body', n: 1, ang: [200, 250], v: [0.6, 1.2], g: 0.06, spread: 7, size: [2.2, 3.4], life: 16, color: RED },
        { shape: 'line', at: 'tip', n: 1, ang: 180, v: 0.2, spreadY: 6, size: [3, 5], life: 8, color: '#ff9a8a' }
      ] },
      land: [{ shape: 'candle', at: 'ground', n: 4, ang: [60, 120], v: [1.2, 2.2], g: 0.12, spread: 8, size: 3, life: 18, color: RED },
             { shape: 'cloud', at: 'ground', n: 4, ang: [0, 180], v: [0.8, 1.8], drag: 0.92, size: [2, 3], life: 14, color: DUST }],
      hit: [
        { shape: 'candle', n: 5, ang: [200, 340], v: [1, 2.2], g: 0.12, spread: 4, size: [2.4, 3.6], life: 20, color: RED },
        { shape: 'arrow', n: 2, up: false, ang: [60, 120], v: [0.4, 0.8], g: 0.08, spread: 5, size: 2, life: 18, color: '#ff6a5a', color2: '#4a0b0b' }
      ],
      guard: [{ shape: 'candle', n: 2, ang: [200, 250], v: [0.6, 1.2], g: 0.08, size: 2.4, life: 14, color: '#a08a8a' }]
    },

    // ---- 小鹿(フランベ):まっすぐ高く蹴り上げ、炎の弧を描く ----
    flambe: {
      start: [
        { shape: 'flame', at: 'feet', n: 5, ang: [20, 160], v: [0.8, 1.8], size: [2.4, 3.6], life: [8, 12] },
        { shape: 'cloud', at: 'feet', n: 2, ang: [150, 180], v: 0.8, drag: 0.9, size: [1.8, 2.6], life: 12, color: DUST }
      ],
      trail: { from: 4, to: 24, every: 1, emit: [
        { shape: 'flame', at: 'tip', n: 2, ang: [150, 210], v: [0.3, 0.9], spread: 3, size: [2.4, 4], life: [8, 13] }
      ] },
      land: [{ shape: 'flame', at: 'ground', n: 4, ang: [30, 150], v: [0.8, 1.6], size: [2, 3.2], life: 10 }],
      hit: [
        { shape: 'flame', n: 8, ang: [0, 180], v: [1.2, 3], drag: 0.9, size: [2.4, 4], life: [9, 14] },
        { shape: 'spark', n: 3, ang: [0, 180], v: [1.5, 3], drag: 0.9, size: [2, 3], life: 10, color: '#fff2a8', color2: '#ff7a1a' }
      ],
      guard: [{ shape: 'flame', n: 3, ang: [90, 180], v: [0.8, 1.6], drag: 0.9, size: [2, 3], life: 9 }]
    },

    // ---- 松崎(ピルエット):竜巻のように回りながら蹴り上がる。ひらめく光のリボン ----
    pirouette: {
      start: [{ shape: 'ring', at: 'ground', n: 1, size: 4, grow: 0.6, life: 14, color: '#ffc8e8' }],
      trail: { from: 4, to: 40, every: 1, emit: [
        { shape: 'spark', at: 'body', n: 2, ang: [0, 360], v: [0.2, 0.7], spread: 14, spreadY: 22, size: [1.4, 2.4], life: 14, color: ['#ffffff', '#ffc8e8', '#ffe48a'], color2: '#9a3a7a' }
      ] },
      land: [{ shape: 'ring', at: 'ground', n: 1, size: 3, grow: 0.8, life: 12, color: '#ffc8e8' },
             { shape: 'spark', at: 'ground', n: 5, ang: [30, 150], v: [1, 2], g: 0.06, spread: 8, size: 2, life: 14, color: ['#ffffff', '#ffc8e8'], color2: '#9a3a7a' }],
      hit: [
        { shape: 'spark', n: 7, ang: [0, 360], v: [1.2, 3], drag: 0.9, size: [2, 3.2], life: 12, color: ['#ffffff', '#ffc8e8', '#ffe48a'], color2: '#9a3a7a' },
        { shape: 'ring', n: 1, size: 2, grow: 0.9, life: 10, color: '#ffc8e8' }
      ],
      guard: [{ shape: 'spark', n: 3, ang: [90, 180], v: [1, 2], drag: 0.9, size: 2, life: 9, color: '#d8c0d0', color2: '#6a3a5a' }]
    },

    // ---- 中野(パパキック):父さんの 2 連続蹴り上げ。蹴るたびに PA ----
    papakick: {
      start: [
        { shape: 'text', at: 'tip', text: 'PA', n: 1, ang: [40, 70], v: 1, life: 18, size: 2, color: '#ffe48a', color2: '#4a2a04' },
        { shape: 'ring', at: 'tip', n: 1, size: 2, grow: 0.9, life: 9, color: '#ffe48a' }
      ],
      at: { 11: [
        { shape: 'text', at: 'tip', text: 'PA!', n: 1, ang: [60, 100], v: 1, life: 20, size: 2, color: '#ff9a4a', color2: '#4a1a04' },
        { shape: 'ring', at: 'tip', n: 1, size: 2, grow: 1.1, life: 10, color: '#ff9a4a' }
      ] },
      trail: { from: 4, to: 28, every: 2, emit: [
        { shape: 'shard', at: 'tip', n: 1, ang: [150, 210], v: [0.3, 0.7], size: [1.8, 2.6], life: 9, color: ['#ffe48a', '#ff9a4a'], color2: '#4a2a04' }
      ] },
      land: [{ shape: 'cloud', at: 'ground', n: 4, ang: [0, 180], v: [0.8, 1.8], drag: 0.92, size: [2, 3], life: 14, color: DUST }],
      hit: [
        { shape: 'spark', n: 5, ang: [0, 180], v: [1.5, 3], drag: 0.9, size: [2, 3.2], life: 11, color: '#ffe48a', color2: '#ff7a1a' },
        { shape: 'ring', n: 1, size: 2, grow: 0.9, life: 10, color: '#ffe48a' }
      ],
      guard: [{ shape: 'spark', n: 2, ang: [90, 180], v: [1, 2], drag: 0.9, size: 2, life: 8, color: '#d8c890', color2: '#7a5412' }]
    },

    // ---- 佐々木(ラストスパート):最後の力で、斜め上へ一気に蹴り上がる。残像と速度線 ----
    lastspurt: {
      ghost: 4, ghostEvery: 2,
      start: [{ shape: 'cloud', at: 'feet', n: 4, ang: [150, 185], v: [1, 2], drag: 0.9, size: [2, 3], life: 13, color: DUST }],
      trail: { from: 4, to: 40, every: 1, emit: [
        { shape: 'line', at: 'body', n: 1, ang: 180, v: 0, spreadY: 18, size: [4, 8], life: 6, color: '#ffffff' },
        { shape: 'flame', at: 'feet', n: 1, ang: [170, 190], v: 0.4, size: [2, 3], life: [6, 9] }
      ] },
      land: [{ shape: 'cloud', at: 'ground', n: 5, ang: [0, 180], v: [0.8, 2], drag: 0.92, size: [2, 3.2], life: 15, color: DUST }],
      hit: [
        { shape: 'spark', n: 5, ang: [0, 180], v: [1.5, 3.2], drag: 0.9, size: [2, 3.2], life: 11, color: '#fff2a8', color2: '#ff7a1a' },
        { shape: 'text', text: '!!', n: 1, ang: 90, v: 0.7, life: 20, size: 2, color: '#ffb02a', color2: '#4a1a04' }
      ],
      guard: [{ shape: 'line', n: 3, ang: [120, 180], v: [0.6, 1.4], size: [3, 4], life: 8, color: '#c0c8d0' }]
    },

    // ---- 高橋(アップセル):上向きに蹴り上げて、客単価アップ。矢印と金貨 ----
    upsell: {
      start: [{ shape: 'cloud', at: 'feet', n: 3, ang: [150, 180], v: 0.9, drag: 0.9, size: [1.8, 2.6], life: 12, color: DUST }],
      trail: { from: 8, to: 20, every: 2, emit: [
        { shape: 'arrow', at: 'tip', n: 1, up: true, ang: [70, 110], v: [0.4, 0.8], spread: 3, size: 1.8, life: 14, color: '#6dff93', color2: '#0b3a1a' }
      ] },
      hit: [
        { shape: 'coin', n: 4, ang: [50, 130], v: [1.8, 3], g: 0.12, spread: 3, size: 2.2, life: 26 },
        { shape: 'arrow', n: 2, up: true, ang: [70, 110], v: [0.6, 1.2], spread: 5, size: 2, life: 18, color: '#6dff93', color2: '#0b3a1a' }
      ],
      guard: [{ shape: 'coin', n: 1, ang: [90, 130], v: 1.2, g: 0.1, size: 2, life: 16 }]
    },

    // ---- 石井(登頂):山頂めざして、いちばん高く跳び上がる。雪と氷の結晶 ----
    summit: {
      start: [
        { shape: 'cloud', at: 'feet', n: 6, ang: [0, 180], v: [0.8, 2], drag: 0.92, size: [2, 3.2], life: 15, color: ['#f4f8ff', '#cfe0f4'] },
        { shape: 'crystal', at: 'feet', n: 4, ang: [60, 120], v: [1.6, 2.8], g: 0.16, spread: 4, size: [1.4, 2.2], life: 20, color: ['#a8e0ff', '#e6f6ff'], color2: '#1b3a5a' }
      ],
      trail: { from: 6, to: 60, every: 2, emit: [
        { shape: 'crystal', at: 'back', n: 1, ang: [200, 340], v: [0.3, 0.8], g: 0.05, spread: 5, size: [1.2, 2], life: 18, color: ['#a8e0ff', '#e6f6ff'], color2: '#1b3a5a' },
        { shape: 'spark', at: 'tip', n: 1, ang: [0, 360], v: 0.3, spread: 3, size: 1.6, life: 10, color: '#ffffff', color2: '#7cc4f0' }
      ] },
      land: [{ shape: 'cloud', at: 'ground', n: 7, ang: [0, 180], v: [0.8, 2.2], drag: 0.92, size: [2.2, 3.6], life: 16, color: ['#f4f8ff', '#cfe0f4'] },
             { shape: 'ring', at: 'ground', n: 1, size: 3, grow: 0.9, life: 13, color: '#cfeeff' }],
      hit: [
        { shape: 'crystal', n: 7, ang: [20, 160], v: [1.6, 3.2], g: 0.14, spread: 3, size: [1.4, 2.4], life: 18, color: ['#a8e0ff', '#7cc4f0', '#e6f6ff'], color2: '#1b3a5a' },
        { shape: 'spark', n: 3, ang: [0, 180], v: [1.5, 3], drag: 0.9, size: [2, 3], life: 10, color: '#ffffff', color2: '#7cc4f0' }
      ],
      guard: [{ shape: 'crystal', n: 3, ang: [60, 150], v: [1, 2], g: 0.14, size: 1.6, life: 14, color: ['#a8e0ff', '#e6f6ff'], color2: '#1b3a5a' }]
    }
  };
})();
