// 戦績(プレイヤーごとの勝ち数・負け数)。P1 と P2 で別々に数える。
//   **ブラウザを更新する(ページを読み込み直す)と、ゼロに戻る。** どこにも保存しない(localStorage などは使わない)。
//   Game.Core.Record.wins(slot)       : slot(0 = P1 / 1 = P2)の勝ち数
//   Game.Core.Record.losses(slot)     : slot の負け数
//   Game.Core.Record.addWin(slot)     : 勝ちを1つ足す
//   Game.Core.Record.addLose(slot)    : 負けを1つ足す
//   Game.Core.Record.reset()          : 戦績をすべてゼロにする
//   Game.Core.Record.all()            : [ { w, l }(P1), { w, l }(P2) ] の写し
// 数える対象は scenes/battle.js の recordMatch に書いてある(1人用は P1 だけ、2人用は P1・P2 の両方)。キャラは関係しない。
(function () {
  'use strict';

  let data = [{ w: 0, l: 0 }, { w: 0, l: 0 }];

  function ok(slot) { return slot === 0 || slot === 1; }

  Game.Core.Record = {
    wins: function (slot) { return ok(slot) ? data[slot].w : 0; },
    losses: function (slot) { return ok(slot) ? data[slot].l : 0; },
    addWin: function (slot) { if (ok(slot)) data[slot].w++; },
    addLose: function (slot) { if (ok(slot)) data[slot].l++; },
    all: function () { return JSON.parse(JSON.stringify(data)); },
    reset: function () { data = [{ w: 0, l: 0 }, { w: 0, l: 0 }]; }
  };
})();
