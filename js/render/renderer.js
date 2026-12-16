// 描画。ゲームの状態を読んで画面に出すだけで、状態は変更しない。
// 座標はゲーム内の単位(width x height)で描き、pixelScale 倍の細かさのキャンバスに拡大して出す。
(function () {
  'use strict';

  let canvas, ctx, background, RES = 1, stageIds = [], stageIdx = 0, backgrounds = {};
  function stageBackground() {
    const id = stageIds[stageIdx];
    return backgrounds[id] || (backgrounds[id] = Game.Render.Background.buildStage(id));
  }

  function init(cv) {
    const D = Game.Config.display;
    RES = Math.max(1, Math.round(D.pixelScale || 1));
    canvas = cv;
    canvas.width = D.width * RES;
    canvas.height = D.height * RES;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    stageIds = Object.keys(D.stage.list || { night: {} });
    stageIdx = Math.max(0, stageIds.indexOf(D.stage.id));
    backgrounds = {};
    background = stageBackground();
    window.addEventListener('keydown', function (e) {       // B: ステージ切り替え
      if (e.code === 'KeyB' && !e.repeat) { stageIdx = (stageIdx + 1) % stageIds.length; background = stageBackground(); }
    });
    fit();
    window.addEventListener('resize', fit);
  }

  // 画面に収まる最大の「整数倍」で拡大する(にじみ防止)
  function fit() {
    const D = Game.Config.display;
    const cw = D.width * RES, ch = D.height * RES;
    const full = !!(Game.Core.Fullscreen && Game.Core.Fullscreen.active());       // 全画面:余白もパネルもなし。倍率の上限もなし
    const maxW = document.documentElement.clientWidth - (full ? 0 : 40);
    const maxH = window.innerHeight - (full ? 0 : 90);
    // ウィンドウに収まる最大の倍率(細かい描画なので、小数の倍率でもきれいに見える)
    let scale = Math.min(full ? Infinity : D.maxScale, maxW / cw, maxH / ch);
    // 整数倍にできるときは整数倍(にじみ・ゆがみが出ない)。それ以外はなめらかに縮小する
    const whole = Math.floor(scale);
    if (whole >= 1 && scale - whole < 0.15) scale = whole;
    scale = Math.max(0.25, scale);
    canvas.style.width = Math.round(cw * scale) + 'px';
    canvas.style.height = Math.round(ch * scale) + 'px';
    canvas.style.imageRendering = (scale >= 1 && scale === Math.floor(scale)) ? 'pixelated' : 'auto';
  }

  // キャラの絵を 1 枚描く(本体と残像で共通)。anim があれば、体の中心を軸に回す(宙返り・前転・旋風脚)
  function drawBody(x, y, facing, cs, pose, anim, palette, sprite) {
    const S = Game.Data.Sprites;
    const img = S.get(pose.name, pose.frame, palette, sprite);
    ctx.save();
    ctx.translate(Math.round(x * RES) / RES, Math.round(y * RES) / RES);
    if (facing < 0) ctx.scale(-1, 1);       // 左向きは反転
    if (cs !== 1) ctx.scale(cs, cs);          // 足元を中心に拡大・縮小
    if (anim) {
      ctx.translate(0, -anim.pivot);
      ctx.rotate(anim.rot);
      ctx.scale(anim.sx, 1);
      ctx.translate(0, anim.pivot);
    }
    const ox = img.originX !== undefined ? img.originX : S.originX;       // 画像の見た目は、コマごとに足元の位置が違う
    const oy = img.originY !== undefined ? img.originY : S.originY;
    ctx.drawImage(img, -ox / RES, -oy / RES, img.width / RES, img.height / RES);
    ctx.restore();
  }

  function drawFighter(f) {
    const S = Game.Data.Sprites;
    const D = Game.Config.display;
    // 細かい1マス(1/RES)の単位にそろえて置く
    const px = Math.round(f.x * RES) / RES, py = Math.round(f.y * RES) / RES;

    // 影:高く跳ぶほど小さくなる
    const air = D.floorY - f.y;
    const cs = f.char.scale || 1;                                                                     // キャラの大きさの倍率(1=そのまま。当たり判定も同じ倍率)
    const sw = Math.max(10, 24 - Math.floor(air / 6)) * cs;
    disc(Math.round(f.x * RES) / RES, D.floorY + 0.5, sw / 2, 1.6, 'rgba(0,0,0,0.35)');

    // 技の残像(蹴りの軌跡)を、本体の後ろに薄く重ねる
    const Fx = Game.Render.MoveFx, gh = Fx ? Fx.ghostsOf(f.index) : [];
    gh.forEach(function (g, i) {
      ctx.globalAlpha = 0.16 + 0.26 * (i + 1) / gh.length;
      drawBody(g.x, g.y, g.facing, g.cs, g.pose, g.anim, g.palette, g.sprite);
    });
    ctx.globalAlpha = 1;
    drawBody(f.x, f.y, f.facing, cs, f.pose(), f.motionAnim(), f.palette, f.char.sprite);

    // 気絶:頭の上を星が回る
    if (f.state === 'dizzy') {
      const t = Date.now() / 90;
      for (let k = 0; k < 3; k++) {
        const a = t + k * 2.094;
        const sx = Math.round((f.x + Math.cos(a) * 10) * RES) / RES;
        const sy = Math.round((f.y - 56 + Math.sin(a) * 3) * RES) / RES;
        ctx.fillStyle = '#05050a';
        ctx.fillRect(sx - 3.5, sy - 1, 7, 2); ctx.fillRect(sx - 1, sy - 3.5, 2, 7);
        ctx.fillStyle = '#ffe56a';
        ctx.fillRect(sx - 3, sy - 0.5, 6, 1); ctx.fillRect(sx - 0.5, sy - 3, 1, 6);
      }
    }

    // ため完了の合図:頭の上に小さな印(ため技ごとに色が違う)
    if (f.chargeReady && f.chargeReady.length && Math.floor(Date.now() / 120) % 3 !== 2) {
      f.chargeReady.forEach(function (name, i) {
        const cx = Math.round(f.x) - (f.chargeReady.length - 1) * 3 + i * 6;
        const cy = Math.round(f.y) - f.height - 8;
        ctx.fillStyle = '#05050a';
        ctx.fillRect(cx - 3, cy - 1, 6, 5);
        ctx.fillStyle = name === 'flashkick' ? '#ff9a4a' : '#ffe56a';
        ctx.fillRect(cx - 2, cy, 4, 3);
      });
    }
  }

  // 楕円を1マスずつ塗る(ドットの細かさにそろえる)
  function disc(cx, cy, rx, ry, color) {
    const step = 1 / RES;
    ctx.fillStyle = color;
    for (let dy = -ry; dy < ry; dy += step) {
      const t = (dy + step / 2) / ry;
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)) * RES) / RES;
      ctx.fillRect(cx - hw, cy + dy, hw * 2, step);
    }
  }

  // 飛び道具:青い気の玉と、後ろへ伸びる尾
  // 書類(紙)・カバンの飛び道具
  function drawThrown(p, cx, cy) {
    const s = p.def.big ? 2.1 : 1;
    const rect = function (x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x * RES) / RES, Math.round(y * RES) / RES, Math.round(w * RES) / RES, Math.round(h * RES) / RES); };
    if (p.def.look === 'case') {
      const bob = Math.floor(p.age / 4) % 2 ? 0.5 : 0;
      rect(cx - 9, cy - 6 + bob, 18, 12, '#1a1a1a');
      rect(cx - 8, cy - 5 + bob, 16, 10, '#6b4a2a');
      rect(cx - 8, cy - 5 + bob, 16, 3, '#8a6238');
      rect(cx - 3, cy - 9 + bob, 6, 3, '#1a1a1a');
      rect(cx - 2, cy - 8 + bob, 4, 1.5, '#6b4a2a');
      rect(cx - 1, cy - 1 + bob, 2, 2.5, '#e8c24a');
      return;
    }
    if (p.def.look === 'ring') {                                  // 回転する金の輪
      const sq = 1.2 + Math.abs(Math.cos(p.age * 0.35)) * 6.8;
      disc(cx - p.dir * 5, cy, 4.2, 4.2 * 0.7, '#b8601a');
      disc(cx, cy, sq, 7.4, '#1a1a1a');
      disc(cx, cy, Math.max(0.8, sq - 0.9), 6.5, '#f0c24a');
      if (sq > 4) { disc(cx, cy, sq - 2.4, 4.6, '#1a1a1a'); disc(cx, cy, Math.max(0.5, sq - 3.2), 3.8, '#b8601a'); }
      return;
    }
    // paper: 紙が何枚か、向きをくるくる変えながら飛ぶ
    const n = p.def.big ? 7 : 3;
    for (let i = 0; i < n; i++) {
      const ph = (p.age + i * 5) % 12;
      const w = ph < 6 ? 8 - ph : ph - 4, h = 10 - Math.abs(ph - 6) * 0.3;
      const ox = -p.dir * i * 4.5 * s * (p.def.big ? 1.2 : 1) + (i % 2 ? 0 : 1), oy = Math.sin((p.age + i * 3) * 0.5) * 3 * s + (i - n / 2) * (p.def.big ? 4 : 2);
      const x = cx + ox - (w * s) / 2, y = cy + oy - (h * s) / 2 * 0.8;
      rect(x - 0.5, y - 0.5, w * s + 1, h * s * 0.8 + 1, '#1a1f2e');
      rect(x, y, w * s, h * s * 0.8, '#f4f6fb');
      if (w > 4) { rect(x + 1, y + 1.5 * s, (w - 2) * s, 0.7, '#8892a8'); rect(x + 1, y + 3.5 * s, (w - 3) * s, 0.7, '#8892a8'); }
    }
  }

  // ---- キャラごとの飛び道具の見た目(projectile.look)。cx,cy=中心、s=大きさの倍率(超必殺技は 2.1)、dir=向き(1:右) ----
  //   どれも、細かい1マスにそろえた塗りつぶし(rect / disc)だけで描く
  const rectAt = function (x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x * RES) / RES, Math.round(y * RES) / RES, Math.round(w * RES) / RES, Math.round(h * RES) / RES); };
  // 前向きを+x とした位置・幅で、向きに応じて左右を入れ替えて塗る
  const fwdRect = function (p, cx, x, y, w, h, c) { rectAt(p.dir > 0 ? cx + x : cx - x - w, y, w, h, c); };
  const LOOKS = {
    // 名刺:白い小さなカード。青いロゴと文字の線。超必殺技では、何枚も舞う
    card: function (p, cx, cy, s) {
      const n = p.def.big ? 6 : 2;
      for (let i = n - 1; i >= 0; i--) {
        const ph = (p.age + i * 4) % 10, tilt = Math.abs(ph - 5) * 0.25;
        const w = 12 * (p.def.big ? 1.6 : 1), h = (7.4 - tilt) * (p.def.big ? 1.6 : 1);
        const x = cx - p.dir * i * 5.5 * (p.def.big ? 1.5 : 1) - w / 2, y = cy + Math.sin((p.age + i * 3) * 0.45) * 2.4 * s - h / 2 + (i - n / 2) * (p.def.big ? 3.6 : 0.8);
        rectAt(x - 0.5, y - 0.5, w + 1, h + 1, '#1a1f2e');
        rectAt(x, y, w, h, '#fbf6ea');
        rectAt(x + 1, y + 1, 3, Math.max(1, h - 2), '#2a6fd0');
        rectAt(x + 5, y + 1.4, w - 6.2, 0.8, '#8892a8');
        if (h > 5) rectAt(x + 5, y + 3.2, w - 7.5, 0.8, '#8892a8');
      }
    },
    // コイン:金色の硬貨が回りながら飛ぶ。超必殺技では巨大
    coin: function (p, cx, cy, s) {
      const sq = (1 + Math.abs(Math.cos(p.age * 0.38)) * 5.4) * (p.def.big ? 1.9 : 1), r = 6.6 * (p.def.big ? 1.9 : 1);
      disc(cx - p.dir * 6 * s, cy, 3.2 * s, 2.2 * s, '#b8861a');
      disc(cx, cy, sq + 0.7, r + 0.7, '#1a1a1a');
      disc(cx, cy, sq, r, '#f4c430');
      if (sq > 2.5) { disc(cx, cy, sq * 0.62, r * 0.7, '#c99a1c'); disc(cx - sq * 0.25, cy - r * 0.25, sq * 0.22, r * 0.2, '#fff2a8'); }
    },
    // ぬいぐるみ:ピンクのクマが、くるくる回りながら山なりに飛ぶ
    plush: function (p, cx, cy, s) {
      const up = Math.floor(p.age / 5) % 2 === 0, k = up ? 1 : -1;
      disc(cx - 4.6, cy - 5 * k, 3.1, 3.1, '#1a1a1a'); disc(cx + 4.6, cy - 5 * k, 3.1, 3.1, '#1a1a1a');
      disc(cx, cy, 7.3, 7.0, '#1a1a1a');
      disc(cx - 4.6, cy - 5 * k, 2.2, 2.2, '#e8a888'); disc(cx + 4.6, cy - 5 * k, 2.2, 2.2, '#e8a888');
      disc(cx, cy, 6.4, 6.1, '#b8864f');
      disc(cx, cy + 1.7 * k, 3.1, 2.4, '#f1d8b4');
      rectAt(cx - 3.2, cy - 1.4 * k - 0.6, 1.4, 1.4, '#1a1a1a'); rectAt(cx + 1.8, cy - 1.4 * k - 0.6, 1.4, 1.4, '#1a1a1a');
      rectAt(cx - 0.7, cy + 1.2 * k - 0.4, 1.4, 1, '#5a3418');
      rectAt(cx - 2.2, cy + 5.2 * k - 0.8, 4.4, 1.8, '#ff6fa0');                       // リボン
    },
    // 煙:灰色のもくもくが、広がりながら漂う
    smoke: function (p, cx, cy, s) {
      const grow = Math.min(p.age, 70) * 0.09;
      for (let i = 3; i >= 0; i--) {
        const r = 4.2 + i * 1.1 + grow, ox = -p.dir * i * 5.2, oy = Math.sin((p.age + i * 9) * 0.12) * 2.6 - i * 0.6;
        disc(cx + ox, cy + oy, r + 0.7, r * 0.82 + 0.7, '#5a5f70');
        disc(cx + ox, cy + oy, r, r * 0.82, i % 2 ? '#c4c9d6' : '#dfe3ec');
      }
    },
    // パケット:水色の四角が3つ、つながって飛ぶ
    packet: function (p, cx, cy, s) {
      const n = p.def.big ? 5 : 3, sz = p.def.big ? 1.9 : 1;
      for (let i = 0; i < n; i++) {
        const w = (6.2 - i * (p.def.big ? 0.6 : 1.2)) * sz, ox = -p.dir * i * 6.4 * sz;
        const oy = (p.def.big ? Math.sin((p.age + i * 6) * 0.3) * 4 : 0);
        rectAt(cx + ox - w / 2 - 0.7, cy + oy - w / 2 - 0.7, w + 1.4, w + 1.4, '#0b3a4a');
        rectAt(cx + ox - w / 2, cy + oy - w / 2, w, w, i % 2 ? '#2fd0e8' : '#7af4ff');
        rectAt(cx + ox - w / 4, cy + oy - w / 4, w / 2, w / 2, '#e6fdff');
      }
    },
    // 雪玉:白い玉。超必殺技(雪崩)では、大小の雪の塊がなだれ込む
    snow: function (p, cx, cy, s) {
      const balls = p.def.big ? [[0, 0, 7.2], [-9, -6, 5], [-11, 5, 5.6], [-20, -2, 4.4], [-24, 7, 4], [-4, 10, 4.4], [-16, -11, 3.6]] : [[0, 0, 5.2], [-5.5, 2, 2.4]];
      balls.forEach(function (b, i) {
        const wob = Math.sin((p.age + i * 5) * 0.4) * 1.1, r = b[2];
        const x = cx + p.dir * b[0], y = cy + b[1] + wob;
        disc(x, y, r + 0.7, r + 0.7, '#4a5c78'); disc(x, y, r, r, '#bcd0ea'); disc(x - r * 0.18, y - r * 0.22, r * 0.78, r * 0.78, '#f4f8ff');
      });
    },
    // フライパン:くるくる回りながら山なりに飛ぶ
    pan: function (p, cx, cy, s) {
      const a = p.age * 0.34 * (p.dir > 0 ? 1 : -1);
      for (let k = 3; k <= 11; k++) rectAt(cx + Math.cos(a) * k - 1, cy + Math.sin(a) * k - 1, 2.2, 2.2, k < 5 ? '#5a3a1a' : '#7a4a22');
      disc(cx, cy, 6.2, 6.2, '#1a1a1a'); disc(cx, cy, 5.3, 5.3, '#3a3a44'); disc(cx - 1, cy - 1, 3.4, 3.4, '#6a6a78');
    },
    // 声:前へ広がる黄色い音の波(「)))」の形)
    voice: function (p, cx, cy, s) {
      for (let i = 0; i < 3; i++) {
        const R = 8.5 + i * 3.6 + Math.sin(p.age * 0.35 + i) * 0.8;
        for (let j = -4; j <= 4; j++) {
          const y = cy + j * 3.1, bow = (j * j) * 0.30;
          fwdRect(p, cx - 6, i * 5.2 - bow + 3, y - 1.6, 1.6, 3.2, i === 0 ? '#fff6b0' : (i === 1 ? '#ffe56a' : '#f0b83a'));
        }
      }
    },
    // ダジャレ:笑い声の吹き出し(「HA」「HO」と入れ替わる)
    pun: function (p, cx, cy, s) {
      const sh = Math.floor(p.age / 4) % 2 ? 0.6 : 0, x = cx - 8, y = cy - 6 + sh;
      rectAt(x - 1, y - 1, 18, 12, '#1a1f2e'); rectAt(x, y, 16, 10, '#ffffff');
      fwdRect(p, cx, -10, y + 9, 3, 4, '#1a1f2e'); fwdRect(p, cx, -9, y + 8, 2, 3, '#ffffff');       // 吹き出しのしっぽ(後ろ側)
      Game.Render.Font.draw(ctx, Math.floor(p.age / 8) % 2 ? 'HO' : 'HA', cx, y + 2.5, 1, '#d02a2a', 'center', null);
    },
    // コード:黒い画面に緑の文字行
    code: function (p, cx, cy, s) {
      const x = cx - 8, y = cy - 6;
      rectAt(x - 1, y - 1, 18, 14, '#05150c'); rectAt(x, y, 16, 12, '#0c2a18'); rectAt(x, y, 16, 2, '#2a8a4a');
      const lines = [9, 12, 6, 10];
      for (let i = 0; i < 3; i++) rectAt(x + 1.5 + (i === 1 ? 2 : 0), y + 3.2 + i * 2.8, lines[(i + Math.floor(p.age / 6)) % 4], 1.1, '#46f08a');
      if (Math.floor(p.age / 5) % 2) rectAt(x + 12.5, y + 9.4, 2, 1.6, '#d6ffe4');
    },
    // 決裁印:赤い丸い印鑑。超必殺技では巨大で、小さな印が尾を引く
    stamp: function (p, cx, cy, s) {
      const k = p.def.big ? 2 : 1;
      if (p.def.big) for (let i = 1; i <= 3; i++) {
        const r = 5 * k - i * 1.4; disc(cx - p.dir * i * 12, cy + Math.sin((p.age + i * 6) * 0.3) * 3, r + 0.5, r + 0.5, '#5a0c0c'); disc(cx - p.dir * i * 12, cy + Math.sin((p.age + i * 6) * 0.3) * 3, r, r, '#e0352f');
      }
      const wob = Math.sin(p.age * 0.3) * 0.8;
      disc(cx, cy + wob, 7 * k + 0.7, 7 * k + 0.7, '#4a0808'); disc(cx, cy + wob, 7 * k, 7 * k, '#e0352f'); disc(cx, cy + wob, 5.4 * k, 5.4 * k, '#a81c1c'); disc(cx, cy + wob, 4.6 * k, 4.6 * k, '#e0352f');
      Game.Render.Font.draw(ctx, 'OK', cx, cy + wob - 2.5 * k, k, '#fbe3e0', 'center', null);                      // 印面の文字(承認)
    },
    // 赤ペン:赤いインクの線が、斜めに走る
    pen: function (p, cx, cy, s) {
      for (let k = 0; k < 7; k++) {
        const x = -k * 2.6, y = Math.round(k * 0.5);
        fwdRect(p, cx, x - 2, cy + y - 1.4 - 2, 5, 2.4, k === 0 ? '#ffffff' : (k < 3 ? '#ff4a3a' : '#c01c14'));
      }
      fwdRect(p, cx, 2, cy + 1.2, 1.4, 1.4, '#ff4a3a'); fwdRect(p, cx, -3, cy + 4.6, 1.2, 1.2, '#c01c14');         // インクのしずく
    },
    // 盾の衝撃波(スパルタ):青銅色の大きな盾が、前へ押し出されていく。後ろに衝撃の線
    shield: function (p, cx, cy, s) {
      const h = 15, w = 7, wob = Math.floor(p.age / 2) % 2 ? 0.5 : 0;
      for (let i = 1; i <= 3; i++) fwdRect(p, cx, -w - i * 5, cy - 7 + i * 4.2 - wob, 7 - i, 0.9, i === 1 ? '#f4e3a4' : '#c7a85a');   // 衝撃の線
      fwdRect(p, cx, -w, cy - h / 2 - 1 + wob, w * 2 - 1, h + 2, '#2a1c08');
      fwdRect(p, cx, -w + 1, cy - h / 2 + wob, w * 2 - 3, h, '#b8862a');
      fwdRect(p, cx, -w + 1, cy - h / 2 + wob, 2.4, h, '#7a5412');                                // 縁の影
      fwdRect(p, cx, 0, cy - h / 2 + wob, w - 2, h, '#e0b44a');                                  // 前の面
      disc(cx + p.dir * 1.2, cy + wob, 3.2, 3.2, '#2a1c08'); disc(cx + p.dir * 1.2, cy + wob, 2.4, 2.4, '#c43a2a');   // 赤い紋章
      fwdRect(p, cx, 0.4, cy - 0.6 + wob, 2.4, 1.2, '#fff2a8');
    },
    // 氷柱(アイゼン):地面から次々に生える氷のとげ。先頭ほど大きい
    icespike: function (p, cx, cy, s) {
      const fl = Game.Config.display.floorY;
      for (let i = 0; i < 5; i++) {
        const ox = -p.dir * i * 9, grow = Math.min(1, Math.max(0, (p.age - 0) / 6 - i * 0.12 + 0.35)), hh = (19 - i * 3) * grow;
        if (hh <= 0.6) continue;
        const x = cx + ox, wbase = 4.2 - i * 0.5;
        ctx.fillStyle = '#1b3a5a';
        ctx.beginPath(); ctx.moveTo(Math.round((x - wbase - 0.7) * RES) / RES, fl); ctx.lineTo(Math.round(x * RES) / RES, Math.round((fl - hh - 0.7) * RES) / RES); ctx.lineTo(Math.round((x + wbase + 0.7) * RES) / RES, fl); ctx.closePath(); ctx.fill();
        ctx.fillStyle = i % 2 ? '#7cc4f0' : '#a8e0ff';
        ctx.beginPath(); ctx.moveTo(Math.round((x - wbase) * RES) / RES, fl); ctx.lineTo(Math.round(x * RES) / RES, Math.round((fl - hh) * RES) / RES); ctx.lineTo(Math.round((x + wbase) * RES) / RES, fl); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(Math.round((x - wbase * 0.5) * RES) / RES, fl); ctx.lineTo(Math.round(x * RES) / RES, Math.round((fl - hh) * RES) / RES); ctx.lineTo(Math.round((x - wbase * 0.1) * RES) / RES, fl); ctx.closePath(); ctx.fill();
      }
    },
    // キッチンカー:白いバンが、屋根の縞のひさしをつけて走る
    truck: function (p, cx, cy, s) {
      const bob = Math.floor(p.age / 3) % 2 ? 0.6 : 0;
      for (let i = 1; i <= 3; i++) disc(cx - p.dir * (26 + i * 7), cy + 10 - i * 1.6 + bob, 3 + i * 1.1, 2.6 + i * 0.9, i % 2 ? '#c4c9d6' : '#9aa0b0');     // 排気の煙
      fwdRect(p, cx, -22, cy - 14 + bob, 44, 26, '#1a1f2e');
      fwdRect(p, cx, -21, cy - 13 + bob, 42, 23, '#f6f8fc');                       // 車体
      fwdRect(p, cx, 7, cy - 13 + bob, 14, 12, '#7ad0f0'); fwdRect(p, cx, 8, cy - 12 + bob, 12, 3, '#c8f0ff');   // 運転席の窓
      for (let i = 0; i < 6; i++) fwdRect(p, cx, -19 + i * 5, cy - 11 + bob, 5, 4, i % 2 ? '#ffffff' : '#e0352f'); // ひさし
      fwdRect(p, cx, -17, cy - 6 + bob, 20, 8, '#c8d0e0'); fwdRect(p, cx, -16, cy - 5 + bob, 18, 2, '#ffe56a');    // 注文の窓とメニュー
      fwdRect(p, cx, -21, cy + 7 + bob, 42, 3, '#e0352f');                          // 下の赤い帯
      [-12, 12].forEach(function (wx) { disc(cx + p.dir * wx, cy + 11 + bob, 5, 5, '#1a1a1a'); disc(cx + p.dir * wx, cy + 11 + bob, 2.2, 2.2, '#9aa0b0'); });
    }
  };

  function drawProjectile(p) {
    const cx = Math.round(p.x * RES) / RES, cy = Math.round(p.y * RES) / RES;
    if (p.def.look && LOOKS[p.def.look]) { LOOKS[p.def.look](p, cx, cy, p.def.big ? 2.1 : 1); return; }
    if (p.def.look) { drawThrown(p, cx, cy); return; }
    const pulse = (Math.floor(p.age / 3) % 2) * 0.6;
    const s = p.def.big ? 2.1 : 1;                  // 超必殺技の飛び道具は大きく
    const col = p.def.big ? ['#ff7a2a', '#ff5a1a', '#ffb347', '#fff2a8', '#ffffff'] : ['#3f6dff', '#2a4fd0', '#2f5fff', '#79c6ff', '#ffffff'];
    for (let k = 3; k >= 1; k--) {
      disc(cx - p.dir * k * 5 * s, cy, (5 - k * 0.9) * s, (4.4 - k * 0.9) * s, k === 1 ? col[0] : col[1]);
    }
    disc(cx, cy, (8 + pulse) * s, (6.4 + pulse * 0.6) * s, col[2]);
    disc(cx, cy, 6 * s, 4.9 * s, col[3]);
    disc(cx, cy, 3.4 * s, 2.9 * s, col[4]);
  }

  // デバッグ用:喰らい判定(青)と攻撃判定(赤)を描く
  function drawBoxes(f) {
    const C = Game.Logic.Combat;
    ctx.strokeStyle = f.vulnerable ? '#4aa8ff' : '#4a6a88';
    ctx.lineWidth = 0.5;
    C.hurtRects(f).forEach(function (hr) {
      ctx.strokeRect(Math.round(hr.x) + 0.25, Math.round(hr.y) + 0.25, hr.w - 0.5, hr.h - 0.5);
    });
    if (f.attackActive) {
      const ar = C.attackRect(f);
      ctx.fillStyle = 'rgba(255,60,60,0.55)';
      ctx.fillRect(Math.round(ar.x), Math.round(ar.y), ar.w, ar.h);
    }
  }

  // ステージを選ぶ(対戦の開始時に、1Pのキャラのステージへ切り替える)
  function setStage(id) {
    const i = stageIds.indexOf(id);
    if (i < 0) return;
    stageIdx = i; background = stageBackground();
  }
  // 指定したステージの背景(選択画面の予告などに使う)
  function backgroundOf(id) {
    return backgrounds[id] || (backgrounds[id] = Game.Render.Background.buildStage(id));
  }

  function draw(scene) {
    const D = Game.Config.display;
    if (scene.drawScreen) {                       // 選択画面・VS画面など、シーン自身が画面全体を描くもの
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, D.width, D.height);
      scene.drawScreen(ctx);
      return;
    }
    const off = Game.Render.Effects.offset();

    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, D.width, D.height);

    ctx.save();
    ctx.translate(off.x, off.y);
    let mid = D.width / 2;                       // 背景の視差は、戦っている2人の中間の位置に合わせる
    if (scene.fighters && scene.fighters.length === 2) mid = (scene.fighters[0].x + scene.fighters[1].x) / 2;
    background.draw(ctx, mid, performance.now());
    scene.fighters.forEach(drawFighter);
    const shots = Game.Logic.Projectile.list();
    shots.forEach(drawProjectile);
    if (Game.Render.MoveFx) Game.Render.MoveFx.draw(ctx);                       // 技の演出(粒・軌跡)
    if (Game.Core.Debug.showBoxes()) {
      scene.fighters.forEach(drawBoxes);
      shots.forEach(function (p) {
        const r = p.rect();
        ctx.fillStyle = 'rgba(255,60,60,0.45)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
      });
    }
    Game.Render.Effects.draw(ctx);
    ctx.restore();

    // 表示物は揺らさない
    if (scene.view === 'title') Game.Render.UI.drawTitle(ctx, scene);
    else Game.Render.UI.draw(ctx, scene);
  }

  Game.Render.Renderer = { init: init, fit: fit, draw: draw, setStage: setStage, backgroundOf: backgroundOf,
    stageId: function () { return stageIds[stageIdx]; } };   // いま選ばれているステージ(BGM を決めるのに使う)
})();
