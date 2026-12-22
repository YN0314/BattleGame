// 技ごとの演出(エフェクト)。技の名前に合わせた、粒・軌跡・残像を出す。ゲームの判定には影響しない。
//   どの技がどの演出を使うかは moves.config.js の fx(演出名)、演出の中身は movefx.config.js。
//   更新は 1 ステップに 1 回(battle.js が、キャラを動かしたあとに update を呼ぶ)。ヒットストップ中は呼ばれないので、粒も止まる。
(function () {
  'use strict';

  let parts = [];            // いま飛んでいる粒
  const ghosts = [[], []];   // キャラごとの残像(古い順)
  const memo = [{}, {}];     // キャラごとの前回の状態(出す瞬間・着地の検出用)
  const MAXP = 400;
  let flashes = [];          // 画面全体の閃光(実時間で薄くなる。ヒットストップ中も止まらない)

  function res() { return Math.max(1, Math.round(Game.Config.display.pixelScale || 1)); }
  function pick(v) { return Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v; }
  function range(v, d) {          // 数 or [最小, 最大] から、乱数で決める
    if (v === undefined) return d;
    if (!Array.isArray(v)) return v;
    return v[0] + Math.random() * (v[1] - v[0]);
  }

  function reset() {
    parts = [];
    ghosts[0].length = 0; ghosts[1].length = 0;
    memo[0] = {}; memo[1] = {};
    flashes = [];
  }

  // 画面全体の閃光:{ color, ms, alpha }。実時間(ms)で薄くなるので、叩きつけのヒットストップ中も白いままにならない
  function flash(spec) {
    if (!spec) return;
    flashes.push({ color: spec.color || '#ffffff', ms: spec.ms || 150, alpha: spec.alpha === undefined ? 0.7 : spec.alpha, t0: performance.now() });
    if (flashes.length > 3) flashes.shift();
  }

  // 出す場所(足元・体・頭・背中・先端など)。先端 = 攻撃判定の前の端
  //   投げ技用:'victim'(つかんでいる相手の体。持ち上げに合わせて上がる) 'vground'(相手の足元の地面) 'pair'(2人の真ん中)。つかめていないときは null(出さない)
  function anchor(f, at, opp) {
    const D = Game.Config.display, cs = f.char.scale || 1;
    if (at === 'victim' || at === 'vground' || at === 'pair') {
      if (!opp || !f.grabbed || opp.state !== 'thrown') return null;
      const vs = opp.char.scale || 1;
      if (at === 'vground') return { x: opp.x, y: D.floorY };
      if (at === 'victim') return { x: opp.x, y: opp.y - 26 * vs };
      return { x: (f.x + opp.x) / 2, y: Math.min(f.y - 26 * cs, opp.y - 26 * vs) + 2 };
    }
    switch (at) {
      case 'ground': return { x: f.x, y: D.floorY };
      case 'body': return { x: f.x, y: f.y - 26 * cs };
      case 'head': return { x: f.x, y: f.y - 54 * cs };
      case 'back': return { x: f.x - f.facing * 12 * cs, y: f.y - 26 * cs };
      case 'tip': {
        const m = f.moveData;
        if (m && m.hitbox) {
          const r = Game.Logic.Combat.attackRect(f);
          return { x: f.facing > 0 ? r.x + r.w : r.x, y: r.y + r.h / 2 };
        }
        return { x: f.x + f.facing * 26 * cs, y: f.y - 22 * cs };
      }
      default: return { x: f.x, y: f.y };                   // 'feet'
    }
  }

  // 粒を出す。spec の項目は movefx.config.js の先頭に書いてある。
  //   origin が関数なら、spec ごとに出す場所(spec.at)を決める(技を出している本人の足元・体・先端など)
  function emit(origin, facing, specs, defAt) {
    if (!specs) return;
    specs.forEach(function (sp) {
      const o = typeof origin === 'function' ? origin(sp.at || defAt || 'body') : origin;
      if (!o) return;
      const n = Math.round(range(sp.n, 1));
      for (let i = 0; i < n; i++) {
        if (parts.length >= MAXP) return;
        const sp0 = sp.spread || 0;
        const a = range(sp.ang, 0) * Math.PI / 180, v = range(sp.v, 0);
        parts.push({
          shape: sp.shape,
          x: o.x + facing * (sp.ox || 0) + (Math.random() * 2 - 1) * sp0,
          y: o.y + (sp.oy || 0) + (Math.random() * 2 - 1) * (sp.spreadY === undefined ? sp0 : sp.spreadY),
          vx: facing * Math.cos(a) * v, vy: -Math.sin(a) * v,
          g: sp.g || 0, drag: sp.drag === undefined ? 1 : sp.drag,
          age: 0, life: Math.max(2, Math.round(range(sp.life, 12))),
          size: range(sp.size, 2), grow: sp.grow || 0,
          color: pick(sp.color || '#ffffff'), color2: sp.color2 || '#1a1a1a',
          text: pick(sp.text || ''), dir: facing, fade: sp.fade !== false,
          wob: sp.wob || 0, ph: Math.random() * 6.28, up: sp.up, wd: sp.wd || 1
        });
      }
    });
  }

  function recipeOf(f) {
    const m = f.moveData;
    return m && m.fx ? Game.Config.moveFx[m.fx] : null;
  }

  function update(fighters) {
    const cfg = Game.Config.moveFx;
    // 粒を進める
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age++;
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g;
      p.x += p.vx; p.y += p.vy;
      p.size += p.grow;
      if (p.age >= p.life) parts.splice(i, 1);
    }
    if (!cfg) return;
    fighters.forEach(function (f, idx) {
      const mm = memo[idx];
      const doing = (f.state === 'special' || f.state === 'attack' || f.state === 'throwing') && f.move;   // throwing = 投げの必殺技
      const rec = doing ? recipeOf(f) : null;
      const af = f.attackFrame;
      const opp = fighters[1 - idx];
      const where = function (at) { return anchor(f, at, opp); };
      // 着地:技で跳んでいた体が地面に戻った(昇りの蹴り・急降下の着地)
      if (mm.rec && mm.air && f.onGround && !doing) emit(where, f.facing, mm.rec.land, 'ground');
      mm.air = !f.onGround;
      if (rec) {
        mm.rec = rec;
        const m = f.moveData;
        if (af !== mm.af || f.move !== mm.move) {                      // 新しいフレームに進んだときだけ出す
          if (af === (rec.startFrame !== undefined ? rec.startFrame : m.startup)) emit(where, f.facing, rec.start, 'feet');
          const tr = rec.trail;
          if (tr && af >= (tr.from !== undefined ? tr.from : m.startup) && af <= (tr.to !== undefined ? tr.to : 999) && af % (tr.every || 2) === 0) emit(where, f.facing, tr.emit, 'body');
          if (rec.at && rec.at[af]) emit(where, f.facing, rec.at[af], 'body');       // 決まったフレームに出すもの(連続蹴りの 1 発ごとなど)
          if (rec.flashAt && rec.flashAt[af]) flash(rec.flashAt[af]);                 // 決まったフレームの画面の閃光
          if (rec.shakeAt && rec.shakeAt[af]) Game.Render.Effects.shake(rec.shakeAt[af][0], rec.shakeAt[af][1]);   // 決まったフレームの画面揺れ
          // 残像
          if (rec.ghost && af >= m.startup && af % (rec.ghostEvery || 2) === 0) {
            ghosts[idx].push({ x: f.x, y: f.y, facing: f.facing, pose: f.pose(), anim: f.motionAnim(), cs: f.char.scale || 1, sprite: f.char.sprite, palette: f.palette });
            while (ghosts[idx].length > rec.ghost) ghosts[idx].shift();
          }
        }
      } else {
        mm.rec = null;
        if (ghosts[idx].length) ghosts[idx].shift();                  // 技が終わったら、残像は 1 つずつ消える
      }
      mm.af = af; mm.move = f.move;
    });
  }

  // 技が当たった(ガードされた)ときの演出。h は Combat.resolve / Projectile.resolve のイベント
  function hit(h) {
    const cfg = Game.Config.moveFx;
    const fx = h.move && h.move.fx;
    if (!cfg || !fx || !cfg[fx]) return;
    const rec = cfg[fx];
    const D = Game.Config.display, d = h.defender, dcs = (d && d.char && d.char.scale) || 1;
    const origin = function (at) {             // at: 'ground'(相手の足元の地面) 'victim'(相手の体)。ほかは当たった位置
      if (d && at === 'ground') return { x: d.x, y: D.floorY };
      if (d && at === 'victim') return { x: d.x, y: d.y - 26 * dcs };
      return { x: h.point.x, y: h.point.y };
    };
    emit(origin, h.attacker ? h.attacker.facing : 1, h.blocked ? rec.guard : rec.hit);
    if (!h.blocked && rec.flash) flash(rec.flash);
  }

  // 当たったときの画面揺れ [大きさ, フレーム数]。演出に shake があれば、それを使う(battle.js が読む)
  function shakeOf(move) {
    const cfg = Game.Config.moveFx, fx = move && move.fx;
    return cfg && fx && cfg[fx] && cfg[fx].shake || null;
  }

  // ---- 描画 ----
  function snap(v) { const R = res(); return Math.round(v * R) / R; }
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(snap(x), snap(y), Math.max(1 / res(), snap(w)), Math.max(1 / res(), snap(h))); }
  function disc(ctx, cx, cy, rx, ry, c) {
    const step = 1 / res();
    ctx.fillStyle = c;
    for (let dy = -ry; dy < ry; dy += step) {
      const t = (dy + step / 2) / ry;
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)) * res()) / res();
      ctx.fillRect(snap(cx - hw), snap(cy + dy), hw * 2, step);
    }
  }
  function ring(ctx, cx, cy, r, c, t) {
    const n = Math.max(12, Math.ceil(r * 2 * Math.PI * res() * 0.5)), d = t || 0.8;
    ctx.fillStyle = c;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      ctx.fillRect(snap(cx + Math.cos(a) * r - d / 2), snap(cy + Math.sin(a) * r * 0.62 - d / 2), d, d);   // 地面に立つ輪なので、縦につぶす
    }
  }
  function poly(ctx, pts, c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    pts.forEach(function (q, i) { if (i) ctx.lineTo(snap(q[0]), snap(q[1])); else ctx.moveTo(snap(q[0]), snap(q[1])); });
    ctx.closePath();
    ctx.fill();
  }

  const SHAPES = {
    rect: function (ctx, p, a) { const w = p.size * 2; rect(ctx, p.x - w / 2 - 0.6, p.y - w / 2 - 0.6, w + 1.2, w + 1.2, p.color2); rect(ctx, p.x - w / 2, p.y - w / 2, w, w, p.color); },
    disc: function (ctx, p) { disc(ctx, p.x, p.y, p.size + 0.6, p.size * 0.9 + 0.6, p.color2); disc(ctx, p.x, p.y, p.size, p.size * 0.9, p.color); },
    ring: function (ctx, p) { ring(ctx, p.x, p.y, p.size, p.color, 1); },
    // 横に流れる線(速さの線)
    line: function (ctx, p) { const L = p.size * 2.4; rect(ctx, p.dir > 0 ? p.x - L : p.x, p.y - 0.4, L, 0.9, p.color); },
    // とがった欠片(氷・火花)。進む向きに細長い
    shard: function (ctx, p) {
      const L = p.size * 1.6, W = Math.max(0.8, p.size * 0.5), m = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / m, uy = p.vy / m;
      poly(ctx, [[p.x + ux * L, p.y + uy * L], [p.x - uy * W, p.y + ux * W], [p.x - ux * L * 0.6, p.y - uy * L * 0.6], [p.x + uy * W, p.y - ux * W]], p.color2);
      poly(ctx, [[p.x + ux * (L - 0.7), p.y + uy * (L - 0.7)], [p.x - uy * (W - 0.4), p.y + ux * (W - 0.4)], [p.x - ux * (L * 0.6 - 0.5), p.y - uy * (L * 0.6 - 0.5)], [p.x + uy * (W - 0.4), p.y - ux * (W - 0.4)]], p.color);
    },
    // 進む向きに伸びる線(集中線・放射状の衝撃・立ちのぼる筋・光の柱)。長さは size × 2.4、太さは wd
    streak: function (ctx, p) {
      const m = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / m, uy = p.vy / m, L = p.size * 2.4, n = Math.max(2, Math.ceil(L * res()));
      for (let i = 0; i < n; i++) { const t = i / n; rect(ctx, p.x - ux * L * t - (p.wd - 1) / 2, p.y - uy * L * t - (p.wd - 1) / 2, p.wd, p.wd, i < 2 ? p.color2 === '#1a1a1a' ? p.color : p.color2 : p.color); }
    },
    // ハート:2 つの丸と、下向きの三角
    heart: function (ctx, p) {
      const s = p.size, o = 0.7;
      disc(ctx, p.x - s * 0.5, p.y - s * 0.3, s * 0.55 + o, s * 0.55 + o, p.color2); disc(ctx, p.x + s * 0.5, p.y - s * 0.3, s * 0.55 + o, s * 0.55 + o, p.color2);
      poly(ctx, [[p.x - s * 1.05 - o, p.y - s * 0.15], [p.x + s * 1.05 + o, p.y - s * 0.15], [p.x, p.y + s * 1.05 + o]], p.color2);
      disc(ctx, p.x - s * 0.5, p.y - s * 0.3, s * 0.55, s * 0.55, p.color); disc(ctx, p.x + s * 0.5, p.y - s * 0.3, s * 0.55, s * 0.55, p.color);
      poly(ctx, [[p.x - s * 1.0, p.y - s * 0.1], [p.x + s * 1.0, p.y - s * 0.1], [p.x, p.y + s * 0.98]], p.color);
      rect(ctx, p.x - s * 0.85, p.y - s * 0.75, Math.max(1, s * 0.3), Math.max(1, s * 0.3), '#ffffff');
    },
    // 印(魔法陣):地面に張りつく二重の輪と、十字の目盛り。中を薄く塗る
    seal: function (ctx, p) {
      const r = p.size, a0 = ctx.globalAlpha;
      ctx.globalAlpha = a0 * 0.28; disc(ctx, p.x, p.y, r, r * 0.62, p.color); ctx.globalAlpha = a0;
      ring(ctx, p.x, p.y, r + 0.8, p.color2, 2.2);
      ring(ctx, p.x, p.y, r, p.color, 1.4);
      ring(ctx, p.x, p.y, r * 0.62, p.color, 1);
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + p.age * 0.06;
        rect(ctx, p.x + Math.cos(a) * r * 0.8 - 0.7, p.y + Math.sin(a) * r * 0.8 * 0.62 - 0.7, 1.4, 1.4, '#ffffff');
      }
    },
    // 4 方向の星(きらめき)
    spark: function (ctx, p) { const r = p.size; rect(ctx, p.x - r, p.y - 0.5, r * 2, 1, p.color); rect(ctx, p.x - 0.5, p.y - r, 1, r * 2, p.color); rect(ctx, p.x - r * 0.5, p.y - r * 0.5, r, r, p.color2 === '#1a1a1a' ? p.color : p.color2); },
    text: function (ctx, p) { const k = Math.max(1, Math.round(p.size)); Game.Render.Font.draw(ctx, p.text, snap(p.x), snap(p.y - 2.5 * k), k, p.color, 'center', p.color2); },
    // 矢印(上・下)。up=true なら上向き、false なら下向き
    arrow: function (ctx, p) {
      const s = p.size, d = p.up === false ? 1 : -1;
      poly(ctx, [[p.x, p.y + d * s * 1.5], [p.x - s, p.y + d * s * 0.1], [p.x + s, p.y + d * s * 0.1]], p.color2);
      rect(ctx, p.x - s * 0.45 - 0.5, p.y - d * s * 1.4 - (d > 0 ? 0 : 0), s * 0.9 + 1, s * 1.6, p.color2);
      poly(ctx, [[p.x, p.y + d * (s * 1.5 - 0.7)], [p.x - s + 0.7, p.y + d * s * 0.1], [p.x + s - 0.7, p.y + d * s * 0.1]], p.color);
      rect(ctx, p.x - s * 0.45, p.y - d * s * 1.4 + (d < 0 ? 0.5 : 0), s * 0.9, s * 1.5, p.color);
    },
    // ローソク足(チャート)。上げは緑、下げは赤。ひげつき
    candle: function (ctx, p) {
      const w = Math.max(2, p.size), h = w * 1.9 + (p.ph % 2.5);
      rect(ctx, p.x - 0.4, p.y - h * 0.8, 0.9, h * 1.6, p.color2);
      rect(ctx, p.x - w / 2 - 0.6, p.y - h / 2 - 0.6, w + 1.2, h + 1.2, p.color2);
      rect(ctx, p.x - w / 2, p.y - h / 2, w, h, p.color);
    },
    // 炎:年を取るほど赤く小さく(赤→橙→黄の順に重ねる)
    flame: function (ctx, p) {
      const k = 1 - p.age / p.life, r = p.size * (0.45 + 0.55 * k);
      disc(ctx, p.x, p.y, r + 0.6, r * 1.1 + 0.6, '#3a0c04');
      disc(ctx, p.x, p.y, r, r * 1.1, k > 0.5 ? '#ff6a1a' : '#c8281a');
      disc(ctx, p.x, p.y + 0.3, r * 0.68, r * 0.8, k > 0.4 ? '#ffb02a' : '#ff6a1a');
      if (k > 0.55) disc(ctx, p.x, p.y + 0.6, r * 0.36, r * 0.5, '#fff2a8');
    },
    // 土ぼこり・煙:ふくらみながら消える
    cloud: function (ctx, p) {
      const r = p.size;
      disc(ctx, p.x, p.y, r + 0.6, r * 0.8 + 0.6, p.color2);
      disc(ctx, p.x, p.y, r, r * 0.8, p.color);
      disc(ctx, p.x - r * 0.45, p.y + r * 0.12, r * 0.62, r * 0.5, p.color);
    },
    // 紙(ピンクの辞令):ひらひら揺れる
    slip: function (ctx, p) {
      const w = 6 * (0.45 + Math.abs(Math.cos(p.age * 0.35 + p.ph)) * 0.55), h = 8;
      rect(ctx, p.x - w / 2 - 0.6, p.y - h / 2 - 0.6, w + 1.2, h + 1.2, p.color2);
      rect(ctx, p.x - w / 2, p.y - h / 2, w, h, p.color);
      if (w > 3) { rect(ctx, p.x - w / 2 + 0.8, p.y - h / 2 + 1.6, w - 1.6, 0.7, '#a85a6a'); rect(ctx, p.x - w / 2 + 0.8, p.y - h / 2 + 3.6, w - 2.4, 0.7, '#a85a6a'); }
    },
    // 金貨
    coin: function (ctx, p) {
      const sq = (0.35 + Math.abs(Math.cos(p.age * 0.4 + p.ph)) * 0.65) * p.size;
      disc(ctx, p.x, p.y, sq + 0.6, p.size + 0.6, '#1a1a1a'); disc(ctx, p.x, p.y, sq, p.size, '#f4c430');
      if (sq > 1.6) disc(ctx, p.x, p.y, sq * 0.55, p.size * 0.6, '#c99a1c');
    },
    // 時計(定時)
    clock: function (ctx, p) {
      const r = p.size, a = p.age * 0.5;
      disc(ctx, p.x, p.y, r + 0.7, r + 0.7, '#1a1a1a'); disc(ctx, p.x, p.y, r, r, '#fbfbf0');
      rect(ctx, p.x - 0.4, p.y - r * 0.75, 0.9, r * 0.8, '#1a1a1a');
      rect(ctx, p.x, p.y - 0.4, Math.cos(a) * r * 0.6 + 0.5, 0.9, '#d02a2a');
    },
    // 氷の結晶(縦に長いひし形)
    crystal: function (ctx, p) {
      const s = p.size;
      poly(ctx, [[p.x, p.y - s * 1.7], [p.x + s * 0.8, p.y], [p.x, p.y + s * 0.7], [p.x - s * 0.8, p.y]], p.color2);
      poly(ctx, [[p.x, p.y - s * 1.7 + 0.8], [p.x + s * 0.8 - 0.6, p.y], [p.x, p.y + s * 0.7 - 0.5], [p.x - s * 0.8 + 0.6, p.y]], p.color);
      poly(ctx, [[p.x, p.y - s * 1.7 + 1], [p.x - s * 0.1, p.y - s * 0.2], [p.x - s * 0.6, p.y]], '#ffffff');
    }
  };

  function draw(ctx) {
    parts.forEach(function (p) {
      const fn = SHAPES[p.shape];
      if (!fn) return;
      const k = p.age / p.life;
      const a = p.fade && k > 0.5 ? 1 - (k - 0.5) * 2 : 1;
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      const q = Object.assign({}, p);
      if (p.wob) q.x += Math.sin(p.age * 0.4 + p.ph) * p.wob;
      fn(ctx, q);
    });
    ctx.globalAlpha = 1;
    // 画面全体の閃光(揺れの余白も含めて塗る)
    if (flashes.length) {
      const now = performance.now(), D = Game.Config.display;
      flashes = flashes.filter(function (fl) { return now - fl.t0 < fl.ms; });
      flashes.forEach(function (fl) {
        const k = (now - fl.t0) / fl.ms;
        ctx.globalAlpha = Math.max(0, fl.alpha * (1 - k) * (1 - k));
        ctx.fillStyle = fl.color;
        ctx.fillRect(-16, -16, D.width + 32, D.height + 32);
      });
      ctx.globalAlpha = 1;
    }
  }

  Game.Render.MoveFx = {
    reset: reset, update: update, hit: hit, draw: draw, shakeOf: shakeOf, flash: flash,
    ghostsOf: function (i) { return ghosts[i] || []; },
    count: function () { return parts.length; }
  };
})();
