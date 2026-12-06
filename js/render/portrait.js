// キャラクターの顔・上半身の絵(選択画面とVS画面で使う)。
// 専用の立ち絵があればその画像を使い、それ以外は対戦中の待機ポーズを切り出す。
(function () {
  'use strict';

  const images = new Map();

  function preload() {
    const sources = new Set(Object.values(Game.Data.Looks).flatMap(function (look) {
      return look.portrait ? [look.portrait.image] : [];
    }));
    return Promise.all(Array.from(sources, function (src) {
      return new Promise(function (resolve) {
        const image = new Image();
        image.onload = function () { images.set(src, image); resolve(); };
        image.onerror = function () { resolve(); };
        image.src = src;
      });
    }));
  }

  function drawPortrait(ctx, look, part, x, y, w, h, flip) {
    const portrait = look && look.portrait;
    const image = portrait && images.get(portrait.image);
    const crop = portrait && portrait[part];
    if (!image || !crop) return false;

    const [sx, sy, sw, sh] = crop;
    const scale = Math.min(w / sw, h / sh);
    const dw = sw * scale, dh = sh * scale;
    ctx.save();
    ctx.translate(x + w / 2, y + h - dh);
    if (flip) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, sx, sy, sw, sh, -dw / 2, 0, dw, dh);
    ctx.restore();
    return true;
  }

  function res() { return Math.max(1, Math.round(Game.Config.display.pixelScale || 1)); }

  // 対戦中の待機ポーズ。palette は 0:1P色 / 1:2P色。
  function sprite(ch, palette) {
    return Game.Data.Sprites.get('idle', 0, palette || 0, ch.sprite);
  }

  // 箱 (x,y,w,h) の中に、絵の上から frac(0〜1)の部分を収まるように描く(下端をそろえる)。flip で左右反転
  function draw(ctx, id, palette, x, y, w, h, frac, flip) {
    const ch = Game.Logic.Character.get(id);
    if (drawPortrait(ctx, Game.Data.Looks[ch.sprite], 'bust', x, y, w, h, flip)) return;
    const img = sprite(ch, palette);
    if (!img) return;
    if (img.face) {                                         // 顔の位置があるシート絵:頭から腰までを切り出して、箱いっぱいに描く
      const ox = img.originX, oy = img.originY, fs = img.face[2];
      const sw = fs * 3.0, shh = fs * 2.6;
      const sx = ox + img.face[0] + fs * 0.45 - sw / 2, sy = oy - img.face[1] - fs * 0.6;
      const k2 = Math.min(w / sw, h / shh), dw2 = sw * k2, dh2 = shh * k2;
      const dx2 = x + (w - dw2) / 2, dy2 = y + h - dh2;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (flip) { ctx.translate(dx2 + dw2 / 2, 0); ctx.scale(-1, 1); ctx.translate(-(dx2 + dw2 / 2), 0); }
      ctx.drawImage(img, sx, sy, sw, shh, dx2, dy2, dw2, dh2);
      ctx.restore();
      return;
    }
    const sh = Math.max(1, Math.round(img.height * frac));
    const k = Math.min(w / img.width, h / sh);            // 画像1ドットを何単位で描くか
    const dw = img.width * k, dh = sh * k;
    const dx = x + (w - dw) / 2, dy = y + h - dh;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flip) { ctx.translate(dx + dw / 2, 0); ctx.scale(-1, 1); ctx.translate(-(dx + dw / 2), 0); }
    ctx.drawImage(img, 0, 0, img.width, sh, dx, dy, dw, dh);
    ctx.restore();
  }

  // 画像 img の (cx,cy)=頭の中心、hh=頭の高さ(画像のドット)を、箱 (x,y,w,h) の中で決まった大きさ・位置に描く。箱の外は切る
  function headCrop(ctx, img, cx, cy, hh, x, y, w, h, smooth, T) {
    const k = h * (T.headFrac || 0.46) / hh;                      // 画像1ドット = 箱の何単位か
    let sw = w / k, sh = h / k, sx = cx - sw / 2, sy = cy - sh * (T.centerY !== undefined ? T.centerY : 0.4);
    let dx = x, dy = y, dw = w, dh = h;
    if (sx < 0) { dx -= sx * k; dw += sx * k; sw += sx; sx = 0; }                // 画像の外にはみ出す分は描かない
    if (sy < 0) { dy -= sy * k; dh += sy * k; sh += sy; sy = 0; }
    if (sx + sw > img.width) { const o = sx + sw - img.width; sw -= o; dw -= o * k; }
    if (sy + sh > img.height) { const o = sy + sh - img.height; sh -= o; dh -= o * k; }
    if (sw <= 0 || sh <= 0) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.imageSmoothingEnabled = !!smooth;
    if (smooth) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    ctx.restore();
  }

  Game.Render.Portrait = {
    preload: preload,
    bust: function (ctx, id, palette, x, y, w, h, flip) { draw(ctx, id, palette, x, y, w, h, 0.62, flip); },   // 上半身
    // 顔:全キャラで頭の大きさ・位置がそろうように切り出す(位置と大きさは Config.display.thumb.heads)
    face: function (ctx, id, palette, x, y, w, h) {
      const ch = Game.Logic.Character.get(id), look = Game.Data.Looks[ch.sprite];
      const T = Game.Config.display.thumb || {};
      const pt = look && look.portrait, pimg = pt && images.get(pt.image);
      if (pimg && pt.head) {                                         // 専用の立ち絵:画像のドットで指定した頭の位置
        headCrop(ctx, pimg, pt.head[0], pt.head[1], pt.head[2], x, y, w, h, true, T);
        return;
      }
      if (drawPortrait(ctx, look, 'face', x, y, w, h, false)) return;
      const img = sprite(ch, palette);
      if (!img) return;
      const R = res(), ox = img.originX !== undefined ? img.originX : img.width / 2, oy = img.originY !== undefined ? img.originY : img.height;
      let hd = T.heads && T.heads[img.spriteLook];
      if (!hd && img.face) hd = [img.face[0] / R, img.face[1] / R, img.face[2] / R / 1.3];   // シートの顔の位置(大きさは頭の約1.3倍)
      if (!hd) hd = T.default || [1.5, 44, 12];
      headCrop(ctx, img, ox + hd[0] * R, oy - hd[1] * R, hd[2] * R, x, y, w, h, false, T);
    }
  };
})();
