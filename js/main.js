// 起動。タイトル画面から始めてループを回す。
(function () {
  'use strict';

  const SM = Game.Core.SceneManager;

  Game.Core.Input.init();
  Game.Core.Debug.init();
  Game.Core.Sound.init();
  Game.Render.Renderer.init(document.getElementById('screen'));
  // スプライトシートと専用の立ち絵を読み込んでから始める。
  Promise.all([Game.Data.Sprites.preload(), Game.Render.Portrait.preload()]).then(function () {
    SM.go('title');
    Game.Data.Sprites.warmPortraits();                                   // 選択画面の顔だけ、先に少しずつ描いておく
    Game.Core.Loop.start(
      function () { SM.update(); },
      function () { SM.render(); }
    );
  });
})();
