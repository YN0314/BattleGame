// 起動。タイトル画面から始めてループを回す。
(function () {
  'use strict';

  const SM = Game.Core.SceneManager;

  Game.Core.Input.init();
  Game.Core.Debug.init();
  Game.Core.Sound.init();
  Game.Render.Renderer.init(document.getElementById('screen'));
  Game.Core.Fullscreen.init(document.getElementById('screen'));            // Z キー・ダブルクリックで全画面
  // スプライトシートと専用の立ち絵を読み込んでから始める。
  Promise.all([Game.Data.Sprites.preload(), Game.Render.Portrait.preload()]).then(function () {
    SM.go('title');
    Game.Data.Sprites.warmPortraits();                                   // 選択画面の顔だけ、先に少しずつ描いておく
    ['title', 'select'].forEach(function (k) { Game.Core.Music.warm(Game.Config.music.scenes[k]); });   // 音声ファイルの曲は、流す前に読み込んでおく(流し始めの遅れを防ぐ)
    Game.Core.Loop.start(
      function () { SM.update(); },
      function () { SM.render(); }
    );
  });
})();
