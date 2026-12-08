// キャラクターの定義。技そのものは moves.config.js(技ライブラリ)にあり、ここでは「どの技を使うか」を決める。
//   name       : 表示名
//   stage      : このキャラが戦うステージ(display.config.js の stage.list のキー。対戦の舞台は1Pのキャラで決まる)
//   tag        : 選択画面とVS画面に出す短い肩書き(英大文字・数字のみ)
//   sprite     : 見た目の種類(palettes.js の Game.Data.Looks のキー。'hero' = 道着、'nakagawa' = ワイシャツ姿)
//   body       : 体の数値の上書き(physics.config.js の項目名。書かなければ共通の値)
//   scale      : キャラの大きさの倍率(書かなければ 1。0.9 なら1割小さく)。足元を中心に、絵も当たり判定(体の寸法・喰らい判定・技の判定・投げの距離・飛び道具の出る位置)も同じ倍率で拡大・縮小する。歩く速さ・ジャンプ・技の発生や硬直のフレーム、飛び道具の大きさと速さは変わらない
//   normals    : 通常技の割り当て。左=技の枠(ポーズ名と同じ)、右=技ライブラリの技名
//   normals の throw: 投げ技(書かなければそのキャラは投げられない)
//   specials   : 使える必殺技(技ライブラリの技名)。コマンドが重なる場合は先に書いたものを優先
//   overrides  : 技の数値の上書き。{ 技名: { 項目: 値 } }(同じ技でもこのキャラだけ威力を変える、など)
//                projectile の中の項目は { projectile: { damage: 12 } } のように書く
//                label(技の名前)・command(コマンド)・button(ボタン)も上書きできる。同じ技を、キャラごとに別の名前・別のコマンドで使える
//   必殺技は全員コマンド入力で、同じ型にそろえる(2026-12-07。ため入力は廃止。設計書 11b.66):
//     ↓↘→+P = 飛び道具 / ↓↘→+K = 前へ踏み出す長いリーチの攻撃 / →↓↘+P = パンチの対空 / →↓↘+K = キックの対空 / 超必殺(↓↘→↓↘→+P か ←↓→←↓→+P)
//   specials は 超必殺 → 対空(→↓↘) → ↓↘→ の順に書く(↓↘→↓↘→ は ↓↘→ を、→↓↘ の入力は前歩きの ↓↘→ と重なるので、長いもの・対空を先に判定する)
Game.Config.characters = {
  order: ['nakagawa', 'imai', 'kira', 'koshika', 'matsuzaki', 'nakano', 'sasaki', 'takahashi_k', 'ishii_k'],     // 選択画面に並べる順(HERO・TAKAHASHI・ISHII は 2026-12-01 に外した。takahashi_k / ishii_k に統合)

  // 写真(ワイシャツ・ネクタイ・スラックス・眼鏡)をもとにしたキャラ。真面目で技術好き。コマンド入力(command)
  //   BRIEFCASE カバン投げ(↓↘→+P)・COMMIT(↓↘→+K。踏み込み)・REFACTOR(→↓↘+P)・HEEL KICK(→↓↘+K)・超必殺 OVERTIME
  //   足は遅め・ジャンプは低めだが、通常技のリーチは長い。(2026-12-07:書類ばらまき(↓↘→+K)を外し、COMMIT を ↓↘→+K に)
  nakagawa: {
    name: 'NAKAGAWA',
    stage: 'karaoke', tag: 'OFFICE',
    sprite: 'nakagawa_design',
    body: { walkSpeed: 1.35, jumpVelocity: -6.6 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['overtime', 'uppercut', 'flashkick', 'briefcase', 'commit'],
    overrides: {
      standPunch: { hitbox: { x: 6, y: -40, w: 24, h: 8 } },               // リーチが長い
      standKick: { damage: 9 },
      uppercut: { label: 'REFACTOR', damage: 14 },                          // →↓↘+P:対空(技術好き:構造を作り直す)
      flashkick: { label: 'HEEL KICK', damage: 13 }                          // →↓↘+K:ヒールキック
    }
  },

  // 写真から:今井。社長・淡泊・誤記に強い経営者
  //   STAMP 決裁印(↓↘→+P)・TOP DOWN トップダウン(↓↘→+K。踏み込み)・DECISION 経営判断(→↓↘+P)・DISMISS 解任(→↓↘+K)・
  //   超必殺 TAKEOVER(飛び道具)と RESTRUCTURE(←↙↓↘→を2回+P の投げ)。(2026-12-07:RED PEN(ため)と FIRED(投げ)を外した)
  imai: {
    name: 'IMAI',
    stage: 'street', tag: 'PHOTO',
    sprite: 'imai_a',
    body: { walkSpeed: 1.5, jumpVelocity: -7.0 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['restructure', 'takeover', 'uppercut', 'flashkick', 'stamp', 'lunge'],   // ←↓→←↓→ は ↓→↓→ を含むので、投げの超必殺(restructure)を飛び道具の超必殺(takeover)より先に判定する
    overrides: {
      uppercut: { label: 'DECISION', damage: 14 },
      flashkick: { label: 'DISMISS', damage: 14 },
      lunge: { label: 'TOP DOWN', damage: 14 }
    }
  },

  // 写真から:kira。アプリケーションエンジニア・投資好き・声が通る・かっこいい
  //   COIN SHOT(↓↘→+P)・GO LONG 買い持ち(↓↘→+K。踏み込み)・RALLY 上昇相場(→↓↘+P)・CUT LOSS 損切り(→↓↘+K)・超必殺 BULL RUN
  //   (2026-12-07:ため入力をやめ、VOICE(←ため→+K の飛び道具)を外した)
  kira: {
    name: 'KIRA',
    stage: 'street', tag: 'PHOTO',
    sprite: 'kira_sheet',
    body: { walkSpeed: 1.55, jumpVelocity: -7.1 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['bullrun', 'uppercut', 'flashkick', 'coinshot', 'lunge'],
    overrides: {
      crouchKick: { damage: 7 },
      uppercut: { label: 'RALLY', damage: 14 },
      flashkick: { label: 'CUT LOSS', damage: 13 },                      // 対空なので、ほかのキャラと同じく前へ跳ぶ(以前は後ろへ跳んでいた)
      lunge: { label: 'GO LONG' }
    }
  },

  // 写真から:koshika。営業・人事・キッチンカー・多種多様・タバコ
  //   FRYING PAN(↓↘→+P。山なりに飛ぶ)・DELIVERY(↓↘→+K。突進)・WOK FIRE(→↓↘+P)・FLAMBE(→↓↘+K)・超必殺 FOOD TRUCK
  //   (2026-12-07:SMOKE(↓↘→+K)と SMOKE BREAK(↓↙←+P)を外し、DELIVERY を ↓↘→+K に)
  koshika: {
    name: 'KOSHIKA',
    stage: 'street', tag: 'PHOTO',
    sprite: 'koshika_sheet',
    body: { walkSpeed: 1.75, jumpVelocity: -7.4 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['foodtruck', 'uppercut', 'flashkick', 'fryingpan', 'delivery'],
    overrides: {
      standKick: { damage: 9 },
      uppercut: { label: 'WOK FIRE', damage: 13 },
      flashkick: { label: 'FLAMBE', damage: 12 }
    }
  },

  // 写真から:nakano。インフラエンジニア・明るい・子持ち・ムードメーカー・タバコ
  //   PACKET(↓↘→+P)・DEPLOY(↓↘→+K。踏み込み)・CHEER UP 応援(→↓↘+P。拳を突き上げる対空)・PAPA KICK(→↓↘+K)・超必殺 DDOS
  //   (2026-12-07:ため入力をやめ、BALANCER(3方向の飛び道具)と、ゲージ回復の CHEER UP を外した。CHEER UP の名前は対空に付けた)
  nakano: {
    name: 'NAKANO',
    stage: 'street', tag: 'PHOTO',
    sprite: 'nakano_striped',
    body: { walkSpeed: 1.4, jumpVelocity: -6.9 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['ddos', 'uppercut', 'flashkick', 'packet', 'lunge'],
    overrides: {
      standPunch: { damage: 6 },
      uppercut: { label: 'CHEER UP', damage: 13 },
      flashkick: { label: 'PAPA KICK', damage: 13 },
      lunge: { label: 'DEPLOY' }
    }
  },

  // 写真から:matsuzaki。マネージメント・やさしい・厳しい・かわいいもの好き
  //   PLUSH TOSS(↓↘→+P。山なり)・STRICT 厳しい指導(↓↘→+K。踏み込み)・UPLIFT 励まし(→↓↘+P)・PIROUETTE(→↓↘+K)・超必殺 TOUGH LOVE(投げ)
  //   (2026-12-07:ため入力をやめ、回復の CUDDLE を外した)
  matsuzaki: {
    name: 'MATSUZAKI',
    stage: 'street', tag: 'PHOTO',
    sprite: 'matsuzaki_coat',
    scale: 0.9,
    body: { walkSpeed: 1.7, jumpVelocity: -7.3 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['toughlove', 'uppercut', 'flashkick', 'plushtoss', 'strict'],
    overrides: {
      standKick: { damage: 8 },
      uppercut: { label: 'UPLIFT', damage: 13 },
      flashkick: { label: 'PIROUETTE', damage: 12 }
    }
  },

  // 写真から:sasaki。アプリケーションエンジニア・真面目・引っ込み思案・頑張り屋・タバコ
  //   HOTFIX(↓↘→+P)・TRY HARD 頑張りの突進(↓↘→+K)・ALL NIGHTER 徹夜(→↓↘+P)・LAST SPURT 追い込み(→↓↘+K)・超必殺 DEATH MARCH(投げ)
  //   (2026-12-07:HIDE と SMOKE BREAK(↓↙←)を外した)
  sasaki: {
    name: 'SASAKI',
    stage: 'street', tag: 'PHOTO',
    sprite: 'sasaki_white',
    body: { walkSpeed: 1.65, jumpVelocity: -7.2 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['deathmarch', 'uppercut', 'flashkick', 'hotfix', 'tryhard'],
    overrides: {
      uppercut: { label: 'ALL NIGHTER', damage: 13 },
      flashkick: { label: 'LAST SPURT', damage: 12 }
    }
  },
  // kira さんの brave-fighters から:タカハシ(ID は takahashi_k)。営業・敏腕・ギャグ好き。絵は kira さんの画像(takahashi_k_sheet)
  //   CARD SHOT 名刺(↓↘→+P)・TEIJI SLIDE 定時スライド(↓↘→+K。下段)・CLOSING 成約アッパー(→↓↘+P)・UPSELL 上乗せ(→↓↘+K)・
  //   超必殺 FINAL APPROVAL 最終決裁(名刺の嵐)。(2026-12-07:ため入力をやめ、PUN BOMB(↓ため→+P)を外した)
  takahashi_k: {
    name: 'TAKAHASHI',
    stage: 'tokyo', tag: 'BRAVE',
    sprite: 'takahashi_k',
    body: {},
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['finalapproval', 'uppercut', 'flashkick', 'cardshot', 'slide'],
    overrides: {
      uppercut: { label: 'CLOSING', damage: 14 },
      flashkick: { label: 'UPSELL', damage: 12 }
    }
  },
  // kira さんの brave-fighters から:ケンタロウ = ISHII(ID は ishii_k)。アプリケーションエンジニア・登山・淡泊・ドライ。絵は kira さんの画像(ishii_k_sheet。社内用)
  //   SNOWBALL 雪玉(↓↘→+P)・CRAMPON アイゼンキック(↓↘→+K。踏み込みの飛び蹴り)・ICE AXE ピッケル(→↓↘+P)・SUMMIT 山頂(→↓↘+K。高く跳ぶ)・超必殺 AVALANCHE 雪崩
  //   (2026-12-07:ため入力をコマンド入力に変えた)
  ishii_k: {
    name: 'ISHII',
    stage: 'scramble', tag: 'BRAVE',
    sprite: 'ishii_k',
    body: {},
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['avalanche', 'uppercut', 'flashkick', 'snowball', 'flyKick'],
    overrides: {
      flyKick: { label: 'CRAMPON', damage: 12 },
      uppercut: { label: 'ICE AXE', damage: 14 },
      flashkick: { label: 'SUMMIT', launch: { vy: -8.6, vx: 1.0 }, damage: 13 }
    }
  },
};
