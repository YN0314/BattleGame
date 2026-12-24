// キャラクター。状態機械と移動、攻撃、必殺技を持つ。描画には一切触れない。
// 状態:idle(待機) walk(歩く) jump(ジャンプ) crouch(しゃがみ)
//       dash(ダッシュ:前2回押し、押し続けると走り続ける) backstep(バックステップ:後ろ2回押し)
//       attack(地上攻撃) jumpattack(空中攻撃) special(必殺技) landing(必殺技後の着地硬直)
//       throwing(投げ中) thrown(投げられ中)
//       throwing(投げ中) thrown(投げられ中)
//       hitstun(のけぞり) blockstun(ガード硬直) down(ダウン) getup(起き上がり) ko(敗北)
(function () {
  'use strict';

  class Fighter {
    constructor(opts) {
      this.index = opts.index || 0;           // 1P=0 / 2P=1(入力履歴の参照に使う)
      this.x = opts.x;                        // 体の中心X
      this.y = Game.Config.display.floorY;    // 足元のY(大きいほど下)
      this.vx = 0;
      this.vy = 0;
      this.facing = opts.facing;              // 1:右向き / -1:左向き
      this.char = Game.Logic.Character.get(opts.character, opts.ex);   // キャラクター定義(技・体の数値)。opts.ex = true で隠し版
      this.P = this.char.body;                // このキャラの体の数値
      this.palette = opts.palette;            // 0:1P色 / 1:2P色
      this.state = 'idle';
      this.stateFrame = 0;                    // 現在の状態になってからのフレーム数
      this.onGround = true;

      this.health = Game.Config.game.fighter.maxHealth;
      this.move = null;                       // 出している技の枠(キャラの moves のキー)
      this.attackFrame = 0;                   // 技を出してからのフレーム数
      this.hitDone = false;                   // この技がすでに当たったか(多段ヒット防止)
      this.airAttackUsed = false;             // このジャンプで空中攻撃を出したか
      this.stunFrames = 0;                    // のけぞり・ガード硬直・着地硬直の長さ
      this.wallPush = 0;                      // 画面端で動けなかった分(相手を押し返すのに使う)
      this.thrownHit = false;                 // 投げを受けたあとの動き(投げた側は、画面端でも押し返されない)
      this.specialHeavy = false;              // いまの必殺技を、強ボタンで出したか(飛び道具の速さが変わる)
      this.backHeld = false;                  // 相手と反対方向を押しているか(ガードの条件)
      this.downHeld = false;                  // 下を押しているか(しゃがみガードの条件)
      this.upWait = 0;                        // ため技の「↑+ボタン」を待っているフレーム数(ジャンプを少し遅らせる)
      this.throwEvent = null;
      this.gainEvent = null;                  // 回復する技が効いた瞬間のイベント(対戦画面が読み取って演出する)
      this.chargeReady = [];                  // ため完了している技の名前(表示用)
      this.meterFlash = 0;                    // ゲージが1本たまった合図の残りフレーム
      this.techEvent = null;                  // 投げ抜けが起きた瞬間のイベント
      this.meter = 0;                         // 必殺技ゲージ
      this.superEvent = null;                 // 超必殺技を出した瞬間のイベント(対戦画面が読み取って演出する)
      this.grabbed = false;                   // 投げでつかめたか
      this.grabber = null;                    // 自分をつかんでいる相手(投げられ中)                 // 投げが決まった瞬間のイベント(対戦画面が読み取って演出する)
      this.upWait = 0;                        // ため技の「↑+ボタン」を待っているフレーム数(ジャンプを少し遅らせる)
      this.throwEvent = null;                 // 投げが決まった瞬間のイベント(対戦画面が読み取って演出する)
      this.guardCrouch = false;               // しゃがみガードで受けたか(ポーズと高さに使う)
      this.comboHits = 0;                     // いま受けているコンボの発数(受ける側が数える)
      this.comboDamage = 0;                   // いま受けているコンボの合計ダメージ
      this.lastDamage = 0;                    // 直近に受けたダメージ(補正後)
      this.stun = 0;                          // 気絶値
      this.stunIdle = 0;                      // 最後に攻撃を受けてからのフレーム数
      this.dizzyPending = false;              // 気絶値がたまった(のけぞりが終わったら目を回す)
      this.dizzyLeft = 0;                     // 気絶の残りフレーム
      this.dizzyEvent = false;                // 気絶が始まった瞬間(対戦画面が音を鳴らす)
      this.tapF = { last: -99, held: false }; // 前・後ろの2回押し(ダッシュ・バックステップ)の判定用
      this.tapB = { last: -99, held: false };
      this.tick = 0;
      this.dashing = false;                   // ダッシュ中(前を押し続けるあいだ続く)
      this.dashTrig = false;                  // このフレームに前を2回押した
      this.backTrig = false;                  // このフレームに後ろを2回押した
    }

    get moveData() {
      return this.move ? this.char.moves[this.move] : null;
    }

    // 当たり判定に使う高さ
    get height() {
      const P = this.P;
      const m = this.moveData;
      const crouching = this.state === 'crouch' || this.state === 'landing' ||
        (this.state === 'attack' && m && m.crouch) ||
        (this.state === 'blockstun' && this.guardCrouch);
      return crouching ? P.crouchHeight : P.standHeight;
    }

    // 攻撃を受けられる状態か(ダウン中や、必殺技の出始めの無敵中は受けない)
    get vulnerable() {
      if (this.state === 'down' || this.state === 'getup' || this.state === 'ko' || this.state === 'thrown') return false;
      if (this.state === 'special') {
        const m = this.moveData;
        if (m && m.invuln && this.attackFrame < m.invuln) return false;
      }
      return true;
    }

    // 攻撃判定が出ているか
    get attackActive() {
      const m = this.moveData;
      if (!m || this.hitDone || !m.hitbox) return false;
      if (this.state !== 'attack' && this.state !== 'jumpattack' && this.state !== 'special') return false;
      const from = this.hitFrom(m);
      return this.attackFrame >= from && this.attackFrame < from + m.active;
    }

    // 攻撃判定が出始めるフレーム。hitFrom を書いた技は、startup(跳び上がる・弾を出すなど、動き出すフレーム)より遅く判定が出る
    //   (急降下蹴りは、跳んでから落ち始めるまで当たらない、など)
    hitFrom(m) {
      return m.hitFrom !== undefined ? m.hitFrom : m.startup;
    }

    setState(s) {
      if (this.state !== s) {
        this.state = s;
        this.stateFrame = 0;
      }
    }

    // input: Game.Core.Input.get(i) の戻り値 / opponent: 相手の Fighter
    update(input, opponent) {
      const P = this.P;
      const h = input.held;
      this.stateFrame++;
      this.wallPush = 0;
      // ガードの条件は毎フレームの入力で決まる(攻撃を受けた瞬間に後ろを押していればガード)
      this.backHeld = this.facing > 0 ? h.left : h.right;
      this.downHeld = h.down;
      this.detectDoubleTap(h);

      // コンボは、のけぞり・ダウンから抜けたら終わり。気絶値は、しばらく攻撃を受けないと減る
      const st = this.state;
      if (st !== 'hitstun' && st !== 'down' && st !== 'ko') { this.comboHits = 0; this.comboDamage = 0; }
      const SC = Game.Config.combat.stun;
      if (this.stun > 0 && st !== 'hitstun') {
        this.stunIdle++;
        if (this.stunIdle > SC.decayDelay) this.stun = Math.max(0, this.stun - SC.decayRate);
      }

      switch (this.state) {
        case 'hitstun': case 'blockstun': case 'down': case 'getup': case 'ko':
          this.updateDamaged();
          return;
        case 'attack':
          // 出始めに同時押しがあれば、通常技を投げに切り替える
          if (this.attackFrame <= Game.Config.input.throwWindowFrames && this.tryThrow(input, opponent)) return;
          if (this.tryCancel(input, opponent)) return;
          this.updateGroundAttack();
          return;
        case 'dizzy': {
          // 気絶:動けない。パンチ・キックの連打で早く回復できる
          this.vx = 0;
          this.dizzyLeft--;
          const mash = (input.pressed.punch ? 1 : 0) + (input.pressed.kick ? 1 : 0);
          this.dizzyLeft -= mash * SC.mashReduce;
          if (this.dizzyLeft <= 0 && this.stateFrame >= SC.minFrames) this.setState('idle');
          return;
        }
        case 'backstep': {
          // バックステップ:決まった長さだけ、少し浮きながら後ろへ下がる(途中では止まれない)
          const dur = P.backstepFrames, u = Math.min(1, this.stateFrame / dur);
          this.vx = -this.facing * P.backstepSpeed * (1 - u * 0.7);
          this.moveX(this.vx);
          this.y = Game.Config.display.floorY - P.backstepHop * 4 * u * (1 - u);
          if (this.stateFrame >= dur) { this.y = Game.Config.display.floorY; this.vx = 0; this.setState('idle'); }
          return;
        }
        case 'throwing':
          this.updateThrow(opponent);
          return;
        case 'thrown': {
          // 投げ抜け:つかまれた直後に、パンチ+キックの同時押し
          const gm = this.grabber && this.grabber.moveData;
          const ip = input.pressed, ih = input.held;
          if (gm && gm.techFrames && this.stateFrame <= gm.techFrames && ((ip.punch && ih.kick) || (ip.kick && ih.punch))) {
            this.techThrow(this.grabber);
            return;
          }
          this.vx = 0;
          // 投げた側がやられるなどで投げが中断されたら解放される(念のため時間でも解放)
          if (!this.grabber || this.grabber.state !== 'throwing' || this.stateFrame > 70) {
            this.y = Game.Config.display.floorY;
            this.grabber = null;
            this.setState('idle');
          }
          return;
        }
        case 'jumpattack':
          this.attackFrame++;
          this.stepAir();
          return;
        case 'special':
          if (this.tryCancel(input, opponent)) return;
          this.updateSpecial();
          return;
        case 'landing':
          this.vx = 0;
          if (this.stateFrame >= this.stunFrames) this.setState('idle');
          return;
      }

      if (this.onGround) {
        // 地上では常に相手の方を向く
        if (opponent.x > this.x) this.facing = 1;
        else if (opponent.x < this.x) this.facing = -1;

        if (!h.up) this.upWait = 0;
        const special = this.detectSpecial(input, opponent);
        const atk = this.pressedAttack(input);
        if (special) {
          if (this.char.moves[special].throw) this.beginThrow(special, opponent);   // コマンド投げ
          else this.startSpecial(special, input);
        } else if (this.tryThrow(input, opponent)) {
          // 投げが始まった(状態は tryThrow が切り替える)
        } else if (h.up) {
          if (this.upWait < 6 && this.chargeReadyUp()) {
            // ↑+ボタンのため技が出せる状態なら、ボタンを待つため、ジャンプを少しだけ遅らせる
            this.upWait++;
            this.vx = 0;
            this.setState('crouch');
          } else {
            // ジャンプ:離陸の瞬間に横方向の速度が決まる
            this.vy = P.jumpVelocity;
            this.vx = ((h.right ? 1 : 0) - (h.left ? 1 : 0)) * P.jumpSpeed;
            this.onGround = false;
            this.airAttackUsed = false;
            this.setState('jump');
          }
        } else if (atk) {
          this.startAttack((h.down ? 'crouch' : 'stand') + atk, 'attack');
        } else if (h.down) {
          this.dashing = false;
          this.vx = 0;
          this.setState('crouch');
        } else if (this.backTrig && (this.state === 'idle' || this.state === 'walk')) {
          this.dashing = false;
          this.setState('backstep');
          this.vx = -this.facing * P.backstepSpeed;
        } else if ((this.dashTrig && (this.state === 'idle' || this.state === 'walk')) ||
                   (this.dashing && (this.fwdHeld(h) || this.stateFrame < P.dashMinFrames))) {
          this.dashing = true;
          this.vx = this.facing * P.dashSpeed;
          this.setState('dash');
        } else if (h.left !== h.right) {
          this.dashing = false;
          const dir = h.right ? 1 : -1;
          const forward = dir === this.facing;
          this.vx = dir * P.walkSpeed * (forward ? 1 : P.backwalkRatio);
          this.setState('walk');
        } else {
          this.dashing = false;
          this.vx = 0;
          this.setState('idle');
        }
      } else if (this.state === 'jump' && !this.airAttackUsed && this.stateFrame >= 1) {
        const atk = this.pressedAttack(input);
        if (atk) {
          this.airAttackUsed = true;
          this.startAttack('jump' + atk, 'jumpattack');
        }
      }

      if (!this.onGround) this.stepAir();
      else this.moveX(this.vx);
    }

    fwdHeld(h) { return this.facing > 0 ? h.right : h.left; }

    // 前・後ろを素早く2回押したか(押した瞬間の間隔で判定)。結果は dashTrig / backTrig(このフレームだけ true)
    detectDoubleTap(h) {
      const win = this.P.dashTapFrames;
      const f = this.fwdHeld(h), b = this.backHeld;
      this.tick++;
      this.dashTrig = this.backTrig = false;
      if (f && !this.tapF.held) {
        if (this.tick - this.tapF.last <= win) { this.dashTrig = true; this.tapF.last = -99; }
        else this.tapF.last = this.tick;
        this.tapB.last = -99;
      }
      if (b && !this.tapB.held) {
        if (this.tick - this.tapB.last <= win) { this.backTrig = true; this.tapB.last = -99; }
        else this.tapB.last = this.tick;
        this.tapF.last = -99;
      }
      this.tapF.held = f; this.tapB.held = b;
    }

    // 押した瞬間のボタン。'HPunch'(強パンチ) / 'HKick'(強キック) / 'Punch' / 'Kick' / null
    pressedAttack(input) {
      if (input.pressed.hpunch) return 'HPunch';
      if (input.pressed.hkick) return 'HKick';
      if (input.pressed.punch) return 'Punch';
      if (input.pressed.kick) return 'Kick';
      return null;
    }

    // ボタンを押した瞬間に、直近の入力が必殺技のコマンドになっていれば技名を返す
    detectSpecial(input, opp) {
      if (!input.pressed.punch && !input.pressed.kick) return null;
      const H = Game.Core.InputHistory;
      const C = Game.Config.input.commands;
      const shotOut = Game.Logic.Projectile.countFor(this) > 0;   // 飛び道具は同時に1発まで
      // CPUは技名を直接伝える
      if (input.special) {
        const sm = this.char.moves[input.special];
        if (!sm || (sm.projectile && shotOut && !sm.cost)) return null;
        if (sm.cost && this.meter < sm.cost) return null;
        if (sm.throw && !opp.onGround) return null;
        return input.special;
      }
      for (let i = 0; i < this.char.specials.length; i++) {
        const name = this.char.specials[i];
        const sm = this.char.moves[name];
        const cmd = C[sm.command];
        if (!(sm.buttons || [sm.button || 'punch']).some((b) => input.pressed[b])) continue;   // buttons: どれかのボタンで出せる技(投げの超必殺は、パンチでもキックでも)
        if (sm.cost && this.meter < sm.cost) continue;             // 超必殺技はゲージが足りないと出ない
        if (sm.projectile && shotOut && !sm.cost) continue;
        // コマンド投げは、相手が近く、地上にいるときだけ(遠いときは他の技に譲る)
        //   ただし投げの超必殺(cost あり)は、距離に関係なく、入力が合っていれば出る。つかめない距離・つかめない状態なら空振りになる
        //   (←↓→←↓→ には ↓→(飛び道具)が含まれるので、遠いときに譲ると、飛び道具に化けてしまうため。2026-12-14)
        if (sm.throw && !sm.cost && (!opp.onGround || Math.abs(opp.x - this.x) > sm.needClose)) continue;
        if (input.held.up && cmd.type !== 'charge') continue;      // ↑を押している間は、ため技以外は出ない(ジャンプ優先)
        if (H.match(this.index, this.facing, cmd)) return name;
      }
      return null;
    }

    // 「↑」で解放するため技が、いま出せる状態か(ジャンプを少し待つかどうかの判断)
    chargeReadyUp() {
      const H = Game.Core.InputHistory;
      const C = Game.Config.input.commands;
      return this.char.specials.some((name) => {
        const cmd = C[this.char.moves[name].command];
        return cmd.type === 'charge' && cmd.release.indexOf(8) >= 0 && H.match(this.index, this.facing, cmd);
      });
    }

    // ---- 投げ ----
    // この技(投げ)で、相手をつかめるか
    canGrab(t, opp) {
      const ok = { idle: 1, walk: 1, dash: 1, crouch: 1, blockstun: 1, landing: 1 };
      return this.onGround && opp.onGround && !!ok[opp.state] && Math.abs(opp.x - this.x) <= t.range * (this.char.scale || 1);
    }

    // 通常の投げ:パンチとキックの同時押しで、近くにいる地上の相手を投げる。成立したら true
    tryThrow(input, opp) {
      const t = this.char.moves.throw;
      const p = input.pressed, h = input.held;
      if (!t || !((p.punch && h.kick) || (p.kick && h.punch))) return false;
      if (this.state !== 'idle' && this.state !== 'walk' && this.state !== 'dash' && this.state !== 'crouch' && this.state !== 'attack') return false;
      if (!this.canGrab(t, opp)) return false;
      this.beginThrow('throw', opp);
      return true;
    }

    // 投げ動作の開始。相手をつかめれば相手は動けなくなり、つかめなければ空振りになる
    beginThrow(name, opp) {
      const t = this.char.moves[name];
      if (t.cost) {                           // 投げの超必殺技:ゲージを消費して、演出を依頼する(つかめなくても消費する)
        this.meter -= t.cost;
        this.superEvent = { owner: this, move: t };
      }
      this.move = name;
      this.attackFrame = 0;
      this.hitDone = false;
      this.vx = 0;
      this.setState('throwing');
      this.grabbed = this.canGrab(t, opp);
      if (this.grabbed) {
        opp.move = null;
        opp.vx = 0;
        opp.grabber = this;
        opp.setState('thrown');
      }
    }

    // 投げ抜け:お互いにダメージなしで弾かれる
    techThrow(g) {
      const dir = g.x <= this.x ? 1 : -1;
      const floorY = Game.Config.display.floorY;
      this.techEvent = { x: (g.x + this.x) / 2, y: floorY - 28 };
      g.move = null;
      g.thrownHit = false;
      this.thrownHit = false;
      g.grabbed = false;
      this.grabber = null;
      this.y = floorY;
      [[this, dir], [g, -dir]].forEach(function (pair) {
        const fi = pair[0];
        fi.stunFrames = 14;
        fi.vx = pair[1] * 2.2;
        fi.setState('hitstun');
      });
    }

    // ため技のため完了状態(表示用)
    chargeStatus() {
      const H = Game.Core.InputHistory;
      const C = Game.Config.input.commands;
      return this.char.specials.filter((name) => {
        const cmd = C[this.char.moves[name].command];
        return cmd.type === 'charge' && H.charged(this.index, this.facing, cmd);
      });
    }

    updateThrow(opp) {
      const t = this.moveData;
      const floorY = Game.Config.display.floorY;
      const af = ++this.attackFrame;
      this.vx = 0;
      const victim = this.grabbed && opp.state === 'thrown';
      if (victim && af < t.hitFrame) {
        opp.x = this.x + this.facing * t.grabDist * (this.char.scale || 1);   // つかんだ位置に保つ(距離は、キャラの大きさの倍率に合わせる)
        opp.clampToStage();
        if (t.lift && af >= t.liftStart) {              // 持ち上げる
          opp.y = floorY - t.lift * Math.min(1, (af - t.liftStart) / Math.max(1, t.hitFrame - 1 - t.liftStart));
        }
      }
      if (victim && af === t.hitFrame) {
        opp.y = floorY;
        opp.applyHit(t, this.facing);
        this.throwEvent = { attacker: this, defender: opp, move: t, blocked: false,
          point: { x: (this.x + opp.x) / 2, y: this.y - 14 } };
      }
      if (af >= (this.grabbed ? t.frames : (t.whiffFrames || t.frames))) {
        this.move = null;
        this.setState('idle');
      }
    }

    // キャンセル:技が当たった(ガードされた)あと、硬直を必殺技の入力で打ち切って次の技を出す
    //   moves の cancel: 'special' = 必殺技・超必殺技へ / 'super' = 超必殺技へ
    tryCancel(input, opp) {
      const m = this.moveData;
      if (!m || !m.cancel || !this.hitDone || !this.onGround) return false;
      const sp = this.detectSpecial(input, opp);
      if (!sp || sp === this.move) return false;
      const sm = this.char.moves[sp];
      if (sm.throw) return false;                          // コマンド投げへはキャンセルできない
      if (m.cancel === 'super' && !sm.cost) return false;
      this.startSpecial(sp, input);
      return true;
    }

    startAttack(name, state) {
      this.move = name;
      this.attackFrame = 0;
      this.hitDone = false;
      if (state === 'attack') this.vx = 0;
      this.setState(state);
    }

    startSpecial(name, input) {
      const sm = this.char.moves[name];
      this.specialHeavy = !!(input && input.pressed && (input.pressed.hpunch || input.pressed.hkick));   // 強パンチ・強キックで出したか
      if (sm.cost) {                          // 超必殺技:ゲージを消費して、演出を依頼する
        this.meter -= sm.cost;
        this.superEvent = { owner: this, move: sm };
      }
      this.move = name;
      this.attackFrame = 0;
      this.hitDone = false;
      this.vx = 0;
      this.setState('special');
    }

    updateGroundAttack() {
      const m = this.moveData;
      this.attackFrame++;
      this.vx = 0;
      // 強攻撃は体ごと前へ流れる:advanceFrom フレームから出ている間、advance px/フレームで前進
      if (m.advance && this.attackFrame > (m.advanceFrom !== undefined ? m.advanceFrom : m.startup) && this.attackFrame <= m.startup + m.active) this.moveX(this.facing * m.advance);
      if (this.attackFrame >= m.startup + m.active + m.recovery) {
        this.move = null;
        this.setState('idle');
      }
    }

    // 飛び道具の速さの倍率:弱ボタンは遅く、強ボタンは元の速さ(超必殺技はどちらでも元の速さ)
    projectileSpeedScale(m) {
      if (m.cost) return 1;
      const c = Game.Config.combat.projectileSpeed;
      if (!c) return 1;
      return this.specialHeavy ? c.heavy : c.light;
    }

    // 必殺技の、弱・強での倍率 { damage, recovery }:弱はダメージが小さく硬直が短い。超必殺技・投げ・回復技は、どちらも元のまま
    specialScale(m) {
      const c = Game.Config.combat.specialPower;
      if (!c || m.cost || m.throw || m.gain) return { damage: 1, recovery: 1 };
      return this.specialHeavy ? c.heavy : c.light;
    }

    // 必殺技を出したあとの硬直(フレーム)
    specialRecovery(m) {
      return Math.max(1, Math.round((m.recovery || 0) * this.specialScale(m).recovery));
    }

    // 攻撃が当たったときの技データ。必殺技は、弱・強に合わせてダメージを変えた写しを返す(通常技などは、そのままの技データ)
    hitData() {
      let m = this.moveData;
      if (this.state !== 'special' || m.damage === undefined) return m;
      // 連続ヒットの技:最後の 1 発(multi の最後のフレーム以降)は、final の項目(ダメージ・ダウンなど)に置き換える
      if (m.multi && m.final && this.attackFrame >= m.multi[m.multi.length - 1]) m = Object.assign({}, m, m.final);
      const s = this.specialScale(m);
      if (s.damage === 1) return m;
      return Object.assign({}, m, { damage: Math.max(1, Math.round(m.damage * s.damage)) });
    }

    // 必殺技:startup のフレームで飛び道具を出す/飛び上がる
    updateSpecial() {
      const m = this.moveData;
      this.attackFrame++;
      if (m.multi && m.multi.indexOf(this.attackFrame) >= 0) this.hitDone = false;     // 連続ヒットする技:この フレームで、もう一度当たるようにする
      if (this.attackFrame === m.startup) {
        if (m.projectile) Game.Logic.Projectile.spawn(this, m.projectile, { speed: this.projectileSpeedScale(m), damage: this.specialScale(m).damage });
        if (m.gain) this.applyGain(m.gain);
        if (m.launch) {
          this.onGround = false;
          this.vy = m.launch.vy;
          this.vx = this.facing * m.launch.vx;
        }
      }
      if (!this.onGround) {
        this.stepAir();
        return;
      }
      this.vx = 0;
      // 技の間、前へ進む。advanceFrom(省略時は startup)から advanceFrames(省略時は active)のあいだ
      const a0 = m.advanceFrom !== undefined ? m.advanceFrom : m.startup;
      const aN = m.advanceFrames !== undefined ? m.advanceFrames : m.active;
      if (m.advance && this.attackFrame > a0 && this.attackFrame <= a0 + aN) this.moveX(this.facing * m.advance);
      if (this.attackFrame >= this.hitFrom(m) + m.active + this.specialRecovery(m)) {
        this.move = null;
        this.setState('idle');
      }
    }

    // 自分を回復する技(一服・応援・やさしさ):体力とゲージが増える。gain = { health, meter }
    applyGain(g) {
      const max = Game.Config.game.fighter.maxHealth, mm = Game.Config.game.meter.max;
      const h0 = this.health, m0 = this.meter;
      this.health = Math.min(max, this.health + (g.health || 0));
      this.meter = Math.min(mm, this.meter + (g.meter || 0));
      this.gainEvent = { x: this.x, y: this.y - 30 * (this.char.scale || 1), health: this.health - h0, meter: this.meter - m0 };
    }

    // 空中の物理(ジャンプ中・空中攻撃中・昇竜の上昇中)
    stepAir() {
      const P = this.P;
      const floorY = Game.Config.display.floorY;
      const gm = this.state === 'special' && this.moveData ? this.moveData.gravityScale : undefined;   // 技ごとの重力の倍率(急降下は大きく、ふわっと跳ぶ技は小さく)
      this.vy += P.gravity * (gm === undefined ? 1 : gm);
      this.y += this.vy;
      this.moveX(this.vx);
      if (this.y >= floorY) {                 // 着地
        const m = this.moveData;
        this.y = floorY;
        this.vy = 0;
        this.vx = 0;
        this.onGround = true;
        if (this.state === 'special' && m && m.landRecovery) {
          this.stunFrames = Math.max(1, Math.round(m.landRecovery * this.specialScale(m).recovery));   // 昇竜を外すと大きな着地硬直(弱は短い)
          this.move = null;
          this.setState('landing');
        } else {
          this.move = null;
          this.setState('idle');
        }
      }
    }

    // のけぞり・ガード硬直・ダウン・起き上がり・KO
    updateDamaged() {
      const P = this.P;
      const floorY = Game.Config.display.floorY;

      if (!this.onGround) {
        this.vy += P.gravity;
        this.y += this.vy;
        this.wallPush = this.moveX(this.vx);
        if (this.thrownHit) this.wallPush = 0;
        if (this.y >= floorY) {
          this.y = floorY;
          this.vy = 0;
          this.vx *= 0.5;
          this.onGround = true;
          this.setState(this.health <= 0 ? 'ko' : 'down');
        }
        return;
      }

      this.vx *= P.hitFriction;
      if (Math.abs(this.vx) < 0.05) this.vx = 0;
      this.wallPush = this.moveX(this.vx);
      if (this.thrownHit) this.wallPush = 0;

      if ((this.state === 'hitstun' || this.state === 'blockstun') && this.stateFrame >= this.stunFrames) {
        this.recover();
      } else if (this.state === 'down' && this.stateFrame >= P.downFrames) {
        this.setState('getup');
      } else if (this.state === 'getup' && this.stateFrame >= P.getupFrames) {
        this.recover();
      }
    }

    // のけぞり・起き上がりが終わったとき:気絶値がたまっていれば目を回す
    recover() {
      this.thrownHit = false;
      if (this.dizzyPending && this.health > 0) {
        const SC = Game.Config.combat.stun;
        this.dizzyPending = false;
        this.stun = 0;
        this.dizzyLeft = SC.dizzyFrames;
        this.dizzyEvent = true;
        this.setState('dizzy');
      } else {
        this.dizzyPending = false;
        this.setState('idle');
      }
    }

    // この技をガードできるか。地上で後ろを押していて、技の高さに合った構えのときだけ可能
    canBlock(move) {
      if (!this.onGround || !this.backHeld) return false;
      const s = this.state;
      if (s !== 'idle' && s !== 'walk' && s !== 'crouch' && s !== 'blockstun') return false;
      if (move.level === 'low' && !this.downHeld) return false;     // 下段は立ちガード不可
      if (move.level === 'high' && this.downHeld) return false;     // 上段はしゃがみガード不可
      return true;
    }

    // 攻撃を受ける。move は技(または飛び道具)のデータ、dir は攻撃側の向き(1 or -1)
    // 戻り値:'block'(ガードした) / 'hit'(受けた)
    takeHit(move, dir) {
      const P = this.P;

      if (this.canBlock(move)) {
        this.move = null;
        this.state = 'blockstun';
        this.stateFrame = 0;
        this.guardCrouch = this.downHeld;
        this.stunFrames = move.blockstun;
        this.vx = dir * move.blockKnockback;
        if (move.chip) this.health = Math.max(1, this.health - Math.floor(move.damage * move.chip));   // 削りダメージ(倒しはしない)
        return 'block';
      }

      return this.applyHit(move, dir);
    }

    // ダメージとのけぞり(ガードできない攻撃・投げもここを通る)
    applyHit(move, dir) {
      const P = this.P;
      this.dashing = false;
      if (this.onGround) this.y = Game.Config.display.floorY;      // バックステップで浮いていたら地面に戻す
      // コンボ補正:続けて当たるほどダメージが減る
      const CS = Game.Config.combat.comboScale;
      const dmg = Math.max(1, Math.round(move.damage * CS[Math.min(this.comboHits, CS.length - 1)]));
      this.lastDamage = dmg;
      this.comboHits++;
      this.comboDamage += dmg;
      // 気絶値
      const SC = Game.Config.combat.stun;
      this.stun += dmg * SC.perDamage;
      this.stunIdle = 0;
      if (this.stun >= SC.threshold) this.dizzyPending = true;
      this.health = Math.max(0, this.health - dmg);
      this.move = null;
      this.hitDone = false;
      this.thrownHit = !!move.throw;
      this.state = 'hitstun';
      this.stateFrame = 0;

      const dead = this.health <= 0;
      if (dead || !this.onGround || move.knockdown) {
        // 空中で受けた・倒された・ダウンを奪う技を受けた場合は、吹き飛んで倒れる
        this.onGround = false;
        this.vy = dead ? P.koPop : (move.pop !== undefined ? move.pop : P.airHitPop);   // pop: 技ごとの打ち上げの強さ(アップセルは高く打ち上げる)
        this.vx = dir * move.knockback * (dead ? 1.6 : 1.2);
      } else {
        this.stunFrames = move.hitstun;
        this.vx = dir * move.knockback;
      }
      return 'hit';
    }

    // 横に動く。画面端で動けなかった分を返す
    moveX(dx) {
      const P = this.P;
      const half = P.bodyWidth / 2;
      const before = this.x;
      this.x = Math.max(P.stageLeft + half, Math.min(P.stageRight - half, before + dx));
      return dx - (this.x - before);
    }

    clampToStage() {
      this.moveX(0);
    }

    // 描画側が使う「体の回転・その場での向きの回し」。技の anim で決める(なければ null)
    //   anim.rot   = [開始の角度, 終わりの角度, 開始フレーム, 終了フレーム]  角度は度。正=前のめり(時計回り)、負=のけぞる(バク宙など)
    //   anim.spinY = [回る回数, 開始フレーム, 終了フレーム]  縦の軸で回る(旋風脚)。横幅が縮んで反転する
    //   anim.pivot = 回る中心の足元からの高さ(省略時 26)
    motionAnim() {
      if (this.state === 'thrown') {            // 投げられ中:つかんでいる側の技に victimAnim があれば、それに合わせて回す(持ち上げ中の宙返りなど。見た目だけ)
        const g = this.grabber, gm = g && g.state === 'throwing' ? g.moveData : null;
        return gm && gm.victimAnim ? Fighter.animAt({ anim: gm.victimAnim }, g.attackFrame) : null;
      }
      if (this.state !== 'special' && this.state !== 'attack') return null;
      const m = this.moveData;
      return m && m.anim ? Fighter.animAt(m, this.attackFrame) : null;
    }

    // 描画側が使う「どのポーズの何コマ目か」
    pose() {
      const A = Game.Config.display.anim;
      switch (this.state) {
        case 'walk': return { name: 'walk', frame: this.stateFrame / A.walk };
        case 'dash': return { name: 'walk', frame: this.stateFrame / (A.walk * 0.6) };
        case 'backstep': return { name: 'jump', frame: 0 };
        case 'jump': return { name: 'jump', frame: 0 };
        case 'crouch': return { name: 'crouch', frame: 0 };
        case 'attack':
        case 'jumpattack':
        case 'special': {
          const m = this.moveData;
          const t = this.attackFrame;
          const from = this.hitFrom(m);
          // 溜め(発生前→攻撃)はゆっくり入って速く伸び、硬直は前半で素早く戻る。コマの間は中間コマで補う
          const x = t < from ? t / Math.max(1, from) : 1;
          let pos = x * x;
          if (t >= from + m.active) {
            const r = (t - from - m.active) / Math.max(1, (this.state === 'special' ? this.specialRecovery(m) : m.recovery) || 1);
            const e = Math.min(1, r * 1.5);
            pos = 1 + e * e * (3 - 2 * e);
          } else if (t >= from) {
            pos = 1;
          }
          let name = m.pose || this.move;
          if (m.poseSeq) {                         // poseSeq: [[フレーム, ポーズ名], ...]。そのフレーム以降、そのポーズに切り替える(連続蹴りで、蹴りを変えるなど)
            let seg = 0;
            m.poseSeq.forEach(function (e, i) { if (t >= e[0]) seg = i; });
            const e = m.poseSeq[seg];
            name = e[1];
            if (e[2] !== undefined) pos = e[2];                                                      // 3つ目に書いたコマに固定する(転がっている間は丸まったコマのまま)
            else if (seg > 0 && t < from + m.active) pos = Math.min(1, (t - e[0] + 1) / 3);          // 切り替わったら、3フレームで足を伸ばす
          }
          return { name: name, frame: pos };
        }
        case 'throwing': {
          const m = this.moveData;
          const t = this.attackFrame;
          const at = m.poseAt || [0, m.hitFrame, m.hitFrame + 10];
          let fr = 0;
          if (this.grabbed) at.forEach(function (start, i) { if (t >= start) fr = i; });
          return { name: m.pose, frame: fr };
        }
        case 'thrown': return { name: 'hit', frame: 0 };
        case 'landing': return { name: 'uppercutLand', frame: 0 };
        case 'hitstun': return { name: 'hit', frame: 0 };
        case 'blockstun': return { name: this.guardCrouch ? 'crouchGuard' : 'guard', frame: 0 };
        case 'down': case 'ko': return { name: 'down', frame: 0 };
        case 'dizzy': return { name: 'dizzy', frame: this.stateFrame / 8 };
        case 'getup': return { name: 'crouch', frame: 0 };
        default: return { name: 'idle', frame: this.stateFrame / A.idle };
      }
    }
  }

  // 技の anim(体の回転・向きの回し)の、フレーム t での値。画面の描画と、技の一覧の実演の両方で使う
  //   anim.rot   = [開始の角度, 終わりの角度, 開始フレーム, 終了フレーム]  角度は度。正=前のめり(時計回り)、負=のけぞる(バク宙など)
  //   anim.spinY = [回る回数, 開始フレーム, 終了フレーム]  縦の軸で回る(旋風脚)。横幅が縮んで反転する
  //   anim.pivot = 回る中心の足元からの高さ(省略時 26)
  Fighter.animAt = function (m, t) {
    const a = m.anim;
    if (!a) return null;
    const ramp = function (from, to, t0, t1) { return from + (to - from) * Math.min(1, Math.max(0, (t - t0) / Math.max(1, t1 - t0))); };
    const out = { rot: 0, sx: 1, pivot: a.pivot === undefined ? 26 : a.pivot };
    if (a.rot) out.rot = ramp(a.rot[0], a.rot[1], a.rot[2], a.rot[3]) * Math.PI / 180;
    if (a.spinY) {
      const c = Math.cos(ramp(0, a.spinY[0] * 360, a.spinY[1], a.spinY[2]) * Math.PI / 180);
      out.sx = c >= 0 ? Math.max(0.14, c) : Math.min(-0.14, c);
    }
    return out;
  };

  Game.Logic.Fighter = Fighter;
})();
