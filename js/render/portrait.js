// キャラクターの顔・上半身の絵(選択画面とVS画面で使う)。
// 専用の立ち絵があればその画像を使い、それ以外は対戦中の待機ポーズを切り出す。
(function () {
  'use strict';

  const images = new Map();

  function load(src) {
    return new Promise(function (resolve) {
      const image = new Image();
      image.onload = function () { images.set(src, image); resolve(); };
      image.onerror = function () { resolve(); };
      image.src = src;
    });
  }

  // 起動で待つのは lazy でない絵(NAKAGAWA)だけ。lazy:true の絵は、それが読み終わってから裏で読み込む(読み込めるまでは、対戦中の絵を切り出して描く)
  function preload() {
    const eager = new Set(), lazy = new Set();
    Object.values(Game.Data.Looks).forEach(function (look) {
      const pt = look.portrait;
      if (!pt) return;
      (pt.lazy ? lazy : eager).add(pt.image);
      if (pt.image2p) lazy.add(pt.image2p);                  // 2P色(同じキャラ同士のとき)は、いつもあとから読み込む
    });
    return Promise.all(Array.from(eager, load)).then(function () {
      lazy.forEach(function (src) { if (!eager.has(src)) load(src); });
    });
  }

  // 色(0:1P / 1:2P)に合う立ち絵の画像。2P色がまだ読み込めていない・ないときは1P色
  function imageOf(portrait, palette) {
    if (!portrait) return null;
    if (palette === 1 && portrait.image2p && images.has(portrait.image2p)) return images.get(portrait.image2p);
    return images.get(portrait.image) || null;
  }

  function drawPortrait(ctx, look, part, x, y, w, h, flip, palette) {
    const portrait = look && look.portrait;
    const image = imageOf(portrait, palette);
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
    if (drawPortrait(ctx, Game.Data.Looks[ch.sprite], 'bust', x, y, w, h, flip, palette)) return;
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

  // 画像 img の (cx,cy)=頭の中心、hh=頭の高さ(画像のドット)を、箱 (x,y,w,h) の中の決まった大きさ・位置に描く。箱の外は切る。
  //   dest = { H: 描く頭の高さ, cx, cy: 頭の中心の、箱の左上からの位置(いずれも箱と同じ単位) }。flip = 箱の中央で左右反転
  function headCrop(ctx, img, cx, cy, hh, x, y, w, h, smooth, dest, flip) {
    const k = dest.H / hh;                                         // 画像1ドット = 箱の何単位か
    let sw = w / k, sh = h / k, sx = cx - dest.cx / k, sy = cy - dest.cy / k;
    let dx = x, dy = y, dw = w, dh = h;
    if (sx < 0) { dx -= sx * k; dw += sx * k; sw += sx; sx = 0; }                // 画像の外にはみ出す分は描かない
    if (sy < 0) { dy -= sy * k; dh += sy * k; sh += sy; sy = 0; }
    if (sx + sw > img.width) { const o = sx + sw - img.width; sw -= o; dw -= o * k; }
    if (sy + sh > img.height) { const o = sy + sh - img.height; sh -= o; dh -= o * k; }
    if (sw <= 0 || sh <= 0) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (flip) { ctx.translate(x + w / 2, 0); ctx.scale(-1, 1); ctx.translate(-(x + w / 2), 0); }
    ctx.imageSmoothingEnabled = !!smooth;
    if (smooth) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    ctx.restore();
  }

  // 対戦中の絵(sprite)で、頭の位置と大きさ [中心x, 中心y, 頭の高さ](絵のドット)。Config.display.thumb.heads の値(ゲーム単位)から
  function spriteHead(ch, img) {
    const T = Game.Config.display.thumb || {};
    const R = res(), ox = img.originX !== undefined ? img.originX : img.width / 2, oy = img.originY !== undefined ? img.originY : img.height;
    let hd = T.heads && T.heads[img.spriteLook || ch.sprite];   // 画像が読めず代わりの絵で描いたときは、その絵の頭の位置
    if (!hd && img.face) hd = [img.face[0] / R, img.face[1] / R, img.face[2] / R / 1.3];   // シートの顔の位置(大きさは頭の約1.3倍)
    if (!hd) hd = T.default || [1.5, 44, 12];
    return [ox + hd[0] * R, oy - hd[1] * R, hd[2] * R];
  }

  // 上半身の基準:専用の立ち絵(portrait.bust と portrait.head の両方を持つ見た目。NAKAGAWA)を箱 (w,h) に描いたときの、
  //   頭の大きさと位置。ほかのキャラも、この大きさ・位置に頭を合わせて描く。基準がなければ null
  function bustRef(w, h) {
    const looks = Game.Data.Looks;
    for (const key in looks) {
      const pt = looks[key].portrait;
      if (!pt || !pt.bust || !pt.head) continue;
      const k = Math.min(w / pt.bust[2], h / pt.bust[3]), top = h - pt.bust[3] * k;
      return { H: pt.head[2] * k, cx: w / 2 + (pt.head[0] - (pt.bust[0] + pt.bust[2] / 2)) * k, cy: top + (pt.head[1] - pt.bust[1]) * k };
    }
    return null;
  }

  Game.Render.Portrait = {
    preload: preload,
    // 上半身:専用の立ち絵があればそれを、なければ対戦中の絵を、専用の立ち絵(NAKAGAWA)と同じ頭の大きさ・位置に合わせて描く
    //   flip = true で、画面の左を向くように描く(false = 右向き。対戦中の絵は右向き)。元の絵が左向きの立ち絵(portrait.faces = -1)は、
    //   向きを逆にして描くので、呼ぶ側は「向きたい方」だけを渡せばよい
    bust: function (ctx, id, palette, x, y, w, h, flip) {
      const ch = Game.Logic.Character.get(id), look = Game.Data.Looks[ch.sprite];
      if (drawPortrait(ctx, look, 'bust', x, y, w, h, !!flip !== !!(look && look.portrait && look.portrait.faces === -1), palette)) return;
      const ref = bustRef(w, h), img = ref && sprite(ch, palette);
      if (!ref || !img) { draw(ctx, id, palette, x, y, w, h, 0.62, flip); return; }
      const hs = spriteHead(ch, img);
      headCrop(ctx, img, hs[0], hs[1], hs[2], x, y, w, h, false, ref, flip);
    },
    // 顔:全キャラで頭の大きさ・位置がそろうように切り出す(位置と大きさは Config.display.thumb.heads)
    face: function (ctx, id, palette, x, y, w, h) {
      const ch = Game.Logic.Character.get(id), look = Game.Data.Looks[ch.sprite];
      const T = Game.Config.display.thumb || {};
      const dest = { H: h * (T.headFrac || 0.46), cx: w / 2, cy: h * (T.centerY !== undefined ? T.centerY : 0.4) };
      const pt = look && look.portrait, pimg = imageOf(pt, palette);
      if (pimg && pt.head) {                                         // 専用の立ち絵:画像のドットで指定した頭の位置
        headCrop(ctx, pimg, pt.head[0], pt.head[1], pt.head[2], x, y, w, h, true, dest, false);
        return;
      }
      if (drawPortrait(ctx, look, 'face', x, y, w, h, false, palette)) return;
      const img = sprite(ch, palette);
      if (!img) return;
      const hs = spriteHead(ch, img);
      headCrop(ctx, img, hs[0], hs[1], hs[2], x, y, w, h, false, dest, false);
    }
  };
})();
