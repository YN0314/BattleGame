// CPU。プレイヤーと同じ形の入力({held, pressed})を毎フレーム作る。
// 必殺技は、コマンドを再現せず input.special で技名を直接伝える(Fighter.detectSpecial が受け取る)。
(function () {
  'use strict';

  const KEYS = ['up', 'down', 'left', 'right', 'punch', 'kick', 'hpunch', 'hkick', 'start'];
  function blank() { const o = {}; KEYS.forEach(function (k) { o[k] = false; }); return o; }
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  class Brain {
    constructor(level) {
      this.cfg = Game.Config.ai.levels[level] || Game.Config.ai.levels.normal;
      this.prev = blank();
      this.plan = null;         // {frames, held, tap, special, age}
      this.wait = 0;            // 次に行動を決めるまでの待ち
      this.threatAge = 0;       // 相手の攻撃が見えてからの経過
      this.guarding = 0;        // ガード行動を続ける残りフレーム
      this.guardLow = false;
      this.thrownAge = 0;       // 投げられてからの経過(投げ抜けのタイミング用)
    }

    // 相手の攻撃(飛び道具含む)が危ないか。見つけたら 'low' | 'high' | 'mid' を返す
    threat(me, opp) {
      const R = Game.Config.ai.range;
      const dx = Math.abs(opp.x - me.x);
      if ((opp.state === 'attack' || opp.state === 'jumpattack' || opp.state === 'special') && opp.move && dx < R.threat + 20) {
        const m = opp.char.moves[opp.move];
        if (m && m.hitbox && opp.attackFrame < opp.hitFrom(m) + m.active) return m.level || 'mid';
      }
      const shots = Game.Logic.Projectile.list();
      for (let i = 0; i < shots.length; i++) {
        const p = shots[i];
        if (p.dead || p.owner === me) continue;
        const d = (me.x - p.x) * p.dir;
        if (d > 0 && d < 70) return 'mid';
      }
      return null;
    }

    // 使える必殺技から種類で探す(複数あればランダム)。
    //   kind: 'shot'(飛び道具) / 'anti'(対空の飛び上がり技。当たりの箱があるもの) / 'grab'(コマンド投げ) / 'super'(超必殺技)
    //         'rush'(前へ踏み込んで当てる技) / 'buff'(体力・ゲージを増やす技。いま増やせるときだけ)
    special(me, kind) {
      const M = Game.Config.game.meter;
      const found = me.char.specials.filter(function (name) {
        const m = me.char.moves[name];
        if (kind === 'super') return !!m.cost && me.meter >= m.cost;
        if (m.cost) return false;                    // 超必殺技は 'super' のときだけ選ぶ
        if (kind === 'shot') return !!m.projectile;
        if (kind === 'grab') return !!m.throw;
        if (m.ai) return m.ai === kind;               // ai: 技の側から、使いどころを指定する('rush' = 前へ踏み込む技 / 'anti' = 対空)。跳んで前へ出る蹴りなどを、対空に使わないため
        if (kind === 'rush') return !!m.advance && !!m.hitbox && !m.launch && !m.projectile && !m.throw;
        if (kind === 'buff') {
          const g = m.gain;
          return !!g && ((g.health && me.health < Game.Config.game.fighter.maxHealth - g.health) || (g.meter && me.meter < M.max - g.meter));
        }
        return !!m.launch && !!m.hitbox;             // 'anti'
      });
      return found.length ? found[Math.floor(Math.random() * found.length)] : null;
    }

    choose(me, opp) {
      const shot = this.special(me, 'shot'), anti = this.special(me, 'anti'), grab = this.special(me, 'grab'), sup = this.special(me, 'super');
      const rush = this.special(me, 'rush'), buff = this.special(me, 'buff');
      const c = this.cfg, R = Game.Config.ai.range;
      const dx = Math.abs(opp.x - me.x);
      const toward = opp.x > me.x ? 'right' : 'left';
      const away = toward === 'right' ? 'left' : 'right';
      const hold = function (keys, frames, extra) {
        const held = blank();
        keys.forEach(function (k) { held[k] = true; });
        return Object.assign({ frames: frames, held: held, tap: null, special: null, age: 0 }, extra || {});
      };
      const hit = function (name, extra) {
        const tap = name.indexOf('HPunch') >= 0 ? 'hpunch' : name.indexOf('HKick') >= 0 ? 'hkick' : name.indexOf('Punch') >= 0 ? 'punch' : 'kick';
        const keys = name.indexOf('crouch') === 0 ? ['down'] : [];
        return hold(keys, 24, Object.assign({ tap: tap }, extra || {}));
      };
      const r = Math.random();
      const shotTap = function (name) {                                           // 飛び道具は、弱・強をまぜて出す(強は速い)
        const b = me.char.moves[name].button || 'punch';
        return Math.random() < 0.5 ? 'h' + b : b;
      };

      // ゲージがあれば、超必殺技を狙う
      if (sup && Math.random() < c.super) return hold([], 4, { tap: me.char.moves[sup].button || 'punch', special: sup });

      if (anti && !opp.onGround && dx < 70 && Math.random() < c.uppercut) {
        return hold([], 4, { tap: me.char.moves[anti].button || 'punch', special: anti });
      }
      if (dx < R.close) {
        if (grab && Math.random() < c.throw) return hold([], 4, { tap: 'punch', special: grab });           // コマンド投げ
        if (me.char.moves.throw && Math.random() < c.throw) return hold([], 4, { tap: 'punch', tap2: 'kick' });
        if (r < c.attackChance) {
          const k = Math.random();
          return hit(k < 0.25 ? 'standPunch' : k < 0.4 ? 'standKick' : k < 0.55 ? 'standHPunch' : k < 0.68 ? 'standHKick' : k < 0.82 ? 'crouchKick' : k < 0.9 ? 'crouchHKick' : 'crouchPunch');
        }
        return Math.random() < 0.5 ? hold([away], rnd(10, 22)) : hold([], rnd(6, 14));
      }
      if (dx < R.mid) {
        if (rush && dx > R.close && Math.random() < c.fireball * 0.8) {                       // 踏み込む技(突進・タックルなど)
          return hold([], 4, { tap: me.char.moves[rush].button || 'punch', special: rush });
        }
        if (r < c.aggression * 0.5) return hold([toward], rnd(8, 18));
        if (shot && r < c.aggression * 0.5 + 0.2 && Game.Logic.Projectile.countFor(me) === 0 && Math.random() < c.fireball * 1.5) {
          return hold([], 4, { tap: shotTap(shot), special: shot });
        }
        if (r < c.aggression) return hit(Math.random() < 0.45 ? 'standHKick' : 'standKick');   // 少し離れたら、リーチの長い強キック
        return hold([], rnd(6, 16));
      }
      // 遠い
      if (buff && opp.onGround && Game.Logic.Projectile.list().length === 0 && Math.random() < c.fireball * 0.35) {          // 離れていて安全なら、一服・応援などで回復する
        return hold([], 4, { tap: me.char.moves[buff].button || 'punch', special: buff });
      }
      if (shot && Game.Logic.Projectile.countFor(me) === 0 && Math.random() < c.fireball) {
        return hold([], 4, { tap: shotTap(shot), special: shot });
      }
      if (Math.random() < c.jump) return hold(['up', toward], 4);
      if (Math.random() < c.aggression + 0.2) return hold([toward], rnd(14, 30));
      return hold([], rnd(6, 18));
    }

    // 1フレーム分の入力を返す
    think(me, opp) {
      const cur = blank();
      let special = null;

      // 投げられたら、確率で投げ抜け(パンチ+キック同時押し)を狙う
      if (me.state === 'thrown') {
        this.thrownAge++;
        if (this.thrownAge === this.cfg.techDelay && Math.random() < this.cfg.tech) { cur.punch = true; cur.kick = true; }
      } else {
        this.thrownAge = 0;
      }

      // 受け身の行動:動けない間は何もしない(考えるのは自由に動けるときだけ)
      const free = me.state === 'idle' || me.state === 'walk' || me.state === 'dash' || me.state === 'crouch';

      // ガード
      const th = free || me.state === 'blockstun' ? this.threat(me, opp) : null;
      if (th) {
        this.threatAge++;
        if (this.threatAge === Math.max(1, this.cfg.reaction) && Math.random() < this.cfg.blockChance) {
          this.guarding = 22;
          this.guardLow = th === 'low';
        }
      } else {
        this.threatAge = 0;
      }
      if (this.guarding > 0) {
        this.guarding--;
        cur[me.facing > 0 ? 'left' : 'right'] = true;
        if (this.guardLow) cur.down = true;
        this.plan = null;
      } else if (free) {
        if (!this.plan) {
          if (this.wait > 0) this.wait--;
          else {
            this.plan = this.choose(me, opp);
            this.wait = rnd(this.cfg.idleFrames[0], this.cfg.idleFrames[1]);
          }
        }
        if (this.plan) {
          const p = this.plan;
          KEYS.forEach(function (k) { cur[k] = p.held[k]; });
          if (p.tap && p.age === 0) { cur[p.tap] = true; if (p.tap2) cur[p.tap2] = true; special = p.special; }
          if (cur.hpunch) cur.punch = true;
          if (cur.hkick) cur.kick = true;
          p.age++;
          if (p.age >= p.frames) this.plan = null;
        }
      } else {
        this.plan = null;
      }

      const out = { held: cur, pressed: blank(), special: special };
      KEYS.forEach((k) => { out.pressed[k] = cur[k] && !this.prev[k]; });
      this.prev = cur;
      return out;
    }
  }

  Game.Logic.AI = {
    create: function (level) { return new Brain(level); },
    levels: function () { return Object.keys(Game.Config.ai.levels); }
  };
})();
