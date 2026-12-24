// タイトル画面。最初に「ボタンを押してください」→ モード選択。
//   stage 'press' : ボタン待ち(ここで押されたキー操作が、のちに音を鳴らす許可にもなる)
//   stage 'menu'  : 「1 PLAYER」「VS BATTLE」を選ぶ
//   stage 'level' : CPUの強さ(EASY / NORMAL)を選ぶ
//   決まったら選択画面(scenes/select.js)→ VS画面(scenes/versus.js)→ 対戦の順に進む
//   背景で向き合って立っている2人は、タイトルに入るたびにランダムに決まり(同じキャラどうしにはならない)、
//   そのまま眺めていると SWITCH_FRAMES ごとに別の2人に入れ替わる。
(function () {
  'use strict';

  const SWITCH_FRAMES = 600;          // 背景の2人が入れ替わる間隔(コマ。60コマ = 1秒。0 なら入れ替えない)
  const PREPARE_AHEAD = 90;           // 入れ替える少し前に、次の2人の絵を描き起こしておく(入れ替えの瞬間に止まらないように)

  function blank() {
    return { up: false, down: false, left: false, right: false, punch: false, kick: false, start: false };
  }
  const NEUTRAL = { held: blank(), pressed: blank() };

  const Title = {
    view: 'title',
    fighters: [],
    stage: 'press',
    index: 0,
    frame: 0,

    // メニュー項目。enabled が false の項目は選べない(CPUは実装されるまで)
    items: function () {
      return [
        { label: '1 PLAYER', enabled: !!Game.Logic.AI, mode: 'cpu' },
        { label: 'VS BATTLE', enabled: true, mode: '2p' },
        { label: 'TRAINING', enabled: true, mode: 'train' }       // 技の確認(相手は動かない・体力とゲージは減らない)
      ];
    },

    levelItems: function () {
      return Game.Logic.AI.levels().map(function (k) {
        return { label: Game.Config.ai.levels[k].label, level: k };
      });
    },

    // 背景に立たせる2人を、ランダムに選ぶ(違うキャラ2人。avoid に挙げたキャラは、なるべく避ける)
    pickPair: function (avoid) {
      const ids = Game.Logic.Character.ids();
      if (ids.length < 2) return [ids[0], ids[0]];
      const fresh = ids.filter(function (id) { return !avoid || avoid.indexOf(id) < 0; });
      const pool = fresh.length >= 2 ? fresh : ids;
      const a = pool[Math.floor(Math.random() * pool.length)];
      const rest = pool.filter(function (id) { return id !== a; });
      const b = rest[Math.floor(Math.random() * rest.length)];
      return Math.random() < 0.5 ? [a, b] : [b, a];
    },

    // 背景の2人が使う絵(立ちポーズの全コマ)の一覧 [[コマ, 色, 見た目], ...]。先に描き起こしておくために使う
    warmList: function (pair) {
      const S = Game.Data.Sprites, C = Game.Logic.Character;
      const n = S.list().idle || 1, Q = Math.max(1, (Game.Config.display.anim && Game.Config.display.anim.tweenSteps) || 1);
      const out = [];
      pair.forEach(function (id, i) {
        const lk = C.get(id).sprite;
        for (let f = 0; f < n; f++) {
          const pal = C.paletteFor(pair, i);
          out.push([f, pal, lk]);
          if (n > 1) for (let k = 1; k < Q; k++) out.push([f + k / Q, pal, lk]);
        }
      });
      return out;
    },
    warm: function (w) { Game.Data.Sprites.get('idle', w[0], w[1], w[2]); },

    // 背景で立っている2人を作り直す
    setFighters: function (c0, c1) {
      const F = Game.Logic.Fighter;
      const W = Game.Config.display.width;
      const CH = Game.Logic.Character;
      this.fighters = [
        new F({ index: 0, x: W * 0.22, facing: 1, palette: CH.paletteFor([c0, c1], 0), character: c0 }),
        new F({ index: 1, x: W * 0.78, facing: -1, palette: CH.paletteFor([c0, c1], 1), character: c1 })
      ];
    },

    enter: function () {
      this.pair = this.pickPair(Title.lastPair);            // 前にタイトルに出ていた2人は避ける
      Title.lastPair = this.pair;
      this.next = null; this.tick = 0; this.warmQueue = [];
      this.warmList(this.pair).forEach(this.warm);
      this.setFighters(this.pair[0], this.pair[1]);
      Game.Logic.Projectile.reset();
      Game.Render.Effects.reset();
      Game.Render.UI.reset();
      this.stage = 'press';
      this.index = 0;
      this.levelIndex = 1;
      this.frame = 0;
      Game.Core.Music.scene('title');           // タイトル曲(音が出せるようになるのは、最初にキーを押したあと)
    },

    update: function () {
      const SM = Game.Core.SceneManager;
      Game.Core.Input.update();
      Game.Render.Effects.update();
      this.frame++;
      if (SWITCH_FRAMES > 0) {                              // しばらく眺めていると、別の2人に入れ替わる
        this.tick++;
        if (!this.next && this.tick >= SWITCH_FRAMES - PREPARE_AHEAD) { this.next = this.pickPair(this.pair); this.warmQueue = this.warmList(this.next); }
        if (this.warmQueue.length) this.warm(this.warmQueue.shift());      // 次の2人の絵を、1コマに1枚ずつ描き起こしておく
        if (this.next && this.tick >= SWITCH_FRAMES) {
          this.pair = this.next; this.next = null; this.tick = 0; Title.lastPair = this.pair;
          this.setFighters(this.pair[0], this.pair[1]);
        }
      }
      this.fighters[0].update(NEUTRAL, this.fighters[1]);
      this.fighters[1].update(NEUTRAL, this.fighters[0]);

      const nav = SM.nav();
      if (this.stage === 'press') {
        if (nav.confirm || nav.back) { this.stage = 'menu'; this.frame = 0; Game.Core.Sound.play('ok'); }
        return;
      }

      if (this.stage === 'level') {
        const lv = this.levelItems();
        const m = lv.length;
        if (nav.up) { this.levelIndex = (this.levelIndex + m - 1) % m; Game.Core.Sound.play('move'); }
        if (nav.down) { this.levelIndex = (this.levelIndex + 1) % m; Game.Core.Sound.play('move'); }
        if (nav.back) { this.stage = 'menu'; Game.Core.Sound.play('back'); }
        else if (nav.confirm) { Game.Core.Sound.play('ok'); SM.go('select', { mode: 'cpu', level: lv[this.levelIndex].level }); }
        return;
      }

      const items = this.items();
      const n = items.length;
      const move = function (dir) {
        for (let k = 1; k <= n; k++) {
          const j = (Title.index + dir * k + n * 2) % n;
          if (items[j].enabled) { Title.index = j; return; }
        }
      };
      if (nav.up) { move(-1); Game.Core.Sound.play('move'); }
      if (nav.down) { move(1); Game.Core.Sound.play('move'); }
      if (nav.back) { this.stage = 'press'; Game.Core.Sound.play('back'); return; }
      if (nav.confirm && items[this.index].enabled) {
        Game.Core.Sound.play('ok');
        if (items[this.index].mode === 'cpu') { this.stage = 'level'; return; }
        SM.go('select', { mode: items[this.index].mode }); return;
      }
    },

    render: function () {
      Game.Render.Renderer.draw(this);
    }
  };

  Game.Scenes.Title = Title;
  Game.Core.SceneManager.register('title', Title);
})();
