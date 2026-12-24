// 画面の表示物:体力ゲージ、名前、KO・勝敗の表示。
(function () {
  'use strict';

  const trail = [1, 1];                  // 減ったぶんを遅れて追いかける赤い帯(割合)

  function reset() {
    trail[0] = 1; trail[1] = 1;
  }

  // ゲームの更新1回ごとに呼ぶ(描画の頻度に左右されないようにするため)
  function update(fighters) {
    const speed = Game.Config.display.gauge.trailSpeed;
    const max = Game.Config.game.fighter.maxHealth;
    fighters.forEach(function (f, i) {
      const ratio = f.health / max;
      if (trail[i] > ratio) trail[i] = Math.max(ratio, trail[i] - speed);
      else trail[i] = ratio;
    });
  }

  function res() { return Math.max(1, Math.round(Game.Config.display.pixelScale || 1)); }

  // 上から下へ色が変わる塗り(細かい1行ずつ)
  function gradFill(ctx, x, y, w, h, c1, c2) {
    const R = res(), rows = Math.max(1, Math.round(h * R));
    for (let i = 0; i < rows; i++) {
      const t = rows === 1 ? 0 : i / (rows - 1);
      const m = function (k) { return Math.round(c1[k] + (c2[k] - c1[k]) * t); };
      ctx.fillStyle = 'rgb(' + m(0) + ',' + m(1) + ',' + m(2) + ')';
      ctx.fillRect(x, y + i / R, w, 1 / R);
    }
  }

  function bar(ctx, x, y, w, h, ratio, trailRatio, mirror) {
    const R = res(), px = 1 / R;
    ctx.fillStyle = '#05050a';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#d8d8e6';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#7c7c92';                       // 枠の内側の影
    ctx.fillRect(x - 1, y + h, w + 2, 1);
    ctx.fillStyle = '#3d1016';
    ctx.fillRect(x, y, w, h);

    const tw = Math.round(w * trailRatio * R) / R;
    const fw = Math.round(w * ratio * R) / R;
    const tx = mirror ? x + w - tw : x;
    const fx = mirror ? x + w - fw : x;
    ctx.fillStyle = '#e8503a';
    ctx.fillRect(tx, y, tw, h);
    if (fw > 0) {
      gradFill(ctx, fx, y, fw, h, [255, 240, 130], [226, 150, 30]);   // 体力:上が明るい黄、下がオレンジ
      ctx.fillStyle = 'rgba(255,255,255,0.45)';                     // 上端のつや
      ctx.fillRect(fx, y, fw, px * 2);
    }
    // 目盛り(10%ごとの細い線)
    ctx.fillStyle = 'rgba(5,5,10,0.35)';
    for (let k = 1; k < 10; k++) ctx.fillRect(Math.round((x + w * k / 10) * R) / R, y + h - px * 2, px, px * 2);
  }

  // 勝ち数のしるし(先取り数だけ並べ、取ったぶんを黄色く塗る)
  function pips(ctx, scene) {
    const D = Game.Config.display;
    const g = D.gauge;
    const need = Game.Config.game.round.winsToTake;
    const y = g.top + g.height + 4;
    for (let p = 0; p < 2; p++) {
      for (let k = 0; k < need; k++) {
        // 中央に近い側から外へ並べる
        const x = p === 0 ? D.width / 2 - 14 - k * 8 : D.width / 2 + 8 + k * 8;
        ctx.fillStyle = '#05050a';
        ctx.fillRect(x - 1, y - 1, 8, 8);
        ctx.fillStyle = scene.wins[p] > k ? '#ffe56a' : '#3a3a52';
        ctx.fillRect(x, y, 6, 6);
      }
    }
  }

  // 必殺技ゲージ(画面下の左右)。1本ぶん(segment)ずつ区切り、たまった本数を数字でも出す
  function meterBar(ctx, fighter, mirror) {
    const D = Game.Config.display;
    const M = Game.Config.game.meter;
    const w = 96, h = 6, y = D.height - 15;
    const x = mirror ? D.width - 16 - w : 16;
    const stocks = Math.floor(fighter.meter / M.segment);
    const full = fighter.meter >= M.max;
    const blink = (full || fighter.meterFlash > 0) && Math.floor(Date.now() / 90) % 2 === 0;

    ctx.fillStyle = '#05050a';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#d8d8e6';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#10141f';
    ctx.fillRect(x, y, w, h);

    const fw = Math.round(w * Math.min(1, fighter.meter / M.max));
    const fx = mirror ? x + w - fw : x;
    if (fw > 0) {
      if (blink) { ctx.fillStyle = '#ffffff'; ctx.fillRect(fx, y, fw, h); }
      else if (stocks > 0) gradFill(ctx, fx, y, fw, h, [140, 240, 255], [30, 150, 210]);
      else gradFill(ctx, fx, y, fw, h, [60, 160, 190], [30, 100, 140]);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(fx, y, fw, 1 / res() * 2);
    }

    // 1本ごとの区切り線
    ctx.fillStyle = '#05050a';
    const segs = Math.round(M.max / M.segment);
    for (let k = 1; k < segs; k++) {
      const sx = Math.round(x + w * k / segs);
      ctx.fillRect(sx, y, 1, h);
    }
    Game.Render.Font.draw(ctx, String(stocks), mirror ? x - 6 : x + w + 5, y + 1, 1,
      stocks > 0 ? '#4ae0ff' : '#6a6a80', mirror ? 'right' : 'left', '#05050a');
  }

  // 超必殺技の発動演出:画面を暗くして、技名の帯を流し、技を出すキャラの上半身を出す(カットイン)。
  //   カットインは画面の横幅いっぱいに描き、キャラは、技を出した側(1P=左、2P=右)に寄せて立たせる。右側のキャラは左右を反転する
  function superFlash(ctx, scene) {
    const D = Game.Config.display, W = D.width;
    const fl = scene.flash;
    const t = fl.frame / fl.len;
    const left = fl.owner === 0;
    ctx.fillStyle = 'rgba(0,0,12,0.55)';
    ctx.fillRect(0, 0, W, D.height);
    const bandY = 74, bandH = 30;
    const slide = Math.max(0, 1 - fl.frame / 8);               // 最初の8フレームで帯が飛び込む
    const dir = left ? -1 : 1;
    const ox = Math.round(dir * slide * W);
    const pal = left ? ['#2c44a8', '#1c2a6a', '#0b1236'] : ['#b2301a', '#7a1c10', '#360a06'];   // 発動側が明るく、反対側へ暗くなる
    const main = pal[1], edge = left ? '#79c6ff' : '#ffb347';
    // カットインの背景:横幅いっぱいの帯(画面の上端近くから、技名の帯の下まで)。発動した側から飛び込む
    const top = 4, bot = bandY + bandH + 2;
    const cs = Math.max(0, 1 - fl.frame / 10), cox = Math.round(dir * cs * W);
    const bw = 140, bh = 104, bx = left ? 4 : W - 4 - bw;     // キャラの枠:発動側の端に寄せる
    ctx.save();
    ctx.translate(cox, 0);
    ctx.beginPath(); ctx.rect(0, top, W, bot - top); ctx.clip();
    if (!left) { ctx.translate(W, 0); ctx.scale(-1, 1); }      // 以下は「左が発動側」として描く(右側のときは左右反転)
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, pal[0]); g.addColorStop(0.5, pal[1]); g.addColorStop(1, pal[2]);
    ctx.fillStyle = g; ctx.fillRect(0, top, W, bot - top);
    ctx.fillStyle = edge; ctx.globalAlpha = 0.14;              // 斜めの流れ線(動く)
    const shift = (fl.frame * 4) % 48;
    for (let k = -2; k < 11; k++) {
      const x0 = k * 48 + shift;
      ctx.beginPath(); ctx.moveTo(x0, bot); ctx.lineTo(x0 + 14, bot); ctx.lineTo(x0 + 14 + 60, top); ctx.lineTo(x0 + 60, top); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 0.5; ctx.fillStyle = pal[0];             // キャラの後ろの、斜めの明るい面
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(bw + 34, top); ctx.lineTo(bw + 4, bot); ctx.lineTo(0, bot); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = edge;
    ctx.beginPath(); ctx.moveTo(bw + 34, top); ctx.lineTo(bw + 40, top); ctx.lineTo(bw + 10, bot); ctx.lineTo(bw + 4, bot); ctx.closePath(); ctx.fill();
    ctx.fillRect(0, top, W, 2); ctx.fillRect(0, bot - 2, W, 2);
    ctx.restore();
    if (fl.char) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, top, W, bandY + bandH - top); ctx.clip();
      ctx.translate(cox, 0);
      Game.Render.Portrait.bust(ctx, fl.char, fl.palette || 0, bx, bandY + bandH - bh, bw, bh, !left);
      ctx.restore();
    }
    ctx.fillStyle = main;
    ctx.fillRect(ox, bandY, W, bandH);
    ctx.fillStyle = edge;
    ctx.fillRect(ox, bandY, W, 2);
    ctx.fillRect(ox, bandY + bandH - 2, W, 2);
    const tx = left ? (bw + W) / 2 : (W - bw) / 2;             // 技名は、キャラの反対側の空きの中央に出す
    Game.Render.Font.draw(ctx, fl.title, tx + ox, bandY + 6, 3, '#ffffff', 'center', '#05050a');
    if (fl.tag) Game.Render.Font.draw(ctx, fl.tag, left ? W - 6 + ox : 6 + ox, bandY + bandH + 5, 1, edge, left ? 'right' : 'left', '#05050a');
    if (t > 0.8) {                                             // 終わり際に白く光る
      ctx.fillStyle = 'rgba(255,255,255,' + ((t - 0.8) * 3).toFixed(2) + ')';
      ctx.fillRect(0, 0, W, D.height);
    }
  }

  function timer(ctx, scene) {
    const D = Game.Config.display;
    const sec = scene.seconds();
    const low = sec <= 10 && scene.phase === 'fight' && Math.floor(scene.phaseFrame / 15) % 2 === 0;
    Game.Render.Font.draw(ctx, String(sec).padStart(2, '0'), D.width / 2, D.gauge.top - 1, 2,
      low ? '#ff6a4a' : '#ffffff', 'center', '#05050a');
  }

  // 選択中の項目につける三角(細かい1行ずつ)
  function marker(ctx, x, y, scale) {
    const R = res(), step = 1 / R, h = 5 * scale;
    ctx.fillStyle = '#ffe56a';
    for (let dy = 0; dy < h; dy += step) {
      const t = (dy + step / 2) / h;
      const w = (1 - Math.abs(t * 2 - 1)) * 3 * scale;
      ctx.fillRect(x, y + dy, Math.round(w * R) / R, step);
    }
  }

  function menu(ctx, labels, enabled, index, top, scale) {
    const D = Game.Config.display;
    const Font = Game.Render.Font;
    labels.forEach(function (label, i) {
      const y = top + i * (5 * scale + 8);
      const on = enabled ? enabled[i] : true;
      const color = !on ? '#6a6a80' : (i === index ? '#ffffff' : '#b8b8cc');
      Font.draw(ctx, label, D.width / 2, y, scale, color, 'center', '#05050a');
      if (i === index) {
        const w = Font.measure(label, scale);
        marker(ctx, Math.round(D.width / 2 - w / 2) - 4 * scale - 2, y, scale);
      }
    });
  }

  // コマンドの表記:やじるしの絵(右向きのキャラから見た向き)と文字の並び
  const ANGLE = { 6: 0, 3: 45, 2: 90, 1: 135, 4: 180, 7: 225, 8: 270, 9: 315 };
  function commandTokens(m) {
    const C = Game.Config.input.commands, btn = (m.button === 'kick') ? 'K' : 'P';
    if (m.throw && !m.command) return ['P', '+', 'K'];
    const c = C[m.command];
    if (!c) return [];
    if (c.type === 'charge') return ['HOLD', c.hold[0], '>', c.release[0], '+', btn];
    return c.motions[0].map(function (st) { return st[0]; }).concat(['+', btn]);
  }
  function arrowIcon(ctx, cx, cy, dir, color) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(ANGLE[dir] * Math.PI / 180);
    ctx.fillStyle = '#05050a';                                   // ふち
    ctx.fillRect(-4.5, -1.7, 6, 3.4);
    ctx.beginPath(); ctx.moveTo(0.5, -4.2); ctx.lineTo(5, 0); ctx.lineTo(0.5, 4.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(-4, -0.9, 5.2, 1.8);
    ctx.beginPath(); ctx.moveTo(1, -3.2); ctx.lineTo(4, 0); ctx.lineTo(1, 3.2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // 右端そろえでコマンドを描く(やじるしは絵、そのほかは文字)
  function drawCommand(ctx, m, rightX, y, color) {
    const Font = Game.Render.Font, toks = commandTokens(m), AW = 10, GAP = 2;
    const wOf = function (t) { return typeof t === 'number' ? AW : Font.measure(String(t), 1); };
    let total = 0; toks.forEach(function (t) { total += wOf(t) + GAP; }); total -= GAP;
    let x = rightX - total;
    toks.forEach(function (t) {
      if (typeof t === 'number') arrowIcon(ctx, x + AW / 2, y + 2.5, t, color);
      else Font.draw(ctx, String(t), x, y, 1, color, 'left', null);
      x += wOf(t) + GAP;
    });
  }

  // 技の確認(トレーニング)の技リスト
  function drawTrain(ctx, scene) {
    const Font = Game.Render.Font, D = Game.Config.display;
    const list = scene.moveList();
    const x = 4, y = 30, w = 176, rowH = 11, h = 20 + list.length * rowH + 16;     // 技名は日本語(英字より大きい)なので、行の間を少し広げる
    ctx.fillStyle = 'rgba(5,5,12,0.72)';
    ctx.fillRect(x, y, w, h);
    Font.draw(ctx, 'TRAINING', x + 4, y + 4, 1, '#ffe56a', 'left', null);
    Font.draw(ctx, scene.fighters[0].char.name || '', x + w - 4, y + 4, 1, '#9fb0e8', 'right', null);
    list.forEach(function (it, i) {
      const yy = y + 16 + i * rowH, on = scene.demoName === it.name;
      if (on) { ctx.fillStyle = 'rgba(255,229,106,0.18)'; ctx.fillRect(x + 1, yy - 1, w - 2, rowH); }
      Font.draw(ctx, String((i + 1) % 10), x + 4, yy, 1, '#ffe56a', 'left', null);
      Font.draw(ctx, it.move.label || it.name.toUpperCase(), x + 12, yy, 1, on ? '#ffffff' : '#c8d0f0', 'left', null);
      drawCommand(ctx, it.move, x + w - 4, yy, on ? '#ffffff' : '#8fa0d8');
    });
    const by = y + 16 + list.length * rowH + 2;
    Font.draw(ctx, 'NUMBER KEY: DEMO   ENTER: BACK', x + 4, by, 1, '#7a86b8', 'left', null);
    Font.draw(ctx, 'ARROWS: FACING RIGHT   P PUNCH  K KICK', x + 4, by + 7, 1, '#7a86b8', 'left', null);
  }

  // ポーズ画面:技の一覧(コマンド付き)と、選んだ技の動きの再生
  function drawPause(ctx, scene) {
    const Font = Game.Render.Font, D = Game.Config.display, S = Game.Data.Sprites, RES = res();
    const side = scene.pauseSide, fi = scene.fighters[side], list = scene.moveList(side);
    const sel = list[Math.min(scene.pauseIdx, list.length - 1)], m = sel.move;
    ctx.fillStyle = 'rgba(5,5,14,0.82)'; ctx.fillRect(0, 0, D.width, D.height);
    Font.draw(ctx, 'PAUSE', D.width / 2, 8, 3, '#ffe56a', 'center', '#7a1c10');
    Font.draw(ctx, 'P' + (side + 1) + ' ' + (fi.char.name || ''), D.width / 2, 34, 2, side ? '#4a8aff' : '#ff4a3a', 'center', '#05050a');
    // 一覧
    const x = 8, y = 56, w = 176, rowH = 11;
    ctx.fillStyle = 'rgba(30,34,70,0.7)'; ctx.fillRect(x, y - 4, w, list.length * rowH + 8);
    list.forEach(function (it, i) {
      const yy = y + i * rowH, on = it === sel;
      if (on) { ctx.fillStyle = 'rgba(255,229,106,0.25)'; ctx.fillRect(x + 1, yy - 2, w - 2, rowH); }
      Font.draw(ctx, it.move.label || it.name.toUpperCase(), x + 5, yy, 1, on ? '#ffffff' : '#a8b0d8', 'left', null);
      drawCommand(ctx, it.move, x + w - 5, yy, on ? '#ffe56a' : '#9aa6d8');
    });
    // 動きの再生(技の時間どおりに、終わったら少し止めて繰り返す)
    const ax = 290, ay = 150;
    ctx.fillStyle = 'rgba(30,34,70,0.7)'; ctx.fillRect(196, 52, 180, 130);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(200, ay + 1, 172, 1);
    let name = m.pose || sel.name, frame = 0, previewAnim = null;
    if (m.throw || m.hitFrame !== undefined) {
      const at = m.poseAt || [0, m.hitFrame, m.hitFrame + 10], total = at[2] + 18, t = scene.pauseT % (total + 20);
      at.forEach(function (st, i) { if (t >= st) frame = i; });
    } else {
      const from = m.hitFrom !== undefined ? m.hitFrom : m.startup;
      const total = from + (m.active || 0) + (m.recovery || (m.launch ? 14 : 0)), t = Math.min(scene.pauseT % (total + 24), total);
      const xx = t < from ? t / Math.max(1, from) : 1;
      frame = xx * xx;
      if (t >= from + (m.active || 0)) {
        const r = (t - from - (m.active || 0)) / Math.max(1, m.recovery || (m.launch ? 14 : 1)), e = Math.min(1, r * 1.5);
        frame = 1 + e * e * (3 - 2 * e);
      }
      if (m.poseSeq) {                                  // 連続蹴りなど、途中でポーズが変わる技
        let seg = 0;
        m.poseSeq.forEach(function (e, i) { if (t >= e[0]) seg = i; });
        name = m.poseSeq[seg][1];
        if (m.poseSeq[seg][2] !== undefined) frame = m.poseSeq[seg][2];
        else if (seg > 0 && t < from + (m.active || 0)) frame = Math.min(1, (t - m.poseSeq[seg][0] + 1) / 3);
      }
      previewAnim = m.anim ? Game.Logic.Fighter.animAt(m, t) : null;
    }
    const img = S.get(name, frame, fi.palette, fi.char.sprite), k = 1.5 * (fi.char.scale || 1);
    const ox = img.originX !== undefined ? img.originX : S.originX, oy = img.originY !== undefined ? img.originY : S.originY;
    ctx.save();
    ctx.translate(ax, ay);                              // 足元を原点に
    if (previewAnim) {                                  // 体の回転・向きの回し(技の anim)
      ctx.translate(0, -previewAnim.pivot * k);
      ctx.rotate(previewAnim.rot); ctx.scale(previewAnim.sx, 1);
      ctx.translate(0, previewAnim.pivot * k);
    }
    ctx.drawImage(img, -ox / RES * k, -oy / RES * k, img.width / RES * k, img.height / RES * k);
    ctx.restore();
    // 数値
    const st = [];
    // 弱・強で変わる必殺技(超必殺技・投げ・回復技は除く)は、ダメージと硬直を「弱/強」の形で、2行目に出す
    const sp = Game.Config.combat.specialPower;
    const lh = !!sp && fi.char.specials.indexOf(sel.name) >= 0 && !m.cost && !m.throw && !m.gain;
    if (!lh) {
      if (m.damage !== undefined) st.push('DMG ' + m.damage);
      else if (m.projectile) st.push('DMG ' + m.projectile.damage);
    }
    if (m.startup !== undefined) st.push('START ' + m.startup);
    if (m.active) st.push('ACTIVE ' + m.active);
    if (m.recovery && !lh) st.push('RECOVER ' + m.recovery);
    if (m.cost) st.push('GAUGE ' + m.cost);
    if (m.gain) {                                                  // 回復・ゲージ増加の技
      if (m.gain.health) st.push('HEAL +' + m.gain.health);
      if (m.gain.meter) st.push('GAUGE +' + m.gain.meter);
    }
    Font.draw(ctx, st.join('  '), 286, 164, 1, '#c8d0f0', 'center', null);
    if (lh) {
      const base = m.damage !== undefined ? m.damage : (m.projectile ? m.projectile.damage : undefined);
      const lhv = function (v, k) { return Math.max(1, Math.round(v * sp.light[k])) + '/' + Math.max(1, Math.round(v * sp.heavy[k])); };
      const two = [];
      if (base !== undefined) two.push('DMG ' + lhv(base, 'damage'));
      if (m.recovery) two.push('RECOVER ' + lhv(m.recovery, 'recovery'));
      if (m.landRecovery) two.push('LAND ' + lhv(m.landRecovery, 'recovery'));
      if (two.length) Font.draw(ctx, 'L/H  ' + two.join('  '), 286, 172, 1, '#ffe56a', 'center', null);
    }
    Font.draw(ctx, 'UP DOWN: MOVE   LEFT RIGHT: PLAYER   ENTER: RESUME', D.width / 2, 192, 1, '#9fb0e8', 'center', '#05050a');
    Font.draw(ctx, 'KICK: BACK TO TITLE', D.width / 2, 203, 1, '#7a86b8', 'center', '#05050a');
    if (scene.pauseConfirm) {                                   // タイトルへ戻る確認(パンチ = はい / キック・ENTER = いいえ)
      const bw = 200, bh = 58, bx = (D.width - bw) / 2, by = 76;
      ctx.fillStyle = 'rgba(5,5,14,0.9)'; ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#ffe56a'; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      Font.draw(ctx, 'BACK TO TITLE?', D.width / 2, by + 9, 2, '#ffffff', 'center', '#7a1c10');
      Font.draw(ctx, 'THIS MATCH WILL END', D.width / 2, by + 28, 1, '#c8d0f0', 'center', null);
      Font.draw(ctx, 'PUNCH: YES    KICK / ENTER: NO', D.width / 2, by + 42, 1, '#ffe56a', 'center', null);
    }
  }

  function draw(ctx, scene) {
    const D = Game.Config.display;
    const g = D.gauge;
    const Font = Game.Render.Font;
    const max = Game.Config.game.fighter.maxHealth;
    const R = Game.Config.game.round;
    const f = scene.fighters;
    const cx = D.width / 2;

    if (scene.train) { drawTrain(ctx, scene); }
    bar(ctx, g.margin, g.top, g.width, g.height, f[0].health / max, trail[0], false);
    bar(ctx, D.width - g.margin - g.width, g.top, g.width, g.height, f[1].health / max, trail[1], true);
    Font.draw(ctx, 'P1', g.margin, g.top + g.height + 5, 1, '#e6e6f2', 'left', '#05050a');
    Font.draw(ctx, 'P2', D.width - g.margin, g.top + g.height + 5, 1, '#e6e6f2', 'right', '#05050a');
    if (!scene.train) { timer(ctx, scene); pips(ctx, scene); }
    meterBar(ctx, f[0], false);
    meterBar(ctx, f[1], true);

    if (scene.combo) {                     // コンボ表示(攻撃した側の画面端に出す)
      const c = scene.combo, left = c.owner === 0;
      const x = left ? 12 : D.width - 12, al = left ? 'left' : 'right';
      Font.draw(ctx, c.hits + ' HITS', x, 62, 3, '#ffe56a', al, '#7a1c10');
      Font.draw(ctx, 'DMG ' + c.damage, x, 84, 1, '#ffffff', al, '#05050a');
    }

    if (scene.flash) superFlash(ctx, scene);

    if (scene.phase === 'intro') {
      if (scene.phaseFrame < R.roundCallFrames) {
        Font.draw(ctx, 'ROUND ' + scene.roundNo, cx, 66, 5, '#ffffff', 'center', '#1c2a6a');
      } else {
        Font.draw(ctx, 'FIGHT!', cx, 62, 8, '#ffe56a', 'center', '#7a1c10');
      }
    } else if (scene.phase === 'ko') {
      Font.draw(ctx, scene.reason === 'time' ? 'TIME UP' : 'KO!', cx, 56, scene.reason === 'time' ? 6 : 8,
        '#ffe56a', 'center', '#7a1c10');
      if (scene.phaseFrame > 40) {
        const text = scene.winner < 0 ? 'DRAW' : 'P' + (scene.winner + 1) + ' WIN';
        Font.draw(ctx, text, cx, 108, 3, '#ffffff', 'center', '#05050a');
      }
    } else if (scene.phase === 'result') {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, D.width, D.height);
      const text = scene.matchWinner < 0 ? 'DRAW' : 'P' + (scene.matchWinner + 1) + ' WIN';
      Font.draw(ctx, text, cx, 48, 7, '#ffe56a', 'center', '#7a1c10');
      Font.draw(ctx, scene.wins[0] + ' - ' + scene.wins[1], cx, 92, 3, '#ffffff', 'center', '#05050a');
      if (scene.phaseFrame > R.resultLockFrames) {
        menu(ctx, scene.menuItems, null, scene.menuIndex, 122, 2);
      }
    }
    if (scene.paused) drawPause(ctx, scene);
  }

  // ロゴ:押し出し(影を重ねる)+ 光の帯が横切る
  function logo(ctx, text, cx, y, scale, face, edge, deep, t, phase) {
    const Font = Game.Render.Font;
    const fam = 'BraveLogo';                                                                          // ロゴ用のフォント(なめらかな文字のとき)
    const deepEdge = ((Game.Config.display.font || {}).style === 'pixel') ? null : edge;            // なめらかな文字では、厚みにも縁取りを付ける
    for (let k = 4; k >= 1; k--) Font.draw(ctx, text, cx, y + k, scale, deep, 'center', deepEdge, fam);  // 厚み
    Font.draw(ctx, text, cx, y, scale, face, 'center', edge, fam);
    // 光の帯(ロゴの上だけ明るくする)
    const w = Font.measure(text, scale), left = cx - w / 2;
    const sx = left - 30 + ((t * 2 + phase) % (w + 120));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx, y - 4); ctx.lineTo(sx + 12, y - 4); ctx.lineTo(sx - 6, y + scale * 5 + 6); ctx.lineTo(sx - 18, y + scale * 5 + 6);
    ctx.clip();
    Font.draw(ctx, text, cx, y, scale, '#ffffff', 'center', null, fam);
    ctx.restore();
  }

  // タイトル画面(ストリートファイター2風:ロゴ → PRESS START → メニュー)
  function drawTitle(ctx, scene) {
    const D = Game.Config.display;
    const Font = Game.Render.Font;
    const cx = D.width / 2, t = scene.frame || 0;

    // 上は暗くしてロゴを読みやすく、下は文字のために少し暗くする
    const g = ctx.createLinearGradient(0, 0, 0, D.height);
    g.addColorStop(0, 'rgba(5,6,20,0.78)'); g.addColorStop(0.5, 'rgba(5,6,20,0.25)'); g.addColorStop(1, 'rgba(5,6,20,0.6)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, D.width, D.height);

    logo(ctx, 'BRAVE', cx, 18, 8, '#ffe56a', '#7a1c10', '#b0361c', t, 0);
    logo(ctx, 'FIGHTERS', cx, 64, 8, '#ffffff', '#1c2a6a', '#3a56b8', t, 60);

    if (scene.stage === 'press') {
      if (Math.floor(t / 30) % 2 === 0) {
        Font.draw(ctx, 'PRESS START BUTTON', cx, 144, 2, '#ffffff', 'center', '#05050a');
      }
      Font.draw(ctx, 'ENTER OR ANY BUTTON', cx, 166, 1, '#9a9ab4', 'center', '#05050a');
      Font.draw(ctx, 'PROTOTYPE VERSION', cx, D.height - 12, 1, '#6a6a88', 'center', '#05050a');
    } else if (scene.stage === 'level') {
      Font.draw(ctx, 'CPU LEVEL', cx, 122, 1, '#9a9ab4', 'center', '#05050a');
      menu(ctx, scene.levelItems().map(function (it) { return it.label; }), null, scene.levelIndex, 138, 2);
    } else {
      const items = scene.items();
      menu(ctx, items.map(function (it) { return it.label; }),
        items.map(function (it) { return it.enabled; }), scene.index, 126, 2);
      if (!items[0].enabled) {
        Font.draw(ctx, 'CPU SOON', cx, 170, 1, '#6a6a80', 'center', '#05050a');
      }
    }
  }

  Game.Render.UI = { reset: reset, update: update, draw: draw, drawTitle: drawTitle };
})();
