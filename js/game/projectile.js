// 飛び道具(波動拳風)。相手に当たるか画面外に出ると消える。
// 同じ持ち主の飛び道具は同時に1発まで(広がる弾 spread は、1回の技で出た数まとめて1発とみなす)。違う持ち主の飛び道具同士は相殺する。
//   def の項目(moves.config.js の projectile):
//     vy / gravity : 縦の初速と、毎フレーム足す重さ。vy を上向き(負)、gravity を正にすると山なりに飛び、地面に落ちると消える
//     life         : この長さ(フレーム)で消える(煙のように、その場にとどまるもの用)
//     spread       : [{ vy, dy }, ...] と書くと、1回の技で、この数だけ弾が出る(vy=縦の初速、dy=出る高さのずれ)
//   spawn の scale : { speed, damage }。横の速さとダメージに掛ける倍率(弱ボタンで出した弾を遅く・弱くする。combat.config.js の projectileSpeed・specialPower)
(function () {
  'use strict';

  const list = [];

  function reset() {
    list.length = 0;
  }

  class Projectile {
    constructor(owner, def, scale) {
      this.owner = owner;
      this.def = def;                        // moves.config の projectile 項目
      this.dir = owner.facing;
      const s = owner.char.scale || 1;       // 手元から出るので、出る位置は持ち主の大きさに合わせる(飛び道具そのものの大きさ・速さは変えない)
      this.x = owner.x + this.dir * def.offsetX * s;
      this.y = owner.y + def.offsetY * s;
      const sc = scale || {};
      this.vx = this.dir * def.speed * (sc.speed === undefined ? 1 : sc.speed);
      // 当たったときに使う技データ。ダメージの倍率があれば、ダメージだけ変えた写しを使う(元の def は変えない)
      this.hitDef = (sc.damage === undefined || sc.damage === 1) ? def : Object.assign({}, def, { damage: Math.max(1, Math.round(def.damage * sc.damage)) });
      this.vy = def.vy || 0;
      this.age = 0;
      this.dead = false;
    }
    rect() {
      return { x: this.x - this.def.w / 2, y: this.y - this.def.h / 2, w: this.def.w, h: this.def.h };
    }
  }

  function spawn(owner, def, scale) {
    if (!def.spread) { list.push(new Projectile(owner, def, scale)); return; }
    def.spread.forEach(function (sp) {                    // 広がる弾:1回の技で、数発をまとめて出す
      const p = new Projectile(owner, def, scale);
      p.vy = sp.vy || 0;
      p.y += (sp.dy || 0) * (owner.char.scale || 1);
      list.push(p);
    });
  }

  function countFor(owner) {
    return list.filter(function (p) { return p.owner === owner && !p.dead; }).length;
  }

  function update() {
    const W = Game.Config.display.width;
    const floorY = Game.Config.display.floorY;
    list.forEach(function (p) {
      p.x += p.vx;
      if (p.def.gravity) { p.vy += p.def.gravity; }
      p.y += p.vy;
      p.age++;
      if (p.x < -24 || p.x > W + 24 || p.y < -40) p.dead = true;
      if (p.def.life && p.age >= p.def.life) p.dead = true;
      if ((p.vy > 0 || p.def.gravity) && p.y >= floorY - 1) p.dead = true;      // 地面に落ちた(山なりの弾)
    });
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].dead) list.splice(i, 1);
    }
  }

  // 戻り値:Combat.resolve と同じ形のイベントの一覧。相殺は { clash: true, point } で返す
  function resolve(fighters) {
    const C = Game.Logic.Combat;
    const events = [];

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.dead || b.dead || a.owner === b.owner) continue;
        if (C.intersect(a.rect(), b.rect())) {
          // 大きな飛び道具(超必殺技)は、普通の飛び道具だけを消して進む
          const bigA = !!a.def.big, bigB = !!b.def.big;
          if (bigA && !bigB) b.dead = true;
          else if (bigB && !bigA) a.dead = true;
          else a.dead = b.dead = true;
          events.push({ clash: true, point: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } });
        }
      }
    }

    list.forEach(function (p) {
      fighters.forEach(function (f) {
        if (p.dead || f === p.owner || !f.vulnerable) return;
        const pt = C.hitPoint(p.rect(), f);
        if (!pt) return;
        p.dead = true;
        const blocked = f.takeHit(p.hitDef, p.dir) === 'block';
        events.push({ attacker: p.owner, defender: f, move: p.hitDef, point: pt, blocked: blocked });
      });
    });

    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].dead) list.splice(i, 1);
    }
    return events;
  }

  Game.Logic.Projectile = {
    reset: reset, spawn: spawn, update: update, resolve: resolve,
    countFor: countFor,
    list: function () { return list; }
  };
})();
