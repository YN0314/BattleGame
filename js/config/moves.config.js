// 技ライブラリ。すべての技をここに名前付きで登録する(どのキャラがどの技を使うかは characters.config.js)。
// 数値を変えてリロードすれば調整できる。
//   command        : 必殺技のコマンド名(input.config.js の commands のキー)
//   cost           : 必殺技ゲージの消費量(超必殺技)。足りないと出ない
//   noMeter        : true ならこの技ではゲージがたまらない
//   label          : 技の名前(ポーズ画面の技の一覧に出る。日本語で書く)
//   title          : 超必殺技の発動演出に出す名前(日本語・英大文字・数字。大きい文字で出るので、短めに)
//   chip           : ガードされても、ダメージの何割かを削る(削り)
//   button         : 必殺技を出すボタン('punch'(省略時) / 'kick')
//   buttons        : どのボタンでも出せる技のとき、ボタンの名前の並び(button より優先)。投げの超必殺は ['punch', 'kick']
//   pose           : 使うポーズ名(省略すると技の枠の名前)
//   needClose      : コマンド投げが出る最大の距離(これより遠いと出ない。range との間は空振りになる)。投げの超必殺(cost あり)は、距離に関係なく出る(つかめなければ空振り)ので使わない
//   lift/liftStart : 投げで相手を持ち上げる高さ(px)と、持ち上げ始めるフレーム
//   whiffFrames    : 投げを空振りしたときの動作の長さ(フレーム)
//   poseAt         : 投げのポーズ切り替えフレーム(例 [0,6,18,30])
//   techFrames     : 投げ抜けできるフレーム数(投げられた側が、つかまれてからこの間にパンチ+キック同時押しで抜けられる)。省略すると抜けられない
//   throw          : true なら投げ技(range=届く距離, grabDist=つかんだ位置, hitFrame=投げ飛ばす瞬間, frames=全体の長さ)
//   startup        : 発生(攻撃判定が出るまでのフレーム数)
//   active         : 持続(攻撃判定が出ているフレーム数)
//   recovery       : 硬直(判定が消えたあと動けないフレーム数)。ジャンプ攻撃は着地まで続くため使わない
//   damage         : ダメージ
//   hitstun        : 当たった相手ののけぞりフレーム数
//   knockback      : 当たった相手が後ろへ押される初速(px/フレーム)
//   hitstop        : ヒット時に両者が止まるフレーム数(ガードされたときは少し短くなる)
//   blockstun      : ガードされたときの相手のガード硬直フレーム数
//   blockKnockback : ガードされたときの相手が押される初速(px/フレーム)
//   knockdown      : true なら、当たった相手はダウンする
//   hitbox         : 攻撃判定の箱。足元の中央が原点で、右向きの場合の座標(左向きは自動で反転)。yは上が負
//   cancel         : 'special' = 当てた(ガードされた)あと、必殺技・超必殺技の入力で硬直を打ち切って出せる / 'super' = 超必殺技だけ
//   gain           : 自分を回復する技(一服・応援・やさしさ)。{ health: 体力, meter: ゲージ } が、startup のフレームで増える。当たり判定はなく、出している間は無防備
//   launch.vx      : 負の値にすると、後ろへ跳ぶ(当たり判定のない技に付けると、身をかわす技になる。invuln で無敵の長さ)
//   projectile の追加項目: look(見た目。renderer.js の LOOKS)/ vy・gravity(山なりに飛ぶ)/ life(消えるまでのフレーム)/ spread(数発に広がる)
//   cost の付いた throw : 投げの超必殺技(ゲージを消費して、世界が止まる演出が入る)
//   hitbox の配列 : [{ t, x, y, w, h }, ...] と書くと、判定が出てから t フレーム目以降はその箱に切り替わる(技の途中で伸びる)
//   level          : ガードのされ方
//                    'high' = 上段(立ちガードのみ可) / 'low' = 下段(しゃがみガードのみ可) / 'mid' = 中段(どちらでも可)
Game.Config.moves = {
  standPunch: {
    label: '弱パンチ',
    cancel: 'special',
    startup: 4, active: 3, recovery: 8,
    damage: 5, hitstun: 14, knockback: 2.2, hitstop: 5,
    blockstun: 10, blockKnockback: 1.6,
    hitbox: { x: 6, y: -40, w: 20, h: 8 }, level: 'mid'
  },
  standKick: {
    label: '弱キック',
    cancel: 'special',
    startup: 7, active: 4, recovery: 12,
    damage: 8, hitstun: 18, knockback: 3.0, hitstop: 7,
    blockstun: 13, blockKnockback: 2.2,
    hitbox: [{ t: 0, x: 4, y: -33, w: 17, h: 10 }, { t: 2, x: 4, y: -33, w: 24, h: 10 }], level: 'mid'
  },
  crouchPunch: {
    cancel: 'special',
    startup: 5, active: 3, recovery: 8, crouch: true,
    damage: 4, hitstun: 13, knockback: 1.8, hitstop: 5,
    blockstun: 9, blockKnockback: 1.4,
    hitbox: { x: 6, y: -23, w: 20, h: 8 }, level: 'mid'
  },
  crouchKick: {
    cancel: 'special',
    startup: 7, active: 4, recovery: 14, crouch: true,
    damage: 6, hitstun: 18, knockback: 2.6, hitstop: 6,
    blockstun: 13, blockKnockback: 2.0, knockdown: true,
    hitbox: { x: 2, y: -9, w: 25, h: 8 }, level: 'low'
  },
  jumpPunch: {
    startup: 5, active: 6, recovery: 0, air: true,
    damage: 6, hitstun: 16, knockback: 2.2, hitstop: 5,
    blockstun: 12, blockKnockback: 1.6,
    hitbox: { x: 4, y: -37, w: 21, h: 9 }, level: 'high'
  },
  jumpKick: {
    startup: 6, active: 8, recovery: 0, air: true,
    damage: 8, hitstun: 18, knockback: 2.8, hitstop: 6,
    blockstun: 14, blockKnockback: 2.0,
    hitbox: { x: 2, y: -27, w: 24, h: 10 }, level: 'high'
  },

  // ---- 強攻撃(弱攻撃より、リーチが長く、振りが大きい=発生・硬直が遅い。そのぶん威力も高い) ----
  standHPunch: {
    label: '強パンチ',
    cancel: 'special',
    startup: 9, active: 4, recovery: 17,
    advance: 1.8, advanceFrom: 6,                // 体ごと前へ流れる(出る少し前から)
    damage: 9, hitstun: 19, knockback: 3.4, hitstop: 8,
    blockstun: 13, blockKnockback: 2.4,
    hitbox: [{ t: 0, x: 6, y: -41, w: 24, h: 9 }, { t: 1, x: 6, y: -41, w: 33, h: 9 }], level: 'mid'
  },
  standHKick: {
    label: '強キック',
    cancel: 'special',
    startup: 12, active: 5, recovery: 21,
    advance: 1.4, advanceFrom: 8,
    damage: 13, hitstun: 22, knockback: 4.2, hitstop: 10,
    blockstun: 16, blockKnockback: 3.0, knockdown: true,
    hitbox: [{ t: 0, x: 4, y: -34, w: 22, h: 11 }, { t: 2, x: 4, y: -35, w: 36, h: 12 }], level: 'mid'
  },
  crouchHPunch: {
    cancel: 'special',
    startup: 8, active: 4, recovery: 16, crouch: true,
    advance: 1.5, advanceFrom: 5,
    damage: 8, hitstun: 18, knockback: 2.8, hitstop: 7,
    blockstun: 12, blockKnockback: 2.0,
    hitbox: { x: 6, y: -33, w: 26, h: 13 }, level: 'mid'
  },
  crouchHKick: {
    cancel: 'special',
    startup: 10, active: 5, recovery: 23, crouch: true,
    advance: 2.0, advanceFrom: 7,
    damage: 10, hitstun: 22, knockback: 3.4, hitstop: 8,
    blockstun: 15, blockKnockback: 2.6, knockdown: true,
    hitbox: { x: 2, y: -9, w: 31, h: 8 }, level: 'low'
  },
  jumpHPunch: {
    startup: 7, active: 8, recovery: 0, air: true,
    damage: 9, hitstun: 18, knockback: 2.8, hitstop: 7,
    blockstun: 13, blockKnockback: 2.0,
    hitbox: { x: 4, y: -38, w: 29, h: 10 }, level: 'high'
  },
  jumpHKick: {
    startup: 8, active: 10, recovery: 0, air: true,
    damage: 12, hitstun: 20, knockback: 3.2, hitstop: 8,
    blockstun: 15, blockKnockback: 2.4,
    hitbox: { x: 2, y: -27, w: 33, h: 12 }, level: 'high'
  },

  // ---- 必殺技(コマンドは input.config.js の commands) ----
  // 波動拳風:startup のフレームで飛び道具を出す。その後 recovery フレーム動けない。
  //   projectile: speed=速さ(px/フレーム) offsetX/offsetY=出る位置 w/h=当たりの大きさ
  //               以降は通常技と同じ(damage, hitstun, knockback, hitstop, blockstun, blockKnockback, level)
  fireball: {
    label: '火の玉',
    cancel: 'super',
    special: true, command: 'fireball',
    startup: 12, active: 0, recovery: 22,
    projectile: {
      speed: 3.2, offsetX: 20, offsetY: -33, w: 16, h: 12,
      damage: 10, hitstun: 18, knockback: 3.0, hitstop: 6,
      blockstun: 14, blockKnockback: 2.4, level: 'mid'
    }
  },
  // 昇竜拳風:startup のフレームで飛び上がる。
  //   invuln=技の出始めの無敵フレーム数  launch=飛び上がりの速さ(vy:上向きが負, vx:前へ)
  //   active=上昇中に攻撃判定が出ているフレーム数  landRecovery=着地後に動けないフレーム数
  uppercut: {
    label: 'アッパー',
    cancel: 'super',
    special: true, command: 'uppercut',
    startup: 3, active: 10, recovery: 0,
    invuln: 6, launch: { vy: -7.4, vx: 1.6 }, landRecovery: 24,
    damage: 14, hitstun: 20, knockback: 2.6, hitstop: 8,
    blockstun: 18, blockKnockback: 2.4, knockdown: true,
    hitbox: { x: 0, y: -58, w: 22, h: 46 }, level: 'mid'
  },

  // ---- ため技 ----
  // ソニックブーム風:←ため→+パンチ。速くて小さい飛び道具。出したあとの隙は大きめ。
  sonic: {
    label: 'ソニック',
    cancel: 'super',
    special: true, command: 'sonic', pose: 'fireball',
    startup: 10, active: 0, recovery: 26,
    projectile: {
      speed: 5.2, offsetX: 20, offsetY: -33, w: 14, h: 8,
      damage: 7, hitstun: 15, knockback: 2.4, hitstop: 5,
      blockstun: 12, blockKnockback: 2.0, level: 'mid'
    }
  },
  // サマーソルト風:→↓↘+キック(2026-12-07 にため入力から変更)。跳びながら蹴り上げる。ダウンを奪う。
  flashkick: {
    label: 'フラッシュキック',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick',
    startup: 4, active: 12, recovery: 0,
    launch: { vy: -8, vx: 1.2 }, landRecovery: 18,
    damage: 12, hitstun: 20, knockback: 2.4, hitstop: 7,
    blockstun: 16, blockKnockback: 2.2, knockdown: true,
    hitbox: { x: -2, y: -62, w: 26, h: 48 }, level: 'mid'
  },

  // ---- 投げ技(パンチ+キック同時押し)----
  // ガード中の相手にも成立する。相手が地上にいて、range 以内のときだけ。
  throw: {
    label: '投げ',
    throw: true, pose: 'throw',
    range: 32, grabDist: 26, hitFrame: 12, frames: 36, techFrames: 11,
    damage: 12, hitstun: 20, knockback: 2.6, hitstop: 8, knockdown: true,
    blockstun: 0, blockKnockback: 0, level: 'throw'
  },

  // 叩きつけ(コマンド投げ):←↙↓↘→+パンチ。通常の投げより遠くまで届き、ダメージが大きい。
  // 相手を持ち上げて地面に叩きつける。外すと大きな隙。
  slam: {
    label: '叩きつけ',
    throw: true, command: 'slam', pose: 'slam',
    needClose: 72, range: 52, grabDist: 26,
    liftStart: 6, lift: 26, hitFrame: 18, frames: 52, whiffFrames: 32, poseAt: [0, 6, 18, 30],
    damage: 22, hitstun: 24, knockback: 1.2, hitstop: 12, knockdown: true,
    blockstun: 0, blockKnockback: 0, level: 'throw'
  },

  // ---- 超必殺技(必殺技ゲージを cost だけ消費)----
  // スターブラスト:↓↘→↓↘→+パンチ(キーボード向けに ↓→↓→ でも可)。
  // 出始めに無敵。大きな飛び道具で、普通の飛び道具を打ち消して進む。ガードされても削る。
  superfireball: {
    label: 'スターブラスト',
    special: true, command: 'superfireball', pose: 'fireball',
    cost: 100, noMeter: true, title: 'スターブラスト', chip: 0.2,
    startup: 14, active: 0, recovery: 34, invuln: 14,
    projectile: {
      speed: 4.2, offsetX: 24, offsetY: -34, w: 44, h: 30, big: true,
      damage: 34, hitstun: 30, knockback: 4.0, hitstop: 12, knockdown: true,
      blockstun: 22, blockKnockback: 3.4, level: 'mid', chip: 0.2, noMeter: true
    }
  },

  // ---- NAKAGAWA 専用技(characters.config.js の nakagawa が使う)----
  // 書類ばらまき:←ため→+パンチ。紙の束を低く速く飛ばす。軽いが隙が小さい。(projectile.look = 'paper' で紙の見た目)
  paperToss: {
    label: '書類投げ',
    cancel: 'super',
    special: true, command: 'sonic', pose: 'paperToss',
    startup: 9, active: 0, recovery: 20,
    projectile: {
      look: 'paper', speed: 5.8, offsetX: 20, offsetY: -30, w: 16, h: 9,
      damage: 6, hitstun: 14, knockback: 2.2, hitstop: 5,
      blockstun: 11, blockKnockback: 1.8, level: 'mid'
    }
  },
  // カバン投げ:↓↘→+パンチ。ゆっくり大きく飛ぶ重い一撃。
  briefcase: {
    label: '書類カバン',
    cancel: 'super',
    special: true, command: 'fireball', pose: 'briefcase',
    startup: 16, active: 0, recovery: 26,
    projectile: {
      look: 'case', speed: 2.4, offsetX: 18, offsetY: -30, w: 20, h: 14,
      damage: 14, hitstun: 22, knockback: 3.4, hitstop: 8,
      blockstun: 16, blockKnockback: 2.8, level: 'mid'
    }
  },
  // 残業突入(超必殺技):書類の嵐。大きな飛び道具で、普通の飛び道具を打ち消して進む。
  overtime: {
    label: '残業',
    special: true, command: 'superfireball', pose: 'overtime',
    cost: 100, noMeter: true, title: '残業', chip: 0.2,
    startup: 14, active: 0, recovery: 34, invuln: 14,
    projectile: {
      look: 'paper', speed: 3.8, offsetX: 24, offsetY: -34, w: 48, h: 34, big: true,
      damage: 36, hitstun: 30, knockback: 4.0, hitstop: 12, knockdown: true,
      blockstun: 22, blockKnockback: 3.4, level: 'mid', chip: 0.2, noMeter: true
    }
  },

  // ---- 仮キャラ用の専用技 ----
  // advance = 技が出ている間(active)、前へ進む速さ
  flyKick: {                         // MEI:飛燕脚(前へ踏み込む飛び蹴り)。↓↘→+キック(2026-12-07 に →↓↘ から変更。ISHII の CRAMPON)
    label: '飛び蹴り',
    cancel: 'super',
    special: true, command: 'fireball', button: 'kick', pose: 'flyKick',
    startup: 8, active: 10, recovery: 16, advance: 2.8,
    damage: 12, hitstun: 20, knockback: 2.8, hitstop: 7,
    blockstun: 15, blockKnockback: 2.4, knockdown: true,
    hitbox: { x: 4, y: -38, w: 30, h: 13 }, level: 'mid'
  },
  tackle: {                          // BORIS:ショルダータックル(重いが大きく進む)
    label: 'タックル',
    cancel: 'super',
    special: true, command: 'sonic', pose: 'tackle',
    startup: 12, active: 12, recovery: 24, advance: 3.4,
    damage: 17, hitstun: 24, knockback: 3.6, hitstop: 9,
    blockstun: 17, blockKnockback: 3.0, knockdown: true,
    hitbox: { x: 2, y: -40, w: 26, h: 36 }, level: 'mid'
  },
  spinKick: {                        // ISA:回転蹴り(カポエイラ風)
    label: '回転蹴り',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick', pose: 'spinKick',
    startup: 9, active: 12, recovery: 18, advance: 2.2,
    damage: 13, hitstun: 20, knockback: 2.8, hitstop: 7,
    blockstun: 15, blockKnockback: 2.4, knockdown: true,
    hitbox: { x: 2, y: -50, w: 30, h: 26 }, level: 'high'
  },
  straight: {                        // JAX:ダッシュストレート(踏み込んで打つ強いパンチ)
    label: 'ストレート',
    cancel: 'super',
    special: true, command: 'sonic', pose: 'straight',
    startup: 10, active: 6, recovery: 20, advance: 3.2,
    damage: 15, hitstun: 22, knockback: 3.4, hitstop: 8,
    blockstun: 15, blockKnockback: 2.8, knockdown: true,
    hitbox: { x: 8, y: -43, w: 28, h: 11 }, level: 'mid'
  },
  chakram: {                         // PRIYA:円盤(掌底で飛ばす回転する輪)
    label: 'チャクラム',
    cancel: 'super',
    special: true, command: 'sonic', pose: 'palmStrike',
    startup: 10, active: 0, recovery: 22,
    projectile: {
      look: 'ring', speed: 4.6, offsetX: 22, offsetY: -34, w: 15, h: 15,
      damage: 10, hitstun: 17, knockback: 2.6, hitstop: 6,
      blockstun: 13, blockKnockback: 2.2, level: 'mid'
    }
  },

  // ======================================================================================================
  // ---- 社内メンバー専用の技(2026-12-01。docs/CharacterSetup.md の特徴から) ----
  //   コマンドの種類:command=コマンド入力(↓↘→ など) / charge=ため入力。どのキャラがどれを使うかは characters.config.js
  //   名前が同じ技(uppercut・flashkick・flyKick)は、キャラごとに overrides で名前・コマンド・数値を変えて使う
  // ======================================================================================================

  // ---- IMAI(社長・誤記に強い):all(コマンド・ため・投げ)----
  // 決裁印:↓↘→+パンチ。ゆっくり大きく飛ぶ重い一撃(決裁は重い)
  stamp: {
    label: 'ハンコ',
    cancel: 'super',
    special: true, command: 'fireball', pose: 'fireball',
    startup: 15, active: 0, recovery: 28,
    projectile: {
      look: 'stamp', speed: 2.6, offsetX: 22, offsetY: -34, w: 18, h: 18,
      damage: 13, hitstun: 21, knockback: 3.4, hitstop: 8,
      blockstun: 16, blockKnockback: 2.8, level: 'mid'
    }
  },
  // 赤ペン訂正:←ため→+キック。誤記を見逃さない、細く速い赤い線
  redpen: {
    label: '赤ペン',
    cancel: 'super',
    special: true, command: 'sonic', button: 'kick', pose: 'fireball',
    startup: 8, active: 0, recovery: 18,
    projectile: {
      look: 'pen', speed: 6.6, offsetX: 20, offsetY: -33, w: 18, h: 6,
      damage: 6, hitstun: 14, knockback: 2.0, hitstop: 4,
      blockstun: 10, blockKnockback: 1.6, level: 'mid'
    }
  },
  // 抜擢(旧:解雇。使っていない技):←↙↓↘→+パンチ(コマンド投げ)。淡々と告げる(IMAI は slam の絵がないので throw の絵を使う)
  fired: {
    label: '抜擢',
    throw: true, command: 'slam', pose: 'throw',
    needClose: 66, range: 48, grabDist: 24,
    liftStart: 6, lift: 22, hitFrame: 16, frames: 48, whiffFrames: 30,
    damage: 20, hitstun: 24, knockback: 1.4, hitstop: 12, knockdown: true,
    blockstun: 0, blockKnockback: 0, level: 'throw'
  },
  // 大型提携(旧:敵対的買収。超必殺・飛び道具):↓↘→↓↘→+パンチ。巨大な決裁印が、小さな印を従えて進む
  takeover: {
    label: '大型提携',
    special: true, command: 'superfireball', pose: 'fireball',
    cost: 100, noMeter: true, title: '大型提携', chip: 0.2,
    startup: 14, active: 0, recovery: 34, invuln: 14,
    projectile: {
      look: 'stamp', speed: 3.4, offsetX: 24, offsetY: -34, w: 46, h: 36, big: true,
      damage: 36, hitstun: 30, knockback: 4.0, hitstop: 12, knockdown: true,
      blockstun: 22, blockKnockback: 3.4, level: 'mid', chip: 0.2, noMeter: true
    }
  },
  // 経営革新(旧:リストラ。超必殺・投げ):←↙↓↘→を2回+パンチ。つかんだら離さない
  restructure: {
    label: '経営革新',
    throw: true, command: 'superthrow', buttons: ['punch', 'kick'], pose: 'throw',
    cost: 100, noMeter: true, title: '経営革新',
    fx: 'restructure', victimAnim: { rot: [0, -360, 8, 23] },          // 演出(movefx.config.js)。持ち上げ中、相手は宙返りする
    needClose: 70, range: 50, grabDist: 24,
    liftStart: 8, lift: 30, hitFrame: 24, frames: 64, whiffFrames: 34,
    damage: 40, hitstun: 30, knockback: 2.0, hitstop: 16, knockdown: true,
    blockstun: 0, blockKnockback: 0, level: 'throw'
  },

  // ---- TAKAHASHI(敏腕営業・ギャグ好き):charge ----
  // 名刺ショット:↓↘→+パンチ。速く、軽い
  cardshot: {
    label: '名刺ショット',
    cancel: 'super',
    special: true, command: 'fireball', pose: 'paperToss',
    startup: 9, active: 0, recovery: 20,
    projectile: {
      look: 'card', speed: 5.6, offsetX: 20, offsetY: -32, w: 14, h: 8,
      damage: 7, hitstun: 15, knockback: 2.4, hitstop: 5,
      blockstun: 11, blockKnockback: 1.8, level: 'mid'
    }
  },
  // ダジャレ:↓ため→+パンチ。笑い声(HA / HO)の吹き出しが、ゆっくり大きく飛ぶ
  punbomb: {
    label: 'ダジャレ爆弾',
    cancel: 'super',
    special: true, command: 'lowsonic', pose: 'palmStrike',
    startup: 14, active: 0, recovery: 30,
    projectile: {
      look: 'pun', speed: 2.1, offsetX: 20, offsetY: -34, w: 22, h: 16,
      damage: 11, hitstun: 22, knockback: 3.0, hitstop: 8,
      blockstun: 16, blockKnockback: 2.6, level: 'mid'
    }
  },
  // 最終決裁(超必殺・飛び道具):↓↘→↓↘→+パンチ。名刺の嵐
  finalapproval: {
    label: '最終決裁',
    special: true, command: 'superfireball', pose: 'overtime',
    cost: 100, noMeter: true, title: '最終決裁', chip: 0.2,
    startup: 14, active: 0, recovery: 34, invuln: 14,
    projectile: {
      look: 'card', speed: 3.8, offsetX: 24, offsetY: -34, w: 48, h: 34, big: true,
      damage: 36, hitstun: 30, knockback: 4.0, hitstop: 12, knockdown: true,
      blockstun: 22, blockKnockback: 3.4, level: 'mid', chip: 0.2, noMeter: true
    }
  },

  // ---- KOSHIKA(営業・人事・キッチンカー・タバコ):command ----
  // フライパン:↓↘→+パンチ。山なりに飛ぶ(近い相手の頭の上を越え、中間の距離に落ちる)
  fryingpan: {
    label: 'フライパン',
    cancel: 'super',
    special: true, command: 'fireball', pose: 'briefcase',
    startup: 16, active: 0, recovery: 28,
    projectile: {
      look: 'pan', speed: 3.3, vy: -3.4, gravity: 0.2, offsetX: 16, offsetY: -36, w: 18, h: 14,
      damage: 12, hitstun: 20, knockback: 3.2, hitstop: 7,
      blockstun: 15, blockKnockback: 2.6, level: 'mid'
    }
  },
  // 煙:↓↘→+キック。ゆっくり漂う煙。威力は小さいが、長くその場に残って近づきにくくする
  smoke: {
    label: '煙',
    cancel: 'super',
    special: true, command: 'fireball', button: 'kick', pose: 'idle',
    startup: 14, active: 0, recovery: 16,
    projectile: {
      look: 'smoke', speed: 1.4, life: 110, offsetX: 14, offsetY: -36, w: 30, h: 24,
      damage: 5, hitstun: 12, knockback: 1.4, hitstop: 4,
      blockstun: 8, blockKnockback: 1.0, level: 'mid'
    }
  },
  // 一服:↓↙←+パンチ。体力とゲージが少し増える。出している間は無防備(KOSHIKA・SASAKI)
  smokebreak: {
    label: '一服',
    special: true, command: 'reverse', pose: 'crouch',
    startup: 12, active: 0, recovery: 40,
    gain: { meter: 40, health: 4 }
  },
  // キッチンカー(超必殺・飛び道具):↓↘→↓↘→+パンチ。ミントグリーンの軽トラックのキッチンカー(assets/koshika_truck.png)が、画面を横切る
  foodtruck: {
    label: 'キッチンカー',
    special: true, command: 'superfireball', pose: 'fireball',
    cost: 100, noMeter: true, title: 'キッチンカー', chip: 0.2,
    startup: 14, active: 0, recovery: 34, invuln: 14,
    projectile: {
      look: 'truck', speed: 3.6, offsetX: 28, offsetY: -14, w: 60, h: 38, big: true,
      image: 'assets/koshika_truck.png', imageH: 40,     // キッチンカーの絵(高さ 40 = 地面から屋根のキャリアまで)。当たり判定 w・h は絵の大きさに合わせた(2026-12-23。それまでは w 46・h 32・offsetY -18)
      damage: 36, hitstun: 30, knockback: 4.2, hitstop: 12, knockdown: true,
      blockstun: 22, blockKnockback: 3.4, level: 'mid', chip: 0.2, noMeter: true
    }
  },

  // ---- MATSUZAKI(優しい・厳しい・かわいいもの好き):charge ----
  // ぬいぐるみ:↓↘→+パンチ。山なりに飛ぶ
  plushtoss: {
    label: 'ぬいぐるみ投げ',
    cancel: 'super',
    special: true, command: 'fireball', pose: 'paperToss',
    startup: 12, active: 0, recovery: 24,
    projectile: {
      look: 'plush', speed: 3.0, vy: -3.0, gravity: 0.17, offsetX: 16, offsetY: -34, w: 16, h: 16,
      damage: 9, hitstun: 18, knockback: 2.8, hitstop: 6,
      blockstun: 13, blockKnockback: 2.2, level: 'mid'
    }
  },
  // やさしさ:↓ため↑+パンチ。両手を広げて、体力とゲージが増える(優しい面)。出している間は無防備
  cuddle: {
    label: 'ハグ',
    special: true, command: 'flashkick', pose: 'throw',
    startup: 14, active: 0, recovery: 38,
    gain: { meter: 25, health: 8 }
  },
  // 愛の鞭(超必殺・投げ):←↙↓↘→を2回+パンチ。抱きしめてから、叩きつける
  toughlove: {
    label: '愛のムチ',
    throw: true, command: 'superthrow', buttons: ['punch', 'kick'], pose: 'slam',
    cost: 100, noMeter: true, title: '愛のムチ',
    fx: 'toughlove', victimAnim: { spinY: [2, 8, 21] },                // 持ち上げ中、相手はくるくる回る(縦の軸)
    needClose: 70, range: 52, grabDist: 24,      // 松崎は scale 0.9 で、掴める距離(range×大きさ)が 67.5 だと発動距離 70 に届かず空振りしていたので、70.2 になるよう 52 に
    liftStart: 8, lift: 30, hitFrame: 22, frames: 62, whiffFrames: 34, poseAt: [0, 8, 22, 34],
    damage: 40, hitstun: 30, knockback: 1.6, hitstop: 16, knockdown: true,
    blockstun: 0, blockKnockback: 0, level: 'throw'
  },

  // ---- ISHII(登山・ドライ):charge ----
  // 雪玉:↓↘→+パンチ
  snowball: {
    label: '雪玉',
    cancel: 'super',
    special: true, command: 'fireball', pose: 'paperToss',
    startup: 10, active: 0, recovery: 22,
    projectile: {
      look: 'snow', speed: 4.4, offsetX: 20, offsetY: -30, w: 14, h: 12,
      damage: 9, hitstun: 17, knockback: 2.6, hitstop: 6,
      blockstun: 12, blockKnockback: 2.2, level: 'mid'
    }
  },
  // 雪崩(超必殺・飛び道具):↓↘→↓↘→+パンチ。大小の雪の塊がなだれ込む
  avalanche: {
    label: '雪崩',
    special: true, command: 'superfireball', pose: 'overtime',
    cost: 100, noMeter: true, title: '雪崩', chip: 0.2,
    startup: 14, active: 0, recovery: 34, invuln: 14,
    projectile: {
      look: 'snow', speed: 3.8, offsetX: 24, offsetY: -30, w: 52, h: 40, big: true,
      damage: 36, hitstun: 30, knockback: 4.2, hitstop: 12, knockdown: true,
      blockstun: 22, blockKnockback: 3.4, level: 'mid', chip: 0.2, noMeter: true
    }
  },

  // ---- NAKANO(インフラ・ムードメーカー・子持ち・タバコ):charge ----
  // パケット:↓↘→+パンチ。水色の四角がつながって飛ぶ。速い
  packet: {
    label: 'パケット',
    cancel: 'super',
    special: true, command: 'fireball', pose: 'fireball',
    startup: 8, active: 0, recovery: 18,
    projectile: {
      look: 'packet', speed: 6.0, offsetX: 20, offsetY: -33, w: 14, h: 8,
      damage: 6, hitstun: 14, knockback: 2.0, hitstop: 4,
      blockstun: 10, blockKnockback: 1.6, level: 'mid'
    }
  },
  // 負荷分散:←ため→+キック。3方向に広がるパケット(冗長構成)
  balancer: {
    label: 'バランサー',
    cancel: 'super',
    special: true, command: 'sonic', button: 'kick', pose: 'fireball',
    startup: 12, active: 0, recovery: 26,
    projectile: {
      look: 'packet', speed: 3.8, offsetX: 20, offsetY: -33, w: 12, h: 8,
      spread: [{ vy: -1.0, dy: -3 }, { vy: 0, dy: 0 }, { vy: 1.1, dy: 3 }],
      damage: 5, hitstun: 13, knockback: 1.8, hitstop: 4,
      blockstun: 9, blockKnockback: 1.4, level: 'mid'
    }
  },
  // 応援:↓ため↑+パンチ。こぶしを突き上げて、ゲージが増える(ムードメーカー)。出している間は無防備
  cheerup: {
    label: '応援',
    special: true, command: 'flashkick', pose: 'uppercut',
    startup: 10, active: 0, recovery: 34,
    gain: { meter: 50, health: 3 }
  },
  // DDoS攻撃(超必殺・飛び道具):↓↘→↓↘→+パンチ。大量のパケット
  ddos: {
    label: 'ディードス',
    special: true, command: 'superfireball', pose: 'fireball',
    cost: 100, noMeter: true, title: 'ディードス', chip: 0.2,
    startup: 14, active: 0, recovery: 34, invuln: 14,
    projectile: {
      look: 'packet', speed: 4.0, offsetX: 24, offsetY: -34, w: 50, h: 34, big: true,
      damage: 36, hitstun: 30, knockback: 4.0, hitstop: 12, knockdown: true,
      blockstun: 22, blockKnockback: 3.4, level: 'mid', chip: 0.2, noMeter: true
    }
  },

  // ---- SASAKI(真面目・引っ込み思案・頑張り屋・タバコ):command ----
  // ホットフィックス:↓↘→+パンチ。緑の文字のコード画面が飛ぶ
  hotfix: {
    label: '緊急修正',
    cancel: 'super',
    special: true, command: 'fireball', pose: 'paperToss',
    startup: 12, active: 0, recovery: 22,
    projectile: {
      look: 'code', speed: 4.0, offsetX: 20, offsetY: -32, w: 18, h: 14,
      damage: 10, hitstun: 18, knockback: 3.0, hitstop: 6,
      blockstun: 14, blockKnockback: 2.4, level: 'mid'
    }
  },
  // 引っ込み:↓↙←+キック。後ろへ跳んで、身をかわす(出始めは無敵。攻撃はしない)
  hide: {
    label: '雲隠れ',
    special: true, command: 'reverse', button: 'kick', pose: 'jump',
    startup: 2, active: 0, recovery: 0, invuln: 16,
    launch: { vy: -5.2, vx: -2.8 }, landRecovery: 6
  },
  // 行進(超必殺・投げ):←↙↓↘→を2回+パンチ。休まず、おわらない
  deathmarch: {
    label: 'デスマーチ',
    throw: true, command: 'superthrow', buttons: ['punch', 'kick'], pose: 'slam',
    cost: 100, noMeter: true, title: 'デスマーチ',
    fx: 'deathmarch', victimAnim: { rot: [0, 720, 8, 21] },            // 持ち上げ中、相手は高速で 2 回転する
    needClose: 70, range: 50, grabDist: 24,
    liftStart: 8, lift: 28, hitFrame: 22, frames: 62, whiffFrames: 34, poseAt: [0, 8, 22, 34],
    damage: 42, hitstun: 30, knockback: 1.4, hitstop: 16, knockdown: true,
    blockstun: 0, blockKnockback: 0, level: 'throw'
  },

  // ---- KIRA(投資好き・声が通る・かっこいい):charge ----
  // コイン:↓↘→+パンチ。回る硬貨を、指ではじく
  coinshot: {
    label: 'コインショット',
    cancel: 'super',
    special: true, command: 'fireball', pose: 'paperToss',
    startup: 9, active: 0, recovery: 20,
    projectile: {
      look: 'coin', speed: 6.2, offsetX: 20, offsetY: -32, w: 12, h: 12,
      damage: 7, hitstun: 15, knockback: 2.2, hitstop: 5,
      blockstun: 11, blockKnockback: 1.8, level: 'mid'
    }
  },
  // 声:←ため→+キック。縦に広い音の波(通る声)。当たると大きく押し返す
  voice: {
    label: '大声',
    cancel: 'super',
    special: true, command: 'sonic', button: 'kick', pose: 'fireball',
    startup: 13, active: 0, recovery: 26,
    projectile: {
      look: 'voice', speed: 3.4, offsetX: 16, offsetY: -34, w: 14, h: 34,
      damage: 9, hitstun: 20, knockback: 4.2, hitstop: 6,
      blockstun: 14, blockKnockback: 3.6, level: 'mid'
    }
  },
  // 暴騰(超必殺・飛び道具):↓↘→↓↘→+パンチ。巨大なコイン
  bullrun: {
    label: '強気相場',
    special: true, command: 'superfireball', pose: 'fireball',
    cost: 100, noMeter: true, title: '強気相場', chip: 0.2,
    startup: 14, active: 0, recovery: 34, invuln: 14,
    projectile: {
      look: 'coin', speed: 4.2, offsetX: 24, offsetY: -34, w: 44, h: 44, big: true,
      damage: 36, hitstun: 30, knockback: 4.0, hitstop: 12, knockdown: true,
      blockstun: 22, blockKnockback: 3.4, level: 'mid', chip: 0.2, noMeter: true
    }
  },

  // ======================================================================
  // キックの必殺技(2026-12-15)。キックで出す必殺技は、通常の強キックと同じ動き・パンチのような動きをやめ、
  // 1 つ 1 つ、軌道・ポーズ・演出(fx。movefx.config.js)が違うようにした。キャラごとの割り当ては characters.config.js。
  //   追加の項目(この節の技で使う):
  //     hitFrom        : 攻撃判定が出始めるフレーム(省略時は startup)。跳んでから落ち始めるまで当てない急降下蹴りなど
  //     gravityScale   : 空中にいる間の重力の倍率(急降下は大きく)
  //     advanceFrom/advanceFrames : 前へ進み始めるフレームと、進む長さ(省略時は startup と active)
  //     multi          : 連続ヒット。このフレームになるたびに、もう一度当たるようになる(例 [13, 17] なら、発生・13・17 の 3 発)
  //     final          : 連続ヒットの最後の 1 発(multi の最後のフレーム以降)だけ、この項目で置き換える(ダメージ・ダウンなど)
  //     poseSeq        : [[フレーム, ポーズ名, 固定するコマ], ...] そのフレームからポーズを切り替える。連続蹴りで蹴りを変える・転がる間は丸まったまま、など
  //     anim           : 体の回転 { rot: [開始角, 終わり角, 開始F, 終了F], spinY: [回数, 開始F, 終了F], pivot: 回る中心の高さ }(Fighter.animAt)
  //     pop            : 当てた相手を打ち上げる強さ(上向きが負。省略時は physics の airHitPop)
  //     ai             : CPU の使いどころ('rush' = 踏み込みの技 / 'anti' = 対空)。省略すると形から決める
  //     fx             : 技の名前に合わせた演出の名前(movefx.config.js)
  // ======================================================================

  // ---- ↓↘→+キック ----
  // 中川「コミット」:素早い 3 連続蹴り(弱・弱・高い蹴り)。差分の + と - が飛び散る。最後の 1 発でダウン
  commit: {
    label: 'コミット',
    cancel: 'super',
    special: true, command: 'fireball', button: 'kick', fx: 'commit',
    pose: 'standKick', poseSeq: [[0, 'standKick'], [11, 'standKick'], [15, 'spinKick']],
    startup: 8, active: 14, recovery: 20,
    advance: 1.6, advanceFrom: 6, advanceFrames: 14,
    multi: [13, 17],
    damage: 5, hitstun: 13, knockback: 0.9, hitstop: 4,
    blockstun: 12, blockKnockback: 1.2,
    final: { damage: 7, hitstun: 22, knockback: 3.4, hitstop: 9, knockdown: true, blockstun: 16, blockKnockback: 2.6 },
    hitbox: { x: 6, y: -35, w: 30, h: 12 }, level: 'mid'
  },
  // 今井「トップダウン」:跳び上がって、上から斜め下へ急降下する蹴り。落ち始めてから当たる。外すと着地で大きな隙
  topdown: {
    label: 'トップダウン',
    cancel: 'super', ai: 'rush',
    special: true, command: 'fireball', button: 'kick', fx: 'topdown',
    pose: 'jumpKick',
    startup: 6, hitFrom: 16, active: 30, recovery: 0,
    launch: { vy: -6.4, vx: 2.4 }, gravityScale: 1.55, landRecovery: 20,
    anim: { rot: [0, 36, 10, 22] },
    damage: 14, hitstun: 22, knockback: 3.0, hitstop: 9,
    blockstun: 16, blockKnockback: 2.6, knockdown: true,
    hitbox: { x: 2, y: -30, w: 30, h: 26 }, level: 'high'
  },
  // 吉良「ゴーロング」:大きな弧を描いて遠くまで飛ぶ飛び蹴り。ローソク足(チャート)が尾を引く
  golong: {
    label: 'ゴーロング',
    cancel: 'super', ai: 'rush',
    special: true, command: 'fireball', button: 'kick', fx: 'golong',
    pose: 'jumpHKick',
    startup: 7, active: 30, recovery: 0,
    launch: { vy: -5.4, vx: 2.7 }, landRecovery: 18,
    damage: 13, hitstun: 20, knockback: 3.2, hitstop: 8,
    blockstun: 15, blockKnockback: 2.6, knockdown: true,
    hitbox: { x: 2, y: -28, w: 34, h: 14 }, level: 'high'
  },
  // 小鹿「デリバリー」:地面を滑るように加速して前へ出る蹴り。タイヤの煙と速度線
  delivery: {
    label: 'デリバリー',
    cancel: 'super',
    special: true, command: 'fireball', button: 'kick', fx: 'delivery',
    pose: 'standKick',
    startup: 10, active: 12, recovery: 22,
    advance: 4.4, advanceFrom: 4, advanceFrames: 15,
    damage: 14, hitstun: 22, knockback: 3.4, hitstop: 8,
    blockstun: 16, blockKnockback: 2.8, knockdown: true,
    hitbox: { x: 6, y: -35, w: 32, h: 12 }, level: 'mid'
  },
  // 松崎「スパルタ」:回し蹴りで、盾の形の衝撃波を押し出す(飛び道具)
  strict: {
    label: 'スパルタ',
    cancel: 'super',
    special: true, command: 'fireball', button: 'kick', fx: 'sparta',
    pose: 'spinKick',
    startup: 14, active: 0, recovery: 26,
    anim: { spinY: [1, 2, 13] },
    projectile: {
      look: 'shield', speed: 3.6, offsetX: 26, offsetY: -30, w: 14, h: 26, fx: 'sparta',
      damage: 13, hitstun: 22, knockback: 3.4, hitstop: 9, knockdown: true,
      blockstun: 16, blockKnockback: 2.8, level: 'mid'
    }
  },
  // 中野「デプロイ」:ロケットのように低く水平に飛ぶ飛び蹴り。炎と排気、残像
  deploy: {
    label: 'デプロイ',
    cancel: 'super', ai: 'rush',
    special: true, command: 'fireball', button: 'kick', fx: 'deploy',
    pose: 'jumpHKick',
    startup: 8, active: 20, recovery: 0,
    launch: { vy: -3.2, vx: 4.2 }, landRecovery: 20,
    damage: 13, hitstun: 20, knockback: 3.4, hitstop: 8,
    blockstun: 15, blockKnockback: 2.8, knockdown: true,
    hitbox: { x: 2, y: -27, w: 36, h: 14 }, level: 'high'
  },
  // 佐々木「ド根性」:前転(ローリング)で勢いをつけて、低い蹴りで足を払う。汗と炎
  tryhard: {
    label: 'ド根性',
    cancel: 'super',
    special: true, command: 'fireball', button: 'kick', fx: 'tryhard',
    pose: 'crouchHKick', poseSeq: [[0, 'crouchHKick', 0], [12, 'crouchHKick']],
    startup: 12, active: 8, recovery: 24,
    advance: 3.2, advanceFrom: 0, advanceFrames: 18,
    anim: { rot: [0, 720, 0, 12], pivot: 14 },
    damage: 15, hitstun: 24, knockback: 3.4, hitstop: 9,
    blockstun: 17, blockKnockback: 2.8, knockdown: true,
    hitbox: { x: 4, y: -13, w: 34, h: 12 }, level: 'low'
  },
  // 高橋「定時スライド」:17:30 ちょうどに、地面を滑り込む足払い。時計と砂ぼこり
  slide: {
    label: '定時スライド',
    cancel: 'super',
    special: true, command: 'fireball', button: 'kick', fx: 'slide',
    pose: 'tackle',
    startup: 10, active: 12, recovery: 22,
    advance: 4.2, advanceFrom: 6, advanceFrames: 16,
    damage: 13, hitstun: 22, knockback: 3.2, hitstop: 8,
    blockstun: 15, blockKnockback: 2.8, knockdown: true,
    hitbox: { x: 2, y: -14, w: 36, h: 14 }, level: 'low'
  },
  // 石井「アイゼン」:アイゼンで地面を踏みしめ、氷柱を前へ走らせる(飛び道具。下段)
  eisen: {
    label: 'アイゼン',
    cancel: 'super',
    special: true, command: 'fireball', button: 'kick', fx: 'eisen',
    pose: 'flyKick',
    startup: 10, active: 0, recovery: 26,
    projectile: {
      look: 'icespike', speed: 3.0, offsetX: 20, offsetY: -7, w: 18, h: 14, life: 56, fx: 'eisen',
      damage: 12, hitstun: 22, knockback: 3.0, hitstop: 8, knockdown: true,
      blockstun: 16, blockKnockback: 2.6, level: 'low'
    }
  },

  // ---- →↓↘+キック(昇りの蹴り。対空にも使える) ----
  // 中川「ヒールキック」:後ろへ跳びながら、かかとで蹴り上げる(下がりながら出せる)
  heelkick: {
    label: 'ヒールキック',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick', fx: 'heelkick',
    pose: 'flashkick',
    startup: 4, active: 14, recovery: 0,
    invuln: 4, launch: { vy: -6.6, vx: -2.0 }, landRecovery: 18,
    damage: 13, hitstun: 21, knockback: 2.6, hitstop: 7,
    blockstun: 16, blockKnockback: 2.2, knockdown: true,
    hitbox: { x: 0, y: -58, w: 30, h: 44 }, level: 'mid'
  },
  // 今井「昇進」(旧:解雇):バク宙しながら蹴り上げる。辞令(ピンクの紙)が舞う
  kaiko: {
    label: '昇進',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick', fx: 'kaiko',
    pose: 'flashkick',
    startup: 4, active: 14, recovery: 0,
    invuln: 6, launch: { vy: -7.6, vx: 1.0 }, landRecovery: 20,
    anim: { rot: [0, -360, 5, 36] },
    damage: 14, hitstun: 21, knockback: 2.6, hitstop: 8,
    blockstun: 17, blockKnockback: 2.4, knockdown: true,
    hitbox: { x: -2, y: -64, w: 28, h: 50 }, level: 'mid'
  },
  // 吉良「損切り」:前宙返りで、上から斬り下ろすように蹴る。赤いチャートが急落する
  stoploss: {
    label: '損切り',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick', fx: 'stoploss',
    pose: 'flashkick',
    startup: 4, active: 14, recovery: 0,
    invuln: 5, launch: { vy: -7.0, vx: 1.6 }, landRecovery: 20,
    anim: { rot: [0, 360, 5, 34] },
    damage: 13, hitstun: 21, knockback: 2.6, hitstop: 8,
    blockstun: 16, blockKnockback: 2.4, knockdown: true,
    hitbox: { x: 2, y: -60, w: 30, h: 50 }, level: 'mid'
  },
  // 小鹿「フランベ」:ほぼ真上へ、高く長く蹴り上げる。炎の弧
  flambe: {
    label: 'フランベ',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick', fx: 'flambe',
    pose: 'flashkick',
    startup: 4, active: 16, recovery: 0,
    invuln: 6, launch: { vy: -8.2, vx: 0.5 }, landRecovery: 20,
    damage: 13, hitstun: 21, knockback: 2.4, hitstop: 8,
    blockstun: 16, blockKnockback: 2.2, knockdown: true,
    hitbox: { x: 2, y: -74, w: 24, h: 60 }, level: 'mid'
  },
  // 松崎「ピルエット」:竜巻のように回りながら蹴り上がる(向きが回る)。光のリボンが舞う
  pirouette: {
    label: 'ピルエット',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick', fx: 'pirouette',
    pose: 'flashkick',
    startup: 4, active: 16, recovery: 0,
    invuln: 6, launch: { vy: -7.2, vx: 1.4 }, landRecovery: 20,
    anim: { spinY: [3, 4, 34] },
    damage: 12, hitstun: 21, knockback: 2.6, hitstop: 7,
    blockstun: 16, blockKnockback: 2.2, knockdown: true,
    hitbox: { x: -6, y: -60, w: 44, h: 46 }, level: 'mid'
  },
  // 中野「パパキック」:父さんの 2 連続蹴り上げ。蹴るたびに PA。2 発目でダウン
  papakick: {
    label: 'パパキック',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick', fx: 'papakick',
    pose: 'flashkick', poseSeq: [[0, 'flashkick'], [7, 'flashkick']],
    startup: 4, active: 12, recovery: 0,
    invuln: 4, launch: { vy: -6.2, vx: 1.0 }, landRecovery: 20,
    multi: [9],
    damage: 6, hitstun: 16, knockback: 0.8, hitstop: 5,
    blockstun: 13, blockKnockback: 1.4,
    final: { damage: 8, hitstun: 22, knockback: 2.8, hitstop: 8, knockdown: true, blockstun: 16, blockKnockback: 2.4 },
    hitbox: { x: -2, y: -62, w: 28, h: 48 }, level: 'mid'
  },
  // 佐々木「ラストスパート」:最後の力で、斜め上へ一気に蹴り上がる。残像と速度線
  lastspurt: {
    label: 'ラストスパート',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick', fx: 'lastspurt',
    pose: 'flashkick',
    startup: 3, active: 14, recovery: 0,
    invuln: 5, launch: { vy: -7.0, vx: 2.2 }, landRecovery: 18,
    damage: 12, hitstun: 20, knockback: 2.6, hitstop: 7,
    blockstun: 16, blockKnockback: 2.2, knockdown: true,
    hitbox: { x: 0, y: -62, w: 32, h: 48 }, level: 'mid'
  },
  // 高橋「アップセル」:その場で体を倒して、真上近くへ蹴り上げる打ち上げ技(跳ばない)。相手を高く浮かせる
  upsell: {
    label: 'アップセル',
    cancel: 'super', ai: 'anti',
    special: true, command: 'uppercut', button: 'kick', fx: 'upsell',
    pose: 'flashkick',
    startup: 6, active: 7, recovery: 24,
    anim: { rot: [0, -26, 2, 6], pivot: 8 },
    pop: -7,
    damage: 12, hitstun: 22, knockback: 1.6, hitstop: 8,
    blockstun: 17, blockKnockback: 2.4, knockdown: true,
    hitbox: { x: -2, y: -68, w: 26, h: 52 }, level: 'mid'
  },
  // 石井「登頂」:山頂めざして、いちばん高く跳び上がる蹴り。着地は大きな隙
  summit: {
    label: '登頂',
    cancel: 'super',
    special: true, command: 'uppercut', button: 'kick', fx: 'summit',
    pose: 'flashkick',
    startup: 4, active: 20, recovery: 0,
    invuln: 8, launch: { vy: -8.6, vx: 1.0 }, landRecovery: 26,
    damage: 14, hitstun: 22, knockback: 2.4, hitstop: 8,
    blockstun: 17, blockKnockback: 2.4, knockdown: true,
    hitbox: { x: -2, y: -80, w: 26, h: 66 }, level: 'mid'
  }
};
