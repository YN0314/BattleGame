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
//   技の入力方式は docs/CharacterSetup.md の skill に合わせる(command=コマンド入力 / charge=ため入力 / all=すべて)
Game.Config.characters = {
  order: ['nakagawa', 'imai', 'kira', 'koshika', 'matsuzaki', 'nakano', 'sasaki', 'takahashi_k', 'ishii_k'],     // 選択画面に並べる順(HERO・TAKAHASHI・ISHII は 2026-12-01 に外した。takahashi_k / ishii_k に統合)

  // 写真(ワイシャツ・ネクタイ・スラックス・眼鏡)をもとにしたキャラ。真面目で技術好き。コマンド入力(command)
  //   カバン投げ(↓↘→+P)・書類ばらまき(↓↘→+K)・REFACTOR(→↓↘+P)・ヒールキック(→↓↘+K)・COMMIT(↓↙←+P)・超必殺 OVERTIME
  //   足は遅め・ジャンプは低めだが、通常技のリーチは長い。(2026-12-01:ため入力と投げ(叩きつけ)の技を、コマンド入力に組み替えた)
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
    specials: ['overtime', 'uppercut', 'flashkick', 'briefcase', 'paperToss', 'commit'],
    overrides: {
      standPunch: { hitbox: { x: 6, y: -40, w: 24, h: 8 } },               // リーチが長い
      standKick: { damage: 9 },
      uppercut: { label: 'REFACTOR', damage: 14 },                          // →↓↘+P:対空(技術好き:構造を作り直す)
      flashkick: { label: 'HEEL KICK', command: 'uppercut', damage: 13 },   // →↓↘+K:コマンド入力のヒールキック
      paperToss: { command: 'fireball', button: 'kick' }                    // ↓↘→+K:書類ばらまき(ボタンはキック)
    }
  },

  // 写真から:今井。社長・淡泊・誤記に強い経営者。all(コマンド・ため・投げのすべて)
  //   STAMP 決裁印(↓↘→+P)・RED PEN 赤ペン訂正(←ため→+K)・DECISION 経営判断(→↓↘+P)・DISMISS 解任(↓ため↑+K)・
  //   FIRED 解雇(←↙↓↘→+P の投げ)・超必殺 TAKEOVER(飛び道具)と RESTRUCTURE(←↙↓↘→を2回+P の投げ)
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
    specials: ['restructure', 'takeover', 'fired', 'stamp', 'uppercut', 'redpen', 'flashkick'],   // ←↓→←↓→ は ↓→↓→ を含むので、投げの超必殺(restructure)を飛び道具の超必殺(takeover)より先に判定する。投げ(fired)は stamp より先(半回転で投げ、遠いときは stamp へ)
    overrides: {
      uppercut: { label: 'DECISION', damage: 14 },
      flashkick: { label: 'DISMISS', damage: 14 }
    }
  },

  // 写真から:kira。アプリケーションエンジニア・投資好き・声が通る・かっこいい。ため入力(charge)
  //   COIN SHOT(←ため→+P)・VOICE(←ため→+K)・RALLY 上昇相場(↓ため↑+P)・CUT LOSS 損切り(↓ため↑+K。後ろへ跳びながら蹴る)・超必殺 BULL RUN
  kira: {
    name: 'KIRA',
    stage: 'street', tag: 'PHOTO',
    sprite: 'kira_v',
    body: { walkSpeed: 1.55, jumpVelocity: -7.1 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['bullrun', 'coinshot', 'voice', 'uppercut', 'flashkick'],
    overrides: {
      crouchKick: { damage: 7 },
      uppercut: { label: 'RALLY', command: 'flashkick', damage: 14 },
      flashkick: { label: 'CUT LOSS', launch: { vy: -7.6, vx: -1.6 }, damage: 13 }
    }
  },

  // 写真から:koshika。営業・人事・キッチンカー・多種多様・タバコ。コマンド入力(command)。技の種類が多い
  //   FRYING PAN(↓↘→+P。山なりに飛ぶ)・SMOKE(↓↘→+K。漂う煙)・WOK FIRE(→↓↘+P)・DELIVERY(↓↙←+K。突進)・SMOKE BREAK 一服(↓↙←+P。ゲージ回復)・超必殺 FOOD TRUCK
  koshika: {
    name: 'KOSHIKA',
    stage: 'street', tag: 'PHOTO',
    sprite: 'koshika_v',
    body: { walkSpeed: 1.75, jumpVelocity: -7.4 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['foodtruck', 'fryingpan', 'smoke', 'uppercut', 'delivery', 'smokebreak'],
    overrides: {
      standKick: { damage: 9 },
      uppercut: { label: 'WOK FIRE', damage: 13 }
    }
  },

  // 写真から:nakano。インフラエンジニア・明るい・子持ち・ムードメーカー・タバコ。ため入力(charge)
  //   PACKET(←ため→+P)・BALANCER(←ため→+K。3方向)・CHEER UP 応援(↓ため↑+P。ゲージ回復)・PAPA KICK(↓ため↑+K)・超必殺 DDOS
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
    specials: ['ddos', 'packet', 'balancer', 'cheerup', 'flashkick'],
    overrides: {
      standPunch: { damage: 6 },
      flashkick: { label: 'PAPA KICK', damage: 13 }
    }
  },

  // 写真から:matsuzaki。マネージメント・やさしい・厳しい・かわいいもの好き。ため入力(charge)
  //   PLUSH TOSS(←ため→+P。山なり)・STRICT 厳しい指導(←ため→+K。踏み込み)・CUDDLE やさしさ(↓ため↑+P。体力・ゲージ回復)・PIROUETTE(↓ため↑+K)・超必殺 TOUGH LOVE(投げ)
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
    specials: ['toughlove', 'plushtoss', 'strict', 'cuddle', 'flashkick'],
    overrides: {
      standKick: { damage: 8 },
      flashkick: { label: 'PIROUETTE', damage: 12 }
    }
  },

  // 写真から:sasaki。アプリケーションエンジニア・真面目・引っ込み思案・頑張り屋・タバコ。コマンド入力(command)
  //   HOTFIX(↓↘→+P)・TRY HARD 頑張りの突進(↓↘→+K)・ALL NIGHTER 徹夜(→↓↘+P)・HIDE 引っ込み(↓↙←+K。後ろへ跳んでかわす)・SMOKE BREAK 一服(↓↙←+P)・超必殺 DEATH MARCH(投げ)
  sasaki: {
    name: 'SASAKI',
    stage: 'street', tag: 'PHOTO',
    sprite: 'sasaki_v',
    body: { walkSpeed: 1.65, jumpVelocity: -7.2 },
    normals: {
      standPunch: 'standPunch', standKick: 'standKick',
      crouchPunch: 'crouchPunch', crouchKick: 'crouchKick',
      jumpPunch: 'jumpPunch', jumpKick: 'jumpKick',
      throw: 'throw'
    },
    specials: ['deathmarch', 'hotfix', 'tryhard', 'uppercut', 'hide', 'smokebreak'],
    overrides: {
      uppercut: { label: 'ALL NIGHTER', damage: 13 },
      smokebreak: { gain: { meter: 30, health: 6 } }                         // KOSHIKA よりゲージは少なく、体力は多め
    }
  },
  // kira さんの brave-fighters から:タカハシ(ID は takahashi_k)。営業・敏腕・ギャグ好き。ため入力(charge)。絵は kira さんの画像(takahashi_k_sheet)
  //   CARD SHOT 名刺(←ため→+P)・TEIJI SLIDE 定時スライド(←ため→+K。下段)・PUN BOMB ダジャレ(↓ため→+P。笑い声の吹き出し)・
  //   CLOSING 成約アッパー(↓ため↑+P)・超必殺 FINAL APPROVAL 最終決裁(名刺の嵐)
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
    specials: ['finalapproval', 'cardshot', 'slide', 'punbomb', 'uppercut'],
    overrides: { uppercut: { label: 'CLOSING', command: 'flashkick', damage: 14 } }
  },
  // kira さんの brave-fighters から:ケンタロウ = ISHII(ID は ishii_k)。アプリケーションエンジニア・登山・淡泊・ドライ。ため入力(charge)。絵は kira さんの画像(ishii_k_sheet。社内用)
  //   SNOWBALL 雪玉(←ため→+P)・CRAMPON アイゼンキック(←ため→+K。踏み込みの飛び蹴り)・ICE AXE ピッケル(↓ため↑+P)・SUMMIT 山頂(↓ため↑+K。高く跳ぶ)・超必殺 AVALANCHE 雪崩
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
    specials: ['avalanche', 'snowball', 'flyKick', 'uppercut', 'flashkick'],
    overrides: {
      flyKick: { label: 'CRAMPON', command: 'sonic', damage: 12 },
      uppercut: { label: 'ICE AXE', command: 'flashkick', damage: 14 },
      flashkick: { label: 'SUMMIT', launch: { vy: -8.6, vx: 1.0 }, damage: 13 }
    }
  },
};
