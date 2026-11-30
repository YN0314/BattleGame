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

  // シート絵:画素は読めない(file:// だと禁止される)ので、足元の位置からの目安で頭の辺りを拡大して切り出す
  function sheetFace(ctx, img, x, y, w, h) {
    const S = Game.Data.Sprites;
    const ox = img.originX !== undefined ? img.originX : img.width / 2, oy = img.originY !== undefined ? img.originY : img.height;
    let u, cw, chh, sx, sy;
    if (img.face) {                                               // シートに顔の位置があれば、その位置を中心に切り出す
      cw = img.face[2] * (w / h > 1 ? w / h : 1); chh = img.face[2] * (w / h < 1 ? h / w : 1);
      sx = ox + img.face[0] - cw / 2; sy = oy - img.face[1] - chh / 2;
    } else {
      u = img.height / 128;                                       // 1ドット(シートの素の大きさ128基準)
      cw = 44 * u * (w / h > 1 ? w / h : 1); chh = 44 * u * (w / h < 1 ? h / w : 1);
      sx = ox + 2 * u - cw / 2; sy = oy - 86 * u - chh / 2;       // 頭の中心は足元から約86ドット上
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, sx, sy, cw, chh, x, y, w, h);
    ctx.restore();
  }

  Game.Render.Portrait = {
    preload: preload,
    bust: function (ctx, id, palette, x, y, w, h, flip) { draw(ctx, id, palette, x, y, w, h, 0.62, flip); },   // 上半身
    // 顔:頭の関節の位置を中心に切り出す(絵の大きさや余白が違うキャラでも、顔が真ん中に来る)
    face: function (ctx, id, palette, x, y, w, h) {
      const ch = Game.Logic.Character.get(id), S = Game.Data.Sprites, look = Game.Data.Looks[ch.sprite];
      if (drawPortrait(ctx, look, 'face', x, y, w, h, false)) return;
      const img = sprite(ch, palette);
      if (!img) return;
      if (!look || look.style === 'sheet' || !S.joints) { sheetFace(ctx, img, x, y, w, h); return; }
      const R = res(), J = S.joints('idle', 0);
      const ox = img.originX !== undefined ? img.originX : S.originX, oy = img.originY !== undefined ? img.originY : S.originY;
      const cw = 26 * R, chh = 30 * R;                             // 切り出す大きさ(単位26×30)
      const sx = Math.round(ox + J.head[0] * R - cw / 2 + 1.5 * R), sy = Math.round(oy + J.head[1] * R - chh * 0.42);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.imageSmoothingEnabled = false;
      const k = Math.max(w / cw, h / chh);
      ctx.drawImage(img, sx, sy, cw, chh, x + (w - cw * k) / 2, y + (h - chh * k) / 2, cw * k, chh * k);
      ctx.restore();
    }
  };
})();
