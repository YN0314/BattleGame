// 対戦画面。ラウンド制(先取り)・制限時間・導入/KO演出・試合終了メニューを持つ。
//
// 進行(phase):
//   intro  : 「ROUND n」→「FIGHT!」。キャラは動けない
//   fight  : 操作できる。体力0か時間切れでラウンド終了
//   ko     : KO/TIME UP の演出(前半はスローモーション)。終わると次のラウンド or 試合終了
//   result : 試合終了。メニュー(もう一度 / タイトルへ)
(function () {
  'use strict';

  function blank() {
    return { up: false, down: false, left: false, right: false, punch: false, kick: false, hpunch: false, hkick: false, start: false };
  }
  const NEUTRAL = { held: blank(), pressed: blank() };      // 何も押していない入力

  const Battle = {
    view: 'battle',
    params: { mode: '2p' },
    fighters: [],
    hitstop: 0,         // ヒットストップの残りフレーム
    flash: null,        // 超必殺技の発動演出 { frame, len, title, owner }
    combo: null,        // コンボ表示 { owner, hits, damage, timer }
    phase: 'intro',
    phaseFrame: 0,      // 現在のphaseに入ってからの経過フレーム
    roundNo: 1,
    wins: [0, 0],       // 各プレイヤーの取得ラウンド数
    timer: 0,           // 残り時間(フレーム)
    winner: -1,         // そのラウンドの勝者(0:1P / 1:2P / -1:引き分け)
    reason: 'ko',       // ラウンドの終わり方('ko' | 'time')
    matchWinner: -1,    // 試合の勝者(result中のみ有効)
    menuItems: ['REMATCH', 'CHARACTER SELECT', 'TITLE'],
    menuIndex: 0,
    loading: false,     // 絵の準備待ち
    spritePairs: [],    // この試合で使う [見た目, 色] の組

    // 試合の開始(タイトルなどから呼ばれる)
    enter: function (params) {
      this.params = params || { mode: '2p' };
      if (this.params.stage) Game.Render.Renderer.setStage(this.params.stage);        // キャラ選択で決まったステージ
      Game.Core.Music.warm(Game.Core.Music.stageSongName(Game.Render.Renderer.stageId()));   // このステージの対戦曲が音声ファイルなら、先に読み込んでおく
      Game.Core.Music.warm((Game.Config.music.jingles || {}).win);                             // 勝ちの曲が音声ファイルなら、これも先に読み込んでおく(勝ったときに遅れないように)
      this.wins = [0, 0];
      this.roundNo = 1;
      this.matchWinner = -1;
      this.fighters = [];                       // 前の試合のゲージを引き継がないように空にする
      this.ai = this.params.mode === 'cpu' ? Game.Logic.AI.create(this.params.level) : null;
      this.paused = false;
      this.pauseConfirm = false;                // ポーズ中に「タイトルへ戻る?」の確認を出しているか
      this.train = this.params.mode === 'train';      // 技の確認(相手は動かず、体力もゲージも減らない)
      this.demoQueue = [];
      this.demoName = null;
      this.startRound();
      // 2人ぶんの絵がそろうまで待つ(自動生成の絵は、使う前に描き起こす。VS 画面のあいだに進めているので、ふつうは待たない)
      const SP = Game.Data.Sprites;
      this.spritePairs = this.fighters.map(function (fi) { return [fi.char.sprite, fi.palette]; });
      SP.prepare(this.spritePairs, { budget: 28 });
      this.loading = !SP.isReady(this.spritePairs);
    },

    // 互換用:最初からやり直す
    init: function () { this.enter(this.params); },

    startRound: function () {
      const F = Game.Logic.Fighter;
      const W = Game.Config.display.width;
      const prevMeter = this.fighters.map(function (fi) { return fi.meter; });   // ゲージはラウンドをまたいで持ち越す
      const chars = this.params.chars || [], CH = Game.Logic.Character;      // 同じキャラ同士のときだけ、2P側は2P色
      this.fighters = [
        new F({ index: 0, x: W * 0.32, facing: 1, palette: CH.paletteFor(chars, 0), character: chars[0], ex: !!(this.params.ex || [])[0] }),
        new F({ index: 1, x: W * 0.68, facing: -1, palette: CH.paletteFor(chars, 1), character: chars[1], ex: !!(this.params.ex || [])[1] })
      ];
      this.fighters.forEach(function (fi, i) { fi.meter = prevMeter[i] || 0; });
      this.flash = null;
      this.combo = null;
      Game.Logic.Projectile.reset();
      Game.Core.InputHistory.reset();
      Game.Render.Effects.reset();
      Game.Render.MoveFx.reset();
      Game.Render.UI.reset();
      this.hitstop = 0;
      this.lastSec = -1;                          // 残り10秒からの秒刻みの音のため
      this.winner = -1;
      this.reason = 'ko';
      this.timer = Game.Config.game.round.timeLimitSec * Game.Config.game.fps;
      this.setPhase(this.train ? 'fight' : 'intro');
    },

    // 技の確認用:このキャラの技の一覧(必殺技 → 投げ)。数字キー 1〜9,0 で実演する
    moveList: function (side) {
      const ch = this.fighters[side || 0].char;
      const names = ch.specials.concat(['throw']).slice(0, 10);
      return names.map(function (n) { return { name: n, move: ch.moves[n] }; });
    },

    // 実演:相手を所定の位置に置き直し、決まった技を自動で出す(CPUと同じく技名を直接伝える)
    startDemo: function (name) {
      const f = this.fighters, W = Game.Config.display.width;
      const m = f[0].char.moves[name];
      f[0].x = W * 0.32; f[0].facing = 1;
      f[1].x = W * 0.32 + (m.throw ? 38 : 150); f[1].facing = -1;
      Game.Logic.Projectile.reset();
      [f[0], f[1]].forEach(function (fi) { fi.vx = 0; fi.vy = 0; fi.y = Game.Config.display.floorY; fi.onGround = true; fi.soundAir = false; fi.move = null; fi.setState('idle'); });
      f[0].meter = Game.Config.game.meter.max;
      this.demoName = name;
      this.demoPending = name;
    },

    setPhase: function (name) {
      this.phase = name;
      this.phaseFrame = 0;
      const Mu = Game.Core.Music;
      if (name === 'fight') { this.musicStage = Game.Render.Renderer.stageId(); Mu.stage(this.musicStage); Mu.duck(1, 0.3); }   // 対戦曲(ステージごと。同じ曲が流れていれば続ける)
      else if (name === 'ko') Mu.duck(0.25, 0.2);                                                                              // KO の演出中は曲を小さく
    },

    // 残り時間(秒・切り上げ)。表示用
    seconds: function () {
      return Math.max(0, Math.ceil(this.timer / Game.Config.game.fps));
    },

    // プレイヤーごとの入力。CPU対戦では2Pの入力をCPUが作る
    inputFor: function (i) {
      if (this.train) {
        if (i === 1) return NEUTRAL;                                   // ダミーは動かない
        if (this.demoPending) {
          const name = this.demoPending, st = this.fighters[0].state;
          if (st === 'idle' || st === 'walk' || st === 'crouch') {
            this.demoPending = null;
            const held = blank();
            if (name === 'throw') held.kick = true;                    // 通常の投げ:パンチ+キック同時押し
            const pressed = blank(); pressed.punch = true;
            return { held: held, pressed: pressed, special: name === 'throw' ? undefined : name };
          }
        }
        return Game.Core.Input.get(0);
      }
      if (i === 1 && this.ai) return this.ai.think(this.fighters[1], this.fighters[0]);
      return Game.Core.Input.get(i);
    },

    // 世界を1コマ進める。resolve が true のときだけ攻撃の当たり判定を行う
    stepWorld: function (inputs, resolve) {
      const f = this.fighters;
      const E = Game.Render.Effects;

      f[0].update(inputs[0], f[1]);
      f[1].update(inputs[1], f[0]);
      this.attackSounds();
      f.forEach(function (fi) {
        if (fi.techEvent) {                              // 投げ抜け
          E.spawnGuard(fi.techEvent.x - 4, fi.techEvent.y);
          E.spawnGuard(fi.techEvent.x + 4, fi.techEvent.y - 3);
          Game.Core.Sound.play('guard');
          fi.techEvent = null;
        }
        if (fi.dizzyEvent) { fi.dizzyEvent = false; Game.Core.Sound.play('dizzy'); }   // 気絶
        if (fi.gainEvent) {                               // 回復する技(一服・応援・やさしさ)が効いた:きらめきと音
          const g = fi.gainEvent; fi.gainEvent = null;
          E.spawnGuard(g.x - 7, g.y); E.spawnGuard(g.x + 7, g.y - 5); E.spawnGuard(g.x, g.y - 11);
          Game.Core.Sound.play('ready');
        }
        const before = fi.chargeReady.length;             // ため完了の表示と合図
        fi.chargeReady = resolve ? fi.chargeStatus() : [];
        if (fi.chargeReady.length > before) Game.Core.Sound.play('charge');
      });
      f.forEach(function (fi) {
        if (fi.superEvent) { Battle.startFlash(fi.superEvent); fi.superEvent = null; }
      });
      // 押し合い。投げでつかんでいる間は行わない(つかんだ位置は体の幅より近いので、押し合うと、投げる側が毎フレーム後ろへ押されてずれていく)
      if (f[0].state !== 'thrown' && f[1].state !== 'thrown') Game.Logic.Physics.separate(f[0], f[1]);

      // のけぞり中のキャラが画面端で動けないとき、攻撃側を押し返す
      // (離れた位置からの飛び道具などで相手を押してしまわないよう、近いときだけ)
      const near = Math.abs(f[0].x - f[1].x) < 50;
      if (near && f[0].wallPush) { f[1].x -= f[0].wallPush; f[1].clampToStage(); }
      if (near && f[1].wallPush) { f[0].x -= f[1].wallPush; f[0].clampToStage(); }

      Game.Logic.Projectile.update();
      Game.Render.MoveFx.update(f);                    // 技ごとの演出(軌跡・残像・着地)。動きのあと、判定の前に
      const throws = [];
      f.forEach(function (fi) { if (fi.throwEvent) { throws.push(fi.throwEvent); fi.throwEvent = null; } });
      if (!resolve) return;

      // 近接攻撃 → 飛び道具の順に判定する
      const hits = Game.Logic.Combat.resolve(f);
      const shotHits = Game.Logic.Projectile.resolve(f);
      hits.concat(shotHits, throws).forEach(function (h) {
        if (h.clash) {
          E.spawnGuard(h.point.x, h.point.y);       // 飛び道具の相殺
          Game.Core.Sound.play('guard');
          return;
        }
        Battle.gainMeter(h);
        Game.Render.MoveFx.hit(h);                  // 技の名前に合わせた、当たり・ガードの演出
        if (!h.blocked) Battle.noteCombo(h);
        if (h.blocked) {
          // ガード:止まる時間は短め、画面は揺らさない
          Battle.hitstop = Math.max(Battle.hitstop, Math.max(3, h.move.hitstop - 2));
          E.spawnGuard(h.point.x, h.point.y);
          Game.Core.Sound.play('guard');
        } else {
          Battle.hitstop = Math.max(Battle.hitstop, h.move.hitstop);
          E.spawnHit(h.point.x, h.point.y, h.defender.health <= 0);
          const sk = Game.Render.MoveFx.shakeOf(h.move);                       // 演出(movefx.config.js)に shake があれば、それで揺らす
          if (sk) E.shake(sk[0], sk[1]);
          else if (h.move.damage >= 15) E.shake(h.move.damage >= 25 ? 3 : 2, 10);   // 大技(叩きつけ・超必殺技)は画面を揺らす
          Game.Core.Sound.play(h.defender.health <= 0 ? 'ko' : (h.move.damage >= 8 ? 'hitHeavy' : 'hitLight'));
        }
      });
    },

    // 超必殺技の発動演出:世界を止め、画面を暗くして技名を出す
    startFlash: function (ev) {
      const len = Game.Config.game.superFlashFrames;
      this.flash = { frame: 0, len: len, title: ev.move.title || '超必殺技', owner: ev.owner.index,
        char: ev.owner.char.id, palette: ev.owner.palette, tag: ev.owner.char.name };    // カットインに出すキャラ
      this.hitstop = Math.max(this.hitstop, len);
      Game.Core.Sound.play('super');
    },

    // コンボ表示の更新:2発以上つながったら出す
    noteCombo: function (h) {
      const d = h.defender;
      if (d.comboHits < 2) return;
      this.combo = { owner: h.attacker.index, hits: d.comboHits, damage: d.comboDamage, timer: Game.Config.combat.comboShowFrames };
    },

    // 技が当たった・ガードされたときのゲージ増加
    gainMeter: function (h) {
      const M = Game.Config.game.meter;
      if (h.move.noMeter || !h.attacker || !h.defender) return;
      const give = function (fi, v) {
        const before = Math.floor(fi.meter / M.segment);
        fi.meter = Math.min(M.max, fi.meter + v);
        if (Math.floor(fi.meter / M.segment) > before) {     // 1本たまった合図
          fi.meterFlash = 36;
          Game.Core.Sound.play('ready');
        }
      };
      give(h.attacker, h.move.damage * (h.blocked ? M.gainBlock : M.gainHit));
      give(h.defender, h.move.damage * M.gainTaken * (h.blocked ? 0.5 : 1));
    },

    // 技の出始めと、動きの変わり目(ジャンプ・着地・ダッシュ・ダウン・起き上がり)に音を鳴らす。キャラの状態が変わった瞬間を見張る
    attackSounds: function () {
      const S = Game.Core.Sound;
      this.fighters.forEach(function (fi) {
        const key = (fi.state === 'attack' || fi.state === 'jumpattack' || fi.state === 'special' || fi.state === 'throwing') ? fi.move : null;
        if (key && key !== fi.soundMove) {
          const m = fi.char.moves[key];
          if (m.throw) S.play('throw');
          else if (m.special) S.play(m.projectile ? 'fireball' : 'uppercut');
          else S.play(m.damage >= 8 ? 'swingHeavy' : 'swing');                       // 強い通常技は重い素振りの音
        }
        fi.soundMove = key;

        const st = fi.state;
        if (st !== fi.soundState) {
          if (st === 'jump') S.play('jump');
          else if (st === 'dash' || st === 'backstep') S.play('dash');
          else if (st === 'down' || st === 'ko') S.play('down');
          else if (st === 'getup') S.play('getup');
        }
        // 空中から地面に戻った(のけぞり・投げ・気絶は、ダウンの音があるので除く)
        if (fi.onGround && fi.soundAir && st !== 'down' && st !== 'ko' && st !== 'hitstun' && st !== 'thrown' && st !== 'dizzy') S.play('land');
        fi.soundAir = !fi.onGround;
        fi.soundState = st;
      });
    },

    // 残り10秒からは、1秒ごとに時計の音
    tickSound: function () {
      const s = this.seconds();
      if (s === this.lastSec) return;
      this.lastSec = s;
      if (s > 0 && s <= 10) Game.Core.Sound.play('tick');
    },

    // ラウンドの決着。勝ち数を加えて KO 演出へ
    endRound: function (reason) {
      const f = this.fighters;
      const fx = Game.Config.display.effects;
      this.reason = reason;
      if (f[0].health === f[1].health) this.winner = -1;
      else this.winner = f[0].health > f[1].health ? 0 : 1;

      if (this.winner < 0) { this.wins[0]++; this.wins[1]++; }   // 引き分けは両者に1勝
      else this.wins[this.winner]++;

      if (reason === 'time') Game.Core.Sound.play('timeup');
      if (reason === 'ko') {
        Game.Render.Effects.shake(fx.shakeKo, fx.shakeKoFrames);
        this.hitstop = Math.max(this.hitstop, 12);
      }
      this.setPhase('ko');
    },

    // KO演出が終わったあと:試合が決まっていれば結果へ、そうでなければ次のラウンドへ
    // 試合の勝ち負けを戦績に足す(プレイヤーごと。選択画面の P1・P2 のパネルの上の星)。引き分けは数えない。
    //   1人用は P1 だけ(勝てば勝ち、CPU に負ければ負け。CPU は数えない)。2人用は、勝った側に勝ち・負けた側に負け。トレーニングは数えない
    recordMatch: function () {
      const R = Game.Core.Record, w = this.matchWinner, mode = this.params.mode;
      if (!R || w < 0 || this.train || (mode !== 'cpu' && mode !== '2p')) return;
      if (mode === 'cpu') { if (w === 0) R.addWin(0); else R.addLose(0); return; }
      R.addWin(w); R.addLose(1 - w);
    },

    afterRound: function () {
      const need = Game.Config.game.round.winsToTake;
      const a = this.wins[0] >= need, b = this.wins[1] >= need;
      if (a || b) {
        this.matchWinner = (a && b) ? -1 : (a ? 0 : 1);
        this.recordMatch();
        this.menuIndex = 0;
        if (Game.Config.music.enabled) {
          // 1人用は、1P が勝てば勝ちの曲・負ければ負けの曲。2人用はどちらが勝っても勝ちの曲
          const lost = this.params.mode === 'cpu' && this.matchWinner === 1;
          Game.Core.Music.fanfare(this.matchWinner < 0 ? 'draw' : (lost ? 'lose' : 'win'));
        } else Game.Core.Sound.play('win');
        this.setPhase('result');
      } else {
        this.roundNo++;
        this.startRound();
      }
    },

    update: function () {
      if (this.loading) {                                  // 絵の準備待ち。そろったら始める
        if (!Game.Data.Sprites.isReady(this.spritePairs)) return;
        this.loading = false;
      }
      const In = Game.Core.Input;
      const R = Game.Config.game.round;
      const f = this.fighters;

      Game.Render.Effects.update();
      if (this.flash && ++this.flash.frame >= this.flash.len) this.flash = null;
      if (this.combo && --this.combo.timer <= 0) this.combo = null;
      // ヒットストップ中は入力の読み取りも止める(止まっている間の押下が失われないように)
      if (this.hitstop > 0) {
        this.hitstop--;
        return;
      }

      In.update();
      if (!this.train && (this.phase === 'fight' || this.phase === 'intro')) {
        // ポーズ:Enter(スタート)で止めて、技の一覧とコマンド・動きを見られる。もう一度押すと再開
        const pr0 = In.get(0).pressed, pr1 = In.get(1).pressed;
        if (pr0.start || pr1.start) {
          if (this.paused && this.pauseConfirm) {          // 「タイトルへ戻る?」の確認中は、スタートで取り消す(再開はしない)
            this.pauseConfirm = false; Game.Core.Sound.play('back');
            return;
          }
          this.paused = !this.paused;
          this.pauseConfirm = false;
          this.pauseSide = 0; this.pauseIdx = 0; this.pauseT = 0;
          Game.Core.Sound.play(this.paused ? 'ok' : 'back');
          Game.Core.Music.duck(this.paused ? 0.35 : 1, 0.15);
          if (!this.paused) Game.Core.InputHistory.reset();
          return;
        }
        if (this.paused) { this.updatePause(); return; }
      }
      this.phaseFrame++;
      f.forEach(function (fi) { if (fi.meterFlash > 0) fi.meterFlash--; });

      if (this.phase === 'intro') {
        if (this.phaseFrame === 1) Game.Core.Sound.play('round');
        if (this.phaseFrame === R.roundCallFrames) Game.Core.Sound.play('fight');
        this.stepWorld([NEUTRAL, NEUTRAL], false);
        if (this.phaseFrame >= R.introFrames) {
          Game.Core.InputHistory.reset();
          this.setPhase('fight');
        }
      } else if (this.phase === 'fight') {
        if (this.train) {
          const M = Game.Config.game.meter, mx = Game.Config.game.fighter.maxHealth;
          f.forEach(function (fi) { fi.health = mx; fi.stun = 0; fi.dizzyPending = false; if (fi.state !== 'special') fi.meter = M.max; });   // 減らない
          const keys = this.demoQueue.splice(0);
          if (keys.length) this.startDemo(keys[keys.length - 1]);
          if (Game.Core.Input.get(0).pressed.start) { Game.Core.Sound.play('back'); Game.Core.SceneManager.go('select', { mode: 'train' }); return; }
        }
        this.stepWorld([this.inputFor(0), this.inputFor(1)], true);
        const sid = Game.Render.Renderer.stageId();                // B キーでステージを変えたら、曲もそのステージのものに
        if (sid !== this.musicStage) { this.musicStage = sid; Game.Core.Music.stage(sid); }
        if (!this.train) this.tickSound();
        if (this.train) {
          // 確認モード:決着も時間切れもない
        } else if (f[0].health <= 0 || f[1].health <= 0) {
          this.endRound('ko');
        } else if (--this.timer <= 0) {
          this.timer = 0;
          this.endRound('time');
        }
      } else if (this.phase === 'ko') {
        // 前半はスローモーション(世界を数コマに1回だけ進める)
        const slow = this.phaseFrame < R.koSlowFrames && this.phaseFrame % R.koSlowRate !== 0;
        if (!slow) this.stepWorld([NEUTRAL, NEUTRAL], false);
        if (this.phaseFrame >= R.koFrames) this.afterRound();
      } else if (this.phase === 'result') {
        this.stepWorld([NEUTRAL, NEUTRAL], false);
        if (this.phaseFrame > R.resultLockFrames) this.updateMenu();
      }

      Game.Render.UI.update(f);
    },

    // ポーズ中の操作:←→でプレイヤー切り替え、↑↓で技を選ぶ、キックでタイトルへ戻る(確認つき。2026-12-24、設計書 11b.101)
    updatePause: function () {
      const In = Game.Core.Input;
      this.pauseT++;
      const p0 = In.get(0).pressed, p1 = In.get(1).pressed;
      if (this.pauseConfirm) {                          // 確認中:パンチ = タイトルへ / キック・スタート = やめる(スタートは上で処理)
        if (p0.punch || p1.punch) {
          Game.Core.Sound.play('ok');
          this.paused = false; this.pauseConfirm = false;
          Game.Core.Music.duck(1, 0.15);
          Game.Core.SceneManager.go('title');
        } else if (p0.kick || p1.kick) {
          this.pauseConfirm = false; Game.Core.Sound.play('back');
        }
        return;
      }
      if (p0.kick || p1.kick) { this.pauseConfirm = true; Game.Core.Sound.play('ok'); return; }
      [0, 1].forEach(function (i) {
        const p = In.get(i).pressed;
        const n = Battle.moveList(Battle.pauseSide).length;
        if (p.left || p.right) { Battle.pauseSide = 1 - Battle.pauseSide; Battle.pauseIdx = 0; Battle.pauseT = 0; Game.Core.Sound.play('move'); }
        if (p.up) { Battle.pauseIdx = (Battle.pauseIdx + n - 1) % n; Battle.pauseT = 0; Game.Core.Sound.play('move'); }
        if (p.down) { Battle.pauseIdx = (Battle.pauseIdx + 1) % n; Battle.pauseT = 0; Game.Core.Sound.play('move'); }
      });
    },

    updateMenu: function () {
      const nav = Game.Core.SceneManager.nav();
      const n = this.menuItems.length;
      if (nav.up) { this.menuIndex = (this.menuIndex + n - 1) % n; Game.Core.Sound.play('move'); }
      if (nav.down) { this.menuIndex = (this.menuIndex + 1) % n; Game.Core.Sound.play('move'); }
      if (nav.confirm) {
        Game.Core.Sound.play('ok');
        if (this.menuIndex === 0) { Game.Core.Music.stop(0.3); this.enter(this.params); }
        else if (this.menuIndex === 1) Game.Core.SceneManager.go('select', { mode: this.params.mode, level: this.params.level });
        else Game.Core.SceneManager.go('title');
      }
    },

    // 絵の準備待ちの画面(NOW LOADING と進み具合)
    drawLoading: function (ctx) {
      const D = Game.Config.display, Font = Game.Render.Font;
      const pr = Game.Data.Sprites.progress(this.spritePairs), r = pr.total ? pr.done / pr.total : 1;
      const cx = D.width / 2, cy = D.height / 2;
      ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, D.width, D.height);
      Font.draw(ctx, 'NOW LOADING', cx, cy - 14, 2, '#ffffff', 'center', '#1c2a6a');
      ctx.fillStyle = '#2a3158'; ctx.fillRect(cx - 60, cy + 4, 120, 6);
      ctx.fillStyle = '#ffe56a'; ctx.fillRect(cx - 60, cy + 4, Math.round(120 * r), 6);
    },

    render: function () {
      if (this.loading) { Game.Render.Renderer.draw({ drawScreen: this.drawLoading.bind(this) }); return; }
      Game.Render.Renderer.draw(this);
      Game.Core.Debug.show(this);
    }
  };

  // 技の確認:数字キー(1〜9,0)で、そのキャラの技を実演する
  window.addEventListener('keydown', function (e) {
    if (e.repeat || !Battle.train || Game.Core.SceneManager.current() !== Battle) return;
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
    if (!m) return;
    const idx = (Number(m[1]) + 9) % 10;                            // 1→0番目 … 0→9番目
    const list = Battle.moveList();
    if (list[idx]) Battle.demoQueue.push(list[idx].name);
  });

  Game.Scenes.Battle = Battle;
  Game.Core.SceneManager.register('battle', Battle);
})();
