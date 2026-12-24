// キャラクター選択画面(ストリートファイター2風)。
//   中央に顔のアイコンが並び、1Pは赤、2Pは青のカーソルで選ぶ。左右に選んでいるキャラの上半身と名前、上にステージの予告。
//   キャラの次の1マスは RANDOM(ランダム選択):決定すると、少しルーレットを回してから、キャラが1人決まる。
//   2P対戦:1Pと2Pが同時に選ぶ。1人用:1Pが選ぶと、CPUのキャラがルーレットのように切り替わって決まる。
//   決まったら VS 画面へ(キャラのステージで戦う。ステージは1Pのキャラで決まる)。
//   操作:十字 = カーソル(上下・左右とも端で反対側へ回り込む)、パンチ/スタート = 決定、キック = 取り消し(誰も決めていなければタイトルへ)
(function () {
  'use strict';

  const COLS = 5;                                                  // 1段5人(キャラの人数 + RANDOM の1マスが、2段に収まらなくなったら3段に増える)
  const MIN_ROWS = 2;
  const CELL = { w: 26, h: 36, gx: 29, gy: 40, x0: 121, y0: 108 };
  const RANDOM_FRAMES = 24;                                        // RANDOM を決めてから、キャラが決まるまでのコマ数
  const COLORS = ['#ff4a3a', '#4a8aff'];
  // 戦績の星(Game.Core.Record の、プレイヤーごとの勝ち数)。P1・P2 のパネルのすぐ上に、10個ごとに上の段へ折り返して並べる。
  //   置き場所は 3 段(30個)まで。それより多いときは「★ x 数」の数字で出す(2026-12-24、設計書 11b.102)
  const STAR = { perRow: 10, rows: 3, pitchY: 9, r: 4.2, gap: 3, color: '#ffd23a', edge: '#8a5a12' };
  function starPath(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 === 0 ? r : r * 0.45;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  // パネルの左上 (x, top)・幅 w。top のすぐ上から、星を並べる(いちばん下の段がパネルにいちばん近い)
  function drawStars(ctx, n, x, top, w, Font) {
    if (n <= 0) return;
    const pitchX = w / STAR.perRow, base = top - STAR.gap - STAR.r;
    if (n > STAR.rows * STAR.perRow) {                             // 置き場所に収まらない:★ x 数
      ctx.fillStyle = STAR.color; starPath(ctx, x + 6, base - 3, 5.5); ctx.fill();
      Font.draw(ctx, 'X' + n, x + 15, base - 9, 2, STAR.color, 'left', '#05050a');
      return;
    }
    ctx.lineWidth = 0.6; ctx.strokeStyle = STAR.edge; ctx.fillStyle = STAR.color;
    for (let i = 0; i < n; i++) {
      const col = i % STAR.perRow, row = Math.floor(i / STAR.perRow);
      starPath(ctx, x + pitchX * (col + 0.5), base - row * STAR.pitchY, STAR.r);
      ctx.fill(); ctx.stroke();
    }
  }

  const Select = {
    view: 'select',
    params: { mode: 'cpu' },
    cursor: [0, 0],
    locked: [false, false],
    frame: 0,
    roll: 0,                 // 1人用:CPUのキャラを決めるルーレットの残りコマ数
    rnd: [0, 0],             // RANDOM を決めたあと、キャラが決まるまでの残りコマ数(0 = 回していない)
    done: 0,                 // 全員が決まってからの経過コマ数(0 = まだ)
    fighters: [],

    enter: function (params) {
      this.params = params || { mode: 'cpu' };
      this.cursor = [0, 0];
      this.locked = [false, false];
      this.frame = 0; this.roll = 0; this.done = 0; this.rnd = [0, 0];
      { const ks = Object.keys(Game.Config.display.stage.list || {}); this.stageId = ks[Math.floor(Math.random() * ks.length)] || 'street'; }   // ステージはランダム
      this.focus = 0;                                   // ステージ予告を出すカーソル
      this.seq = [[], []];                              // 隠しキャラのコマンド:入れた方向の記録 { d: 方向, from: 入れる前のカーソル }
      this.ex = [false, false];                         // 隠し版に決まったか
      Game.Logic.Projectile.reset();
      Game.Render.Effects.reset();
      Game.Core.Music.scene('select');
    },

    ids: function () { return Game.Logic.Character.ids(); },
    twoPlayers: function () { return this.params.mode !== 'cpu'; },

    // プレイヤー i の「押した瞬間」の入力(1人用はどちらの入力でも1Pとして受け付ける)
    pressedOf: function (i) {
      const In = Game.Core.Input;
      if (this.twoPlayers()) return In.get(i).pressed;
      const a = In.get(0).pressed, b = In.get(1).pressed, o = {};
      Object.keys(a).forEach(function (k) { o[k] = a[k] || b[k]; });
      return o;
    },

    update: function () {
      const Snd = Game.Core.Sound, SM = Game.Core.SceneManager;
      Game.Core.Input.update();
      this.frame++;
      const ids = this.ids(), n = ids.length, m = n + 1;                 // m = 選べるマスの数(キャラ n 人 + RANDOM)
      const self = this;

      // 全員が決まったあと:少し待って VS 画面へ
      if (this.done) {
        this.done++;
        if (this.done > 50) this.start();
        return;
      }
      // 1人用:CPUのキャラのルーレット
      if (this.roll > 0) {
        this.roll--;
        if (this.roll % 4 === 0) { this.cursor[1] = (this.cursor[1] + 1) % n; Snd.play('move'); }
        if (this.roll === 0) {
          const others = ids.map(function (id, k) { return k; }).filter(function (k) { return k !== self.cursor[0]; });
          const pool = others.length ? others : [0];
          this.cursor[1] = pool[Math.floor(Math.random() * pool.length)];
          this.locked[1] = true; this.done = 1; this.focus = 0; Snd.play('ok'); this.prepareFor(1);
        }
        return;
      }

      const players = this.twoPlayers() ? [0, 1] : [0];
      players.forEach(function (p) {
        // RANDOM のルーレット中:カーソルがキャラの上をぱらぱら動き、最後に1人に決まる
        if (self.rnd[p] > 0) {
          self.rnd[p]--;
          if (self.rnd[p] % 3 === 0) {
            let k = Math.floor(Math.random() * n);
            if (k === self.cursor[p]) k = (k + 1) % n;
            self.cursor[p] = k; Snd.play('move');
          }
          if (self.rnd[p] === 0) {
            self.locked[p] = true; self.focus = p; Snd.play('ok'); self.prepareFor(p);
            if (!self.twoPlayers()) self.roll = 36;                 // 1人用:CPUのキャラを決めにいく
          }
          return;
        }
        const pr = self.pressedOf(p);
        if (!self.locked[p]) {
          self.recordSecret(p, pr);
          let moved = false;
          if (pr.left) { self.cursor[p] = (self.cursor[p] + m - 1) % m; moved = true; }
          if (pr.right) { self.cursor[p] = (self.cursor[p] + 1) % m; moved = true; }
          // 上下は端で反対の段へ回り込む(上の段で上 → 下の段、下の段で下 → 上の段。2026-12-24)。
          //   こうすると、隠しキャラのコマンド(上上下下左右右左)を入れ終わったとき、カーソルが起点のキャラに戻る
          if (pr.up) {
            if (self.cursor[p] - COLS >= 0) self.cursor[p] -= COLS;
            else {
              let k = self.cursor[p] % COLS + Math.floor((m - 1) / COLS) * COLS;        // 下の段の同じ列
              while (k >= m) k -= COLS;                                                  // 最下段が短くて、その列にマスがないときは1段上
              self.cursor[p] = k;
            }
            moved = true;
          }
          if (pr.down) {
            if (self.cursor[p] + COLS < m) self.cursor[p] += COLS;
            else if (Math.floor(self.cursor[p] / COLS) < Math.floor((m - 1) / COLS)) self.cursor[p] = m - 1;     // 最下段が短いとき、いちばん右のマスへ
            else self.cursor[p] = self.cursor[p] % COLS;                                // 下の段で下 → 上の段の同じ列
            moved = true;
          }
          if (moved) { Snd.play('move'); self.focus = p; }
          if (pr.punch || pr.start) {
            self.focus = p; Game.Core.Sound.unlock();
            self.checkSecret(p, n);                                 // 隠しキャラのコマンドが入っていれば、始めたキャラに戻して隠し版にする
            if (self.cursor[p] >= n) {                              // RANDOM:ルーレットを回してから決まる
              self.rnd[p] = RANDOM_FRAMES; Snd.play('ok');
              return;
            }
            self.locked[p] = true; Snd.play('ok'); self.prepareFor(p);
            if (!self.twoPlayers()) self.roll = 36;                 // 1人用:CPUのキャラを決めにいく
          } else if (pr.kick) {
            self.seq[p] = [];                                       // キックはコマンドの入力を打ち切る
            const anyLocked = self.locked[0] || self.locked[1];
            if (p === 0 && !anyLocked) { Snd.play('back'); SM.go('title'); }
          }
        } else if (pr.kick) {                                    // 決定の取り消し
          self.locked[p] = false; self.ex[p] = false; self.seq[p] = []; Snd.play('back');
        }
      });
      if (this.twoPlayers() && this.locked[0] && this.locked[1]) { this.done = 1; Snd.play('ok'); }
    },

    // ---- 隠しキャラ(characters.config.js の secret) ----
    // 方向の入力を記録する(カーソルが動かなかった入力も数える)。同じコマに2方向を押したら、コマンドにない入力として記録する
    recordSecret: function (p, pr) {
      const dirs = ['up', 'down', 'left', 'right'].filter(function (d) { return pr[d]; });
      if (!dirs.length) return;
      const q = this.seq[p];
      q.push({ d: dirs.length === 1 ? dirs[0] : 'mixed', from: this.cursor[p] });
      if (q.length > 32) q.splice(0, q.length - 32);
    },
    // 決定のとき:直前の入力が、ちょうどコマンドの順に並んでいれば、コマンドを始めた位置のキャラを隠し版にする。
    //   コマンドの前の移動は数えない(キャラまでカーソルを動かしてから入れてよい)。コマンドと決定のあいだに入力があれば無効
    checkSecret: function (p, n) {
      const S = Game.Config.characters.secret, q = this.seq[p];
      this.seq[p] = [];
      this.ex[p] = false;
      if (!S || !S.command || q.length < S.command.length) return;
      const tail = q.slice(q.length - S.command.length);
      const ok = tail.every(function (e, i) { return e.d === S.command[i]; });
      const from = tail[0].from;
      if (!ok || from >= n) return;                                 // RANDOM のマスからは始められない
      this.cursor[p] = from;
      this.ex[p] = true;
    },

    // 決めたキャラの絵を、先に描き起こしておく(VS 画面・対戦に入るときに待たせないため)
    prepareFor: function (p) {
      const ids = this.ids(), id = ids[this.cursor[p]], c = id && Game.Logic.Character.get(id);
      if (c && c.sprite) Game.Data.Sprites.prepare([[c.sprite, Game.Logic.Character.paletteFor([ids[this.cursor[0]], ids[this.cursor[1]]], p)]], { budget: 8 });
    },

    start: function () {
      const ids = this.ids();
      const chars = [ids[this.cursor[0]], ids[this.cursor[1]]];
      const stage = this.stageId;
      const ex = [!!this.ex[0], this.twoPlayers() && !!this.ex[1]];          // CPU は隠し版にならない
      Game.Core.SceneManager.go('versus', { mode: this.params.mode, level: this.params.level, chars: chars, ex: ex, stage: stage });
    },

    // ---- 描画 ----
    drawScreen: function (ctx) {
      const D = Game.Config.display, Font = Game.Render.Font, P = Game.Render.Portrait;
      const W = D.width, H = D.height, cx = W / 2;
      const ids = this.ids(), t = this.frame;

      // 背景:暗い青に、ゆっくり流れる斜めの帯
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#10183e'); g.addColorStop(1, '#05060f');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(80,110,220,0.10)';
      for (let k = -2; k < 14; k++) {
        const x = ((k * 44 + t * 0.4) % (W + 90)) - 45;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 18, 0); ctx.lineTo(x - 40, H); ctx.lineTo(x - 58, H); ctx.fill();
      }

      // 見出し
      Font.draw(ctx, 'PLAYER SELECT', cx, 7, 2, '#ffe56a', 'center', '#7a1c10');
      Font.draw(ctx, this.params.mode === 'train' ? 'TRAINING' : (this.twoPlayers() ? 'VS BATTLE' : '1 PLAYER'), cx, 22, 1, '#9fb0e8', 'center', '#05050a');

      // ステージの予告(いま見ているキャラのステージ)
      const sid = this.stageId;
      const sdef = (D.stage.list || {})[sid] || {};
      const bx = cx - 42, by = 32, bw = 84, bh = Math.round(84 * D.height / D.width);
      ctx.fillStyle = '#05050a'; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.save();
      ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
      ctx.translate(bx, by); ctx.scale(bw / D.width, bw / D.width);
      Game.Render.Renderer.backgroundOf(sid).draw(ctx, D.width / 2, performance.now());
      ctx.restore();
      ctx.strokeStyle = '#d8d8e6'; ctx.lineWidth = 0.8; ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
      Font.draw(ctx, sdef.name || '', cx, by + bh + 5, 1, '#e6e6f2', 'center', '#05050a');

      // 左右の立ち絵と名前
      const self = this;
      [0, 1].forEach(function (p) {
        const x = p === 0 ? 6 : W - 6 - 112, y = 36, w = 112, h = 144;
        const col = COLORS[p];
        const hidden = !self.twoPlayers() && p === 1 && self.roll === 0 && !self.locked[1];       // CPUは未決定
        // 戦績:パネルの上に、そのプレイヤーの勝ち数ぶんの星。P2 は、2人用(VS BATTLE)のときだけ(1人用の右は CPU、トレーニングは DUMMY)
        if (Game.Core.Record && (p === 0 || self.params.mode === '2p')) drawStars(ctx, Game.Core.Record.wins(p), x, y, w, Font);
        ctx.fillStyle = 'rgba(5,6,15,0.78)'; ctx.fillRect(x, y, w, h + 28);
        ctx.fillStyle = col; ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y + h + 26, w, 2);
        if (!hidden && self.cursor[p] >= ids.length) {                 // RANDOM を見ているとき
          Font.draw(ctx, '?', x + w / 2, y + 60, 8, '#ffe56a', 'center', '#7a1c10');
          Font.draw(ctx, 'RANDOM', x + w / 2, y + h + 7, 2, '#ffffff', 'center', '#05050a');
        } else if (!hidden) {
          const id = ids[self.cursor[p]];
          P.bust(ctx, id, Game.Logic.Character.paletteFor([ids[self.cursor[0]], ids[self.cursor[1]]], p), x + 4, y + 8, w - 8, h - 8, p === 1);   // 同じキャラを選んだら、2P側は2P色
          const ch = Game.Config.characters[id];
          Font.draw(ctx, ch.name, x + w / 2, y + h + 7, 2, '#ffffff', 'center', '#05050a');      // 名前だけ(下の小さな文字 = tag は出さない。2026-12-24)
        } else {
          Font.draw(ctx, '?', x + w / 2, y + 60, 8, '#3a4270', 'center', '#05050a');
        }
        const tag = self.params.mode === 'train' ? (p === 0 ? 'P1' : 'DUMMY') : (self.twoPlayers() ? 'P' + (p + 1) : (p === 0 ? 'P1' : 'CPU'));
        Font.draw(ctx, tag, x + 4, y + 5, 1, col, 'left', '#05050a');
        if (self.locked[p] && Math.floor(t / 8) % 2 === 0) Font.draw(ctx, 'OK', x + w - 4 - 8, y + 5, 1, '#ffe56a', 'right', '#05050a');
      });

      // 顔のアイコンのグリッド
      const slots = Math.max(COLS * MIN_ROWS, Math.ceil((ids.length + 1) / COLS) * COLS);        // キャラ + RANDOM の1マス
      for (let k = 0; k < slots; k++) {
        const col = k % COLS, row = Math.floor(k / COLS);
        const x = CELL.x0 + col * CELL.gx, y = CELL.y0 + row * CELL.gy;
        ctx.fillStyle = '#05060f'; ctx.fillRect(x - 1, y - 1, CELL.w + 2, CELL.h + 2);
        ctx.fillStyle = '#1a2150'; ctx.fillRect(x, y, CELL.w, CELL.h);
        if (k < ids.length) {
          P.face(ctx, ids[k], 0, x + 2, y + 2, CELL.w - 4, CELL.h - 4);
        } else if (k === ids.length) {                                  // RANDOM のマス
          ctx.fillStyle = '#2a2f66'; ctx.fillRect(x, y, CELL.w, CELL.h);
          Font.draw(ctx, '?', x + CELL.w / 2, y + 7, 3, '#ffe56a', 'center', '#7a1c10');
          Font.draw(ctx, 'RANDOM', x + CELL.w / 2, y + CELL.h - 9, 1, '#ffffff', 'center', '#05050a');
        } else {
          Font.draw(ctx, '?', x + CELL.w / 2, y + 12, 2, '#3a4270', 'center');
        }
      }
      // カーソル(1Pは赤、2Pは青。点滅。決定すると白く光る)
      [0, 1].forEach(function (p) {
        if (!self.twoPlayers() && p === 1 && !self.locked[1] && self.roll === 0) return;
        const k = self.cursor[p];
        const x = CELL.x0 + (k % COLS) * CELL.gx - 2 + (p ? 1 : 0), y = CELL.y0 + Math.floor(k / COLS) * CELL.gy - 2 + (p ? 1 : 0);
        const on = self.locked[p] || Math.floor(t / 6) % 2 === 0;
        ctx.strokeStyle = self.locked[p] ? '#ffffff' : COLORS[p];
        ctx.globalAlpha = on ? 1 : 0.45;
        ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, CELL.w + 2 - 2, CELL.h + 2 - 2);
        ctx.globalAlpha = 1;
      });

      Font.draw(ctx, 'MOVE   PUNCH:OK   KICK:BACK', cx, H - 9, 1, '#7a84b8', 'center', '#05050a');
    },

    render: function () { Game.Render.Renderer.draw(this); }
  };

  Game.Scenes.Select = Select;
  Game.Core.SceneManager.register('select', Select);
})();
