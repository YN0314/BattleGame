// 画面の文字。既定(display.font.style = 'smooth')は、埋め込みのフォント(render/fontData.js)で細かく描く。
// 'pixel' にすると、もとの3x5ドットの文字(英大文字・数字・一部の記号のみ)で描く。どちらも文字の並ぶ幅・高さは同じ。
// 日本語(ひらがな・カタカナ・漢字など、この表にない全角の文字)だけは、ブラウザの日本語フォントで描く(技の名前など)。
(function () {
  'use strict';

  const G = {
    A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'],
    C: ['.##', '#..', '#..', '#..', '.##'], D: ['##.', '#.#', '#.#', '#.#', '##.'],
    E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
    G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'],
    I: ['###', '.#.', '.#.', '.#.', '###'], J: ['..#', '..#', '..#', '#.#', '.#.'],
    K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
    M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'],
    O: ['.#.', '#.#', '#.#', '#.#', '.#.'], P: ['##.', '#.#', '##.', '#..', '#..'],
    Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
    S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
    U: ['#.#', '#.#', '#.#', '#.#', '###'], V: ['#.#', '#.#', '#.#', '.#.', '.#.'],
    W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
    Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
    '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'],
    '2': ['##.', '..#', '.#.', '#..', '###'], '3': ['##.', '..#', '.#.', '..#', '##.'],
    '4': ['#.#', '#.#', '###', '..#', '..#'], '5': ['###', '#..', '##.', '..#', '##.'],
    '6': ['.##', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'],
    '8': ['###', '#.#', '###', '#.#', '###'], '9': ['###', '#.#', '###', '..#', '##.'],
    '?': ['##.', '..#', '.#.', '...', '.#.'], '/': ['..#', '..#', '.#.', '#..', '#..'], '-': ['...', '...', '###', '...', '...'], '!': ['.#.', '.#.', '.#.', '...', '.#.'],
    ':': ['...', '.#.', '...', '.#.', '...'], '+': ['...', '.#.', '###', '.#.', '...'],
    '→': ['.#.', '..#', '###', '..#', '.#.'], '←': ['.#.', '#..', '###', '#..', '.#.'], '↑': ['.#.', '###', '.#.', '.#.', '.#.'], '↓': ['.#.', '.#.', '.#.', '###', '.#.'],
    '↘': ['#..', '.#.', '..#', '.##', '..#'], '↙': ['..#', '.#.', '#..', '##.', '#..'], '↗': ['.##', '..#', '.#.', '#..', '...'], '↖': ['##.', '#..', '.#.', '..#', '...'], '>': ['#..', '.#.', '..#', '.#.', '#..'], '(': ['.#.', '#..', '#..', '#..', '.#.'], ')': ['.#.', '..#', '..#', '..#', '.#.'], ' ': ['...', '...', '...', '...', '...']
  };

  // 細かい描画のための処理:3x5の元の形を「Scale2x」(角を丸める拡大)で2回拡大し、斜めの線をなめらかにする。
  // 元の形は上下左右に1マスの余白をつけて拡大する(角が外側へ少しはみ出すため)。
  const FINE = 4;                        // 拡大の倍率(2回のScale2xで4倍)
  const fineCache = {};

  function epx(g) {
    const h = g.length, w = g[0].length;
    const at = function (x, y) { return (x < 0 || y < 0 || x >= w || y >= h) ? 0 : g[y][x]; };
    const out = [];
    for (let y = 0; y < h * 2; y++) out.push(new Array(w * 2).fill(0));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1);
        let e1 = p, e2 = p, e3 = p, e4 = p;
        if (c === a && c !== d && a !== b) e1 = a;
        if (a === b && a !== c && b !== d) e2 = b;
        if (d === c && d !== b && c !== a) e3 = c;
        if (b === d && b !== a && d !== c) e4 = d;
        out[y * 2][x * 2] = e1; out[y * 2][x * 2 + 1] = e2;
        out[y * 2 + 1][x * 2] = e3; out[y * 2 + 1][x * 2 + 1] = e4;
      }
    }
    return out;
  }

  // 1文字ぶんの細かい形:横に連続するマスをまとめた {y, x, w} の一覧(余白ぶんの座標のずれを含む)
  function fineRuns(ch) {
    if (fineCache[ch]) return fineCache[ch];
    const g = G[ch] || G[' '];
    let grid = [new Array(g[0].length + 2).fill(0)];
    g.forEach(function (row) {
      grid.push([0].concat(row.split('').map(function (c) { return c === '#' ? 1 : 0; })).concat([0]));
    });
    grid.push(new Array(g[0].length + 2).fill(0));
    grid = epx(epx(grid));
    const runs = [];
    grid.forEach(function (row, y) {
      let x = 0;
      while (x < row.length) {
        if (!row[x]) { x++; continue; }
        let x2 = x;
        while (x2 < row.length && row[x2]) x2++;
        runs.push({ y: y - FINE, x: x - FINE, w: x2 - x });     // 余白1マス(=FINE個)ぶん戻す
        x = x2;
      }
    });
    return (fineCache[ch] = runs);
  }

  // ---- 日本語 ----
  // 3x5の文字にない全角の文字は、ブラウザの日本語フォントで描く(漢字の細かい線が読めるよう、英字より少し大きくする)。
  // 画面は pixelScale 倍の細かさで描いているので、小さい文字でもくっきり出る。
  const JP_FAMILY = '"Yu Gothic UI","Meiryo","Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Noto Sans JP","MS Gothic",sans-serif';
  function isWide(ch) { return !G[ch] && ch.charCodeAt(0) > 0x7f; }
  function jpEm(scale) { return Math.max(9, 5.6 * scale); }                       // 全角1文字の大きさ
  function advance(ch, scale) { return isWide(ch) ? jpEm(scale) + 0.5 * scale : 4 * scale; }   // 次の文字までの幅(英字は 文字幅3 + 字間1)

  function measure(text, scale) {
    let w = 0;
    for (let i = 0; i < text.length; i++) w += advance(text[i], scale);
    return w - scale;                                 // 最後の字間はひく
  }

  function drawPlain(ctx, text, x, y, scale, color) {
    ctx.fillStyle = color;
    const u = scale / FINE;                                   // 細かい1マスの大きさ
    const R = Math.max(1, Math.round(Game.Config.display.pixelScale || 1));
    const snap = function (v) { return Math.round(v * R) / R; };  // 画面のドットの境目にそろえる(すき間・ずれ防止)
    let ox = x;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (isWide(ch)) {                                       // 日本語:ブラウザのフォントで、英字の行の中央にそろえて描く
        ctx.save();
        ctx.font = 'bold ' + jpEm(scale) + 'px ' + JP_FAMILY;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(ch, ox, y + 2.5 * scale);
        ctx.restore();
        ox += advance(ch, scale);
        continue;
      }
      const runs = fineRuns(ch);
      for (let k = 0; k < runs.length; k++) {
        const r = runs[k];
        const x0 = snap(ox + r.x * u), x1 = snap(ox + (r.x + r.w) * u);
        const y0 = snap(y + r.y * u), y1 = snap(y + (r.y + 1) * u);
        if (x1 > x0 && y1 > y0) ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
      ox += 4 * scale;
    }
  }

  // ---- なめらかな文字(display.font.style が 'smooth' のとき。既定) ----
  // 英数字は埋め込みのフォント(render/fontData.js)で、画面の細かさ(pixelScale 倍)のまま描く。
  // 文字の並ぶ幅・高さは、3x5の文字のときと同じにする(1文字 = 幅 4*scale、大文字の高さ = 5*scale)。
  // こうすると、画面のレイアウト(中央そろえ・枠の大きさ)を変えずに、文字だけ細かくできる。
  function fontCfg() { return (Game.Config.display && Game.Config.display.font) || {}; }
  function smooth() { return fontCfg().style !== 'pixel'; }
  const CAP = { BraveUI: 0.70, BraveLogo: 0.72 };    // 大文字の高さ / フォントの大きさ(フォントごとの値)
  const FALLBACK = '"Arial Black","Segoe UI Black","Segoe UI Symbol","Yu Gothic UI",sans-serif';

  // 英数字の続き(run)と、日本語1文字ずつに分ける
  function runs(text) {
    const out = [];
    let buf = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (isWide(ch)) { if (buf) { out.push({ t: buf, jp: false }); buf = ''; } out.push({ t: ch, jp: true }); }
      else buf += ch;
    }
    if (buf) out.push({ t: buf, jp: false });
    return out;
  }

  // 英数字の続きを、決まった幅 box に収めて描く(幅が合わないときは、横だけ少し伸び縮みさせる。0.8〜1.15倍まで)
  function drawRun(ctx, t, x, y, scale, box, fill, stroke, lw, family) {
    const name = family || 'BraveUI';
    const size = 5 * scale / (CAP[name] || 0.7);
    ctx.font = size + 'px ' + name + ',' + FALLBACK;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const nat = ctx.measureText(t).width || 1;
    const sx = Math.max(0.8, Math.min(1.15, box / nat));
    const off = (box - nat * sx) / 2;                   // 収まりきらないぶんは、真ん中にそろえる
    ctx.save();
    ctx.translate(x + off, y + 5 * scale);
    ctx.scale(sx, 1);
    if (stroke) {
      ctx.lineJoin = 'round'; ctx.miterLimit = 2;
      ctx.lineWidth = lw / sx;
      ctx.strokeStyle = stroke;
      ctx.strokeText(t, 0, 0);
    }
    if (fill) { ctx.fillStyle = fill; ctx.fillText(t, 0, 0); }
    ctx.restore();
  }

  function drawSmooth(ctx, text, left, y, scale, color, outline, family) {
    const R = Math.max(1, Math.round(Game.Config.display.pixelScale || 1));
    const o = outline ? Math.max(0.5, scale * 0.4) : 0;         // 縁取りの太さ(3x5の文字のときと同じ)
    const parts = runs(text);
    // 1回目:縁取りだけ(となりの文字の中身に縁がかぶらないよう、先に全部の縁を描く)、2回目:中身
    [true, false].forEach(function (pass) {
      if (pass && !outline) return;
      let ox = left;
      parts.forEach(function (p) {
        if (p.jp) {
          ctx.save();
          ctx.font = 'bold ' + jpEm(scale) + 'px ' + JP_FAMILY;
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          if (pass) { ctx.lineJoin = 'round'; ctx.lineWidth = o * 2; ctx.strokeStyle = outline; ctx.strokeText(p.t, ox, y + 2.5 * scale); }
          else { ctx.fillStyle = color; ctx.fillText(p.t, ox, y + 2.5 * scale); }
          ctx.restore();
          ox += advance(p.t, scale);
          return;
        }
        let box = 0;
        for (let i = 0; i < p.t.length; i++) box += advance(p.t[i], scale);
        box -= scale;                                    // 最後の字間はひく
        drawRun(ctx, p.t, ox, y, scale, box, pass ? null : color, pass ? outline : null, o * 2, family);
        ox += box + scale;
      });
    });
    void R;
  }

  // align: 'left' | 'center' | 'right'。outline を渡すと縁取りする。family で英数字のフォントを選べる('BraveLogo' = ロゴ用)
  function draw(ctx, text, x, y, scale, color, align, outline, family) {
    const w = measure(text, scale);
    const left = align === 'center' ? Math.round((x - w / 2) * 4) / 4 : (align === 'right' ? x - w : x);
    if (smooth()) { drawSmooth(ctx, text, left, y, scale, color, outline, family); return; }
    if (outline) {
      const R = Math.max(1, Math.round(Game.Config.display.pixelScale || 1));
      const o = Math.round(Math.max(0.5, scale * 0.4) * R) / R;     // 縁取りの太さ(細かい1マスの単位に丸める)
      [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o]].forEach(function (d) {
        drawPlain(ctx, text, left + d[0], y + d[1], scale, outline);
      });
    }
    drawPlain(ctx, text, left, y, scale, color);
  }

  Game.Render.Font = { draw: draw, measure: measure };
})();
