// キャラクター定義と技ライブラリを組み合わせて、キャラごとの「実際の技データ」を作る。
//   Character.get(id, ex) → { id, name, sprite, body, moves, specials, ex, power }(ex = true で隠し版。ダメージが secret.power 倍)
//     body    : 体の数値(共通設定+キャラの上書き)
//     moves   : 技の枠(standPunch など・必殺技名)→ 技データ(ライブラリ+上書きを合成したもの)
//     specials: 使える必殺技の技名(優先順)
(function () {
  'use strict';

  const cache = {};

  function merge(base, over) {
    const out = Object.assign({}, base);
    Object.keys(over || {}).forEach(function (k) {
      const v = over[k];
      out[k] = (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object')
        ? merge(base[k], v) : v;
    });
    return out;
  }

  // 技データの中の damage(飛び道具・多段の中のものも)を、すべて k 倍にした写しを作る(元のデータは変えない)
  function scaleDamage(v, k) {
    if (Array.isArray(v)) return v.map(function (x) { return scaleDamage(x, k); });
    if (!v || typeof v !== 'object') return v;
    const out = {};
    Object.keys(v).forEach(function (key) {
      out[key] = (key === 'damage' && typeof v[key] === 'number') ? v[key] * k : scaleDamage(v[key], k);
    });
    return out;
  }

  function build(id, ex) {
    const def = Game.Config.characters[id];
    if (!def) throw new Error('キャラクター定義がありません: ' + id);
    const lib = Game.Config.moves;
    const moves = {};
    const put = function (slot, name) {
      if (!lib[name]) throw new Error('技ライブラリに技がありません: ' + name + '(キャラ ' + id + ')');
      moves[slot] = merge(lib[name], (def.overrides || {})[name]);
    };
    Object.keys(def.normals).forEach(function (slot) { put(slot, def.normals[slot]); });
    // 強攻撃は、キャラの定義に書かれていなければ、ライブラリの同名の技を使う
    ['standHPunch', 'standHKick', 'crouchHPunch', 'crouchHKick', 'jumpHPunch', 'jumpHKick'].forEach(function (slot) {
      if (!moves[slot]) put(slot, slot);
    });
    def.specials.forEach(function (name) { put(name, name); });
    // 隠し版(characters.config.js の secret):すべての技のダメージを power 倍にする。端数はそのまま(当たったときに丸める)
    const power = ex ? ((Game.Config.characters.secret || {}).power || 1) : 1;
    if (power !== 1) Object.keys(moves).forEach(function (slot) { moves[slot] = scaleDamage(moves[slot], power); });
    // 大きさの倍率:キャラごとの scale × 全員の display.characterScale。絵も当たり判定も、この倍率で足元を中心に拡大・縮小する
    const scale = (Game.Config.display.characterScale || 1) * (def.scale || 1);
    const body = merge(Game.Config.physics, def.body);
    if (scale !== 1) {                        // 押し合い・喰らい判定の体の寸法(幅・立ちの高さ・しゃがみの高さ)
      body.bodyWidth *= scale; body.standHeight *= scale; body.crouchHeight *= scale;
    }
    const ms = body.moveScale === undefined ? 1 : body.moveScale;   // 横移動の速さの倍率(physics.moveScale):歩き・ダッシュ・バックステップ・ジャンプ中の横移動
    if (ms !== 1) ['walkSpeed', 'dashSpeed', 'backstepSpeed', 'jumpSpeed'].forEach(function (k) { body[k] *= ms; });
    return {
      id: id,
      name: def.name,
      sprite: def.sprite,
      scale: scale,
      body: body,
      moves: moves,
      specials: def.specials.slice(),
      ex: !!ex,                               // 隠し版か(対戦中にオーラを描く)
      power: power
    };
  }

  // ex = true で隠し版(別にしまっておく)
  function get(id, ex) {
    const key = id || Game.Config.characters.order[0], ck = ex ? key + '#ex' : key;
    return cache[ck] || (cache[ck] = build(key, !!ex));
  }

  Game.Logic.Character = {
    get: get,
    ids: function () { return Game.Config.characters.order.slice(); },
    // slot(0:1P側 / 1:2P側)の色。同じキャラ同士のときだけ、2P側が2P色(1)になる。chars = [1P側のキャラID, 2P側のキャラID]
    paletteFor: function (chars, slot) { return slot === 1 && chars && chars[0] && chars[0] === chars[1] ? 1 : 0; }
  };
})();
