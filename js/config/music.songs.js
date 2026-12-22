// BGM の曲(楽譜)。書き方は music.config.js の先頭を参照。
// 曲ごとに、次の項目を足せる:
//   gain : 曲全体の大きさの倍率(書き出して測った大きさをそろえるために使う。1 = そのまま)
//   inst : 音色の一部だけ差し替える(例 { lead: { duty: 0.5 } })。mix : パートの音量だけ差し替える
//   once : true にすると、1回だけ鳴らす短い曲(VS・勝ち・負け・引き分け)
// どの場面で流すかは music.config.js の scenes / stageSongs / jingles。
(function () {
  'use strict';
  const FILL = 'fill', ROCK = 'rock';

  // =====================================================================
  // タイトル「INSERT COIN」(ホ短調 BPM120)  イントロ → A → B → A2 を繰り返す
  // =====================================================================
  const T_INTRO = ['E5:8 B4:8', 'C5:8 G4:8', 'D5:8 B4:8', 'A4:8 F#5:8'];
  const T_A = [
    'E5:6 G5:2 B5:4 A5:2 G5:2',
    'G5:6 E5:2 C5:4 E5:2 G5:2',
    'B5:4 D6:4 B5:4 G5:4',
    'A5:6 F#5:2 A5:4 D6:4',
    'E6:6 D6:2 B5:4 G5:4',
    'C6:4 B5:2 C6:2 E6:8',
    'D6:4 C6:2 B5:2 A5:4 F#5:4',
    'B5:8 D#6:4 F#6:4'
  ];
  const T_B = [
    'E6:4 D6:2 C6:2 G5:8',
    'F#6:4 E6:2 D6:2 A5:8',
    'D6:4 B5:4 F#5:4 B5:4',
    'E6:8 G5:4 B5:4',
    'G6:4 E6:4 C6:4 E6:4',
    'A6:4 F#6:4 D6:4 F#6:4',
    'F#6:6 D#6:2 B5:4 D#6:4',
    'B5:2 D#6:2 F#6:2 A6:2 B6:8'
  ];

  // =====================================================================
  // キャラ選択「CHOOSE YOUR FIGHTER」(ト長調 BPM138)
  // =====================================================================
  const S_INTRO = ['r:8 B5:2 D6:2 G6:4', 'A6:4 r:4 F#6:2 E6:2 D6:4'];
  const S_A = [
    'B5:2 D6:2 G6:4 F#6:2 D6:2 B5:4',
    'E6:2 G6:2 B6:4 A6:2 G6:2 E6:4',
    'C6:2 E6:2 G6:4 E6:2 C6:2 G5:4',
    'A5:2 D6:2 F#6:4 E6:2 D6:2 A5:4',
    'B5:2 D6:2 G6:4 A6:2 B6:2 G6:4',
    'E6:4 G6:4 B5:4 E6:4',
    'C6:2 E6:2 A6:4 G6:2 E6:2 C6:4',
    'F#6:4 A6:4 D6:4 A5:2 D6:2'
  ];
  const S_B = [
    'G5:4 C6:4 E6:4 G6:4',
    'F#5:4 A5:4 D6:4 F#6:4',
    'D6:4 F#6:4 B6:4 F#6:4',
    'G6:4 E6:4 B5:4 E6:4',
    'E6:2 E6:2 G6:4 E6:4 C6:4',
    'F#6:2 F#6:2 A6:4 F#6:4 D6:4',
    'G6:4 B6:4 A6:4 G6:4',
    'A5:2 B5:2 C6:2 D6:2 E6:2 F#6:2 G6:2 A6:2'
  ];

  // =====================================================================
  // VS の合図(ホ短調 BPM192・2小節 = 約2.5秒。VS 画面の長さに合わせた)
  // =====================================================================
  const V = ['E5:1 r:1 E5:1 r:1 E5:2 G5:2 B5:2 E6:4 r:2', 'D#6:2 F#6:2 B5:2 D#6:2 F#6:8'];

  // =====================================================================
  // 東京駅「BRICK STATION」(ニ長調 BPM132・堂々としたマーチ)
  // =====================================================================
  const K_INTRO = [
    'D6:2 r:2 D6:2 r:2 D6:4 r:4',
    'F#6:2 r:2 F#6:2 r:2 A6:4 r:4',
    'E6:2 r:2 E6:2 r:2 E6:4 r:4',
    'E6:2 G#6:2 A6:2 E6:2 C#6:2 E6:2 A5:4'
  ];
  const K_A = [
    'D6:4 C#6:2 D6:2 F#6:4 A6:4',
    'E6:4 C#6:2 E6:2 A5:8',
    'D6:4 B5:2 D6:2 F#6:8',
    'C#6:4 A5:2 C#6:2 F#6:4 A5:4',
    'B5:4 D6:2 G6:2 B6:4 G6:4',
    'A5:2 D6:2 F#6:4 A6:4 F#6:4',
    'G6:4 F#6:2 E6:2 D6:4 B5:4',
    'A5:2 C#6:2 E6:2 A6:2 G6:2 E6:2 C#6:4'
  ];
  const K_B = [
    'F#6:4 B6:4 A6:2 F#6:2 D6:4',
    'G6:4 B6:4 A6:2 G6:2 D6:4',
    'F#6:4 A6:4 F#6:2 E6:2 D6:4',
    'C#6:4 E6:4 A6:4 E6:4',
    'D6:2 F#6:2 B6:4 A6:2 F#6:2 D6:4',
    'B5:2 D6:2 G6:4 F#6:2 D6:2 B5:4',
    'C#6:4 E6:4 A6:4 G6:4',
    'A6:8 r:4 E6:2 A6:2'
  ];

  // =====================================================================
  // 繁華街「NEON DOWNTOWN」(ニ短調 BPM148・ユーロビート風)
  // =====================================================================
  const N_INTRO = ['r:8 D6:2 D6:2 D6:2 A5:2', 'E6:4 r:4 C#6:2 E6:2 G6:4'];
  const N_A = [
    'D6:3 C6:1 A5:2 r:2 F5:2 A5:2 D6:4',
    'D6:3 C6:1 Bb5:2 r:2 F5:2 Bb5:2 D6:4',
    'C6:3 A5:1 F5:2 r:2 A5:2 C6:2 F6:4',
    'G5:3 E5:1 G5:2 r:2 C6:2 E6:2 G6:4',
    'F6:4 E6:2 D6:2 A5:8',
    'D6:4 C6:2 Bb5:2 F5:8',
    'E6:4 D6:2 C6:2 G5:4 E5:4',
    'C#6:2 E6:2 G6:2 E6:2 A6:8'
  ];
  const N_B = [
    'G5:2 Bb5:2 D6:4 Bb5:2 G5:2 D5:4',
    'A5:2 C6:2 F6:4 C6:2 A5:2 F5:4',
    'Bb5:2 D6:2 F6:4 D6:2 Bb5:2 F5:4',
    'E6:2 A5:2 C#6:2 E6:2 G6:8',
    'D6:4 G6:4 F6:4 D6:4',
    'C6:4 F6:4 E6:4 C6:4',
    'D6:4 F6:4 Bb6:4 F6:4',
    'A6:8 G6:2 E6:2 C#6:2 E6:2'
  ];

  // =====================================================================
  // スクランブル交差点「SCRAMBLE RUSH」(ト短調 BPM172・4つ打ちの疾走感)
  // =====================================================================
  const R_INTRO = ['r:8 G5:2 G5:2 G5:2 G5:2', 'A5:4 r:4 D6:2 r:2 D6:4'];
  const R_HOOK = 'G5:1 r:1 G5:1 Bb5:1 D6:2 r:2 D6:1 C6:1 Bb5:1 C6:1 D6:4';
  const R_A = [
    R_HOOK,
    'G6:2 F6:2 D6:2 F6:2 G6:8',
    'Eb6:2 D6:2 Bb5:2 D6:2 Eb6:4 D6:2 Bb5:2',
    'A5:2 C6:2 F6:2 C6:2 A5:4 r:4',
    R_HOOK,
    'G6:2 F6:2 D6:2 F6:2 G6:4 Bb6:4',
    'Eb6:2 G6:2 Bb6:2 G6:2 Eb6:4 D6:2 C6:2',
    'D6:2 F#6:2 A6:2 F#6:2 D6:8'
  ];
  const R_B = [
    'C6:4 Eb6:4 G6:4 Eb6:4',
    'D6:4 F6:4 Bb6:4 F6:4',
    'D6:4 G6:4 Bb6:4 G6:4',
    'A6:4 F#6:4 D6:4 A5:4',
    'Eb6:2 Eb6:2 G6:4 Eb6:2 C6:2 G5:4',
    'D6:2 D6:2 F6:4 D6:2 Bb5:2 F5:4',
    'F#6:2 A6:2 F#6:2 D6:2 A5:2 D6:2 F#6:4',
    'A6:8 r:4 A5:2 D6:2'
  ];
  const R_C = ['G5:8 D5:8', 'Eb5:8 Bb4:8', 'A5:8 F5:8', 'F#5:4 A5:4 D6:8'];

  // =====================================================================
  // 喫煙所「SMOKING AREA」(イ短調〜ト長調 BPM104・ジャズ/ファンク風)
  // =====================================================================
  const M_A = [
    'r:2 E5:2 G5:2 A5:2 C6:4 A5:2 G5:2',
    'F#5:4 A5:2 C6:2 B5:2 A5:2 F#5:4',
    'G5:2 B5:2 D6:4 F#6:2 D6:2 B5:4',
    'E6:4 D6:2 C6:2 B5:4 G5:4',
    'F#5:2 A5:2 C6:4 A5:2 F#5:2 A5:4',
    'B5:2 D#6:2 F#6:4 A6:2 F#6:2 D#6:4',
    'E6:4 D6:2 B5:2 G5:4 B5:4',
    'G#5:2 B5:2 D6:4 E6:2 D6:2 B5:2 G#5:2'
  ];
  const M_B = [
    'A5:4 C6:4 E6:4 C6:4',
    'G5:4 B5:4 D6:4 B5:4',
    'F5:4 A5:4 C6:4 A5:4',
    'B5:2 D6:2 F6:4 D6:2 B5:2 G5:4',
    'E6:4 G6:4 B6:4 G6:4',
    'C6:4 A5:4 F5:4 A5:4',
    'D6:4 F#6:4 A6:4 F#6:4',
    'G#6:4 E6:4 B5:4 D6:4'
  ];

  // =====================================================================
  // 西武前「SEIBU BREEZE」(変ロ長調 BPM126・シティポップ風)
  // =====================================================================
  const B_INTRO = ['r:8 D6:2 F6:2 A6:4', 'C6:4 A5:4 F5:4 r:4'];
  const B_A = [
    'D6:2 F6:2 A6:4 F6:2 D6:2 Bb5:4',
    'G5:2 Bb5:2 D6:4 F6:4 D6:4',
    'Eb6:4 D6:2 C6:2 G5:4 Bb5:4',
    'A5:2 C6:2 Eb6:4 C6:2 A5:2 F5:4',
    'D6:2 F6:2 A6:4 Bb6:2 A6:2 F6:4',
    'G6:4 F6:2 D6:2 Bb5:4 D6:4',
    'Eb6:4 G6:4 Bb6:4 G6:4',
    'A5:2 C6:2 Eb6:2 F6:2 A6:8'
  ];
  const B_B = [
    'G5:2 Bb5:2 D6:4 G6:4 Bb6:4',
    'F6:4 A6:4 C6:4 A5:4',
    'Bb5:4 D6:4 G6:4 F6:4',
    'E6:2 G6:2 Bb6:4 G6:2 E6:2 C6:4',
    'A5:4 C6:4 E6:4 A6:4',
    'F6:4 D6:4 Bb5:4 D6:4',
    'G6:4 Eb6:4 C6:4 Eb6:4',
    'C6:2 Eb6:2 F6:2 A6:2 Eb6:2 C6:2 A5:4'
  ];

  // =====================================================================
  // 勝ち「VICTORY」(ハ長調 BPM140・4小節)/ 負け「GAME OVER」(イ短調 BPM100・3小節)/ 引き分け(ニ短調 BPM110・3小節)
  // =====================================================================
  const W = ['C6:2 r:2 C6:2 r:2 C6:2 E6:2 G6:4', 'A5:4 C6:4 F6:4 A6:4', 'B5:4 D6:4 G6:4 B6:4', 'E6:2 G6:2 C7:12'];
  const L = ['A5:4 G5:4 E5:4 C5:4', 'A5:4 F5:4 D5:4 C5:4', 'E5:4 C5:4 A4:8'];
  const D = ['D5:4 F5:4 A5:4 F5:4', 'D5:4 F5:4 Bb5:4 A5:4', 'D5:2 F5:2 A5:12'];

  Object.assign(Game.Config.music.songs, {

    title: {
      name: 'INSERT COIN',
      bpm: 120,
      sections: [
        { name: 'intro', chords: ['Em', 'C', 'G', 'D'],
          melody: [{ inst: 'soft', bars: T_INTRO }],
          bass: 'half', stab: 'pad', arp: 'up', drums: ['none', 'none', 'half', FILL] },
        { name: 'A', loop: true, chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'D', 'B7'],
          melody: [{ inst: 'lead', bars: T_A }],
          bass: ['syncop', 'syncop', 'syncop', 'syncop', 'syncop', 'syncop', 'syncop', 'drive'], stab: 'offbeat',
          drums: ['rockC', 'half', 'half', 'half', 'half', 'half', 'half', FILL] },
        { name: 'B', chords: ['C', 'D', 'Bm', 'Em', 'C', 'D', 'B7', 'B7'],
          melody: [{ inst: 'bright', bars: T_B }],
          bass: 'octave', stab: 'pad', arp: 'up',
          drums: ['rockC', ROCK, ROCK, ROCK, ROCK, ROCK, ROCK, FILL] },
        { name: 'A2', chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'D', 'B7'],
          melody: [{ inst: 'lead', bars: T_A }, { inst: 'harm', bars: T_A, transpose: -12, vol: 0.8 }],
          bass: ['syncop', 'syncop', 'syncop', 'syncop', 'syncop', 'syncop', 'syncop', 'drive'], stab: 'push', arp: 'up',
          drums: ['rockC', ROCK, ROCK, ROCK, ROCK, ROCK, ROCK, FILL] }
      ]
    },

    select: {
      name: 'CHOOSE YOUR FIGHTER',
      bpm: 138,
      sections: [
        { name: 'intro', chords: ['G', 'D'],
          melody: [{ inst: 'bright', bars: S_INTRO }],
          bass: 'drive', stab: 'offbeat', drums: ['hats', FILL] },
        { name: 'A', loop: true, chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'Am', 'D'],
          melody: [{ inst: 'bright', bars: S_A }],
          bass: ['drive', 'drive', 'drive', 'syncop', 'drive', 'drive', 'drive', 'syncop'], stab: 'offbeat',
          drums: ['rockC', ROCK, ROCK, ROCK, ROCK, ROCK, ROCK, FILL] },
        { name: 'B', chords: ['C', 'D', 'Bm', 'Em', 'C', 'D', 'G', 'D'],
          melody: [{ inst: 'lead', bars: S_B }, { inst: 'harm', bars: S_B, transpose: -12, vol: 0.7 }],
          bass: 'octave', stab: 'push', arp: 'up',
          drums: ['rockC', ROCK, ROCK, ROCK, ROCK, ROCK, ROCK, FILL] }
      ]
    },

    versus: {
      name: 'VERSUS',
      bpm: 192,
      gain: 1.1,
      once: true,
      sections: [
        { name: 'sting', chords: ['Em', 'B'],
          melody: [{ inst: 'lead', bars: V }, { inst: 'harm', bars: V, transpose: -12, vol: 0.8 }],
          bass: ['drive', 'drive'], stab: ['push', 'pad'], drums: ['sting1', 'sting2'] }
      ]
    },

    battleTokyo: {
      name: 'BRICK STATION',
      bpm: 132,
      sections: [
        { name: 'intro', chords: ['D', 'D', 'A', 'A'],
          melody: [{ inst: 'lead', bars: K_INTRO }],
          bass: ['drive', 'drive', 'drive', 'syncop'], stab: ['off', 'off', 'push', 'push'],
          drums: ['hats', 'hats', ROCK, FILL] },
        { name: 'A', loop: true, chords: ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A'],
          melody: [{ inst: 'lead', bars: K_A }],
          bass: 'syncop', stab: 'offbeat',
          drums: ['rockC', ROCK, ROCK, ROCK, ROCK, ROCK, ROCK, FILL] },
        { name: 'B', chords: ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'A', 'A'],
          melody: [{ inst: 'bright', bars: K_B }],
          bass: 'octave', stab: 'pad', arp: 'up',
          drums: ['rockC', ROCK, ROCK, ROCK, ROCK, ROCK, ROCK, FILL] },
        { name: 'A2', chords: ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A'],
          melody: [{ inst: 'lead', bars: K_A }, { inst: 'harm', bars: K_A, transpose: -12, vol: 0.8 }],
          bass: 'syncop', stab: 'offbeat', arp: 'up',
          drums: ['rockC', ROCK, ROCK, ROCK, ROCK, ROCK, ROCK, FILL] }
      ]
    },

    battleKaraoke: {
      name: 'NEON DOWNTOWN',
      bpm: 148,
      sections: [
        { name: 'intro', chords: ['Dm', 'A7'],
          melody: [{ inst: 'lead', bars: N_INTRO }],
          bass: 'drive', stab: 'offbeat', drums: ['hats', 'fourFill'] },
        { name: 'A', loop: true, chords: ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'A7'],
          melody: [{ inst: 'lead', bars: N_A }],
          bass: 'drive', stab: 'offbeat',
          drums: ['fourC', 'four', 'four', 'four', 'four', 'four', 'four', 'fourFill'] },
        { name: 'B', chords: ['Gm', 'F', 'Bb', 'A7', 'Gm', 'F', 'Bb', 'A7'],
          melody: [{ inst: 'bright', bars: N_B }],
          bass: 'octave', stab: 'pad', arp: 'up',
          drums: ['fourC', 'four', 'four', 'four', 'four', 'four', 'four', 'fourFill'] },
        { name: 'A2', chords: ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'A7'],
          melody: [{ inst: 'lead', bars: N_A }, { inst: 'harm', bars: N_A, transpose: -12, vol: 0.8 }],
          bass: 'drive', stab: 'offbeat', arp: 'up',
          drums: ['fourC', 'four', 'four', 'four', 'four', 'four', 'four', 'fourFill'] }
      ]
    },

    battleScramble: {
      name: 'SCRAMBLE RUSH',
      bpm: 172,
      sections: [
        { name: 'intro', chords: ['Gm', 'D'],
          melody: [{ inst: 'lead', bars: R_INTRO }],
          bass: 'drive', stab: 'off', drums: ['hats', 'fourFill'] },
        { name: 'A', loop: true, chords: ['Gm', 'Gm', 'Eb', 'F', 'Gm', 'Gm', 'Eb', 'D'],
          melody: [{ inst: 'lead', bars: R_A }],
          bass: 'drive', stab: 'offbeat',
          drums: ['fourC', 'four', 'four', 'four', 'four', 'four', 'four', 'fourFill'] },
        { name: 'B', chords: ['Cm', 'Bb', 'Gm', 'D', 'Cm', 'Bb', 'D', 'D'],
          melody: [{ inst: 'bright', bars: R_B }],
          bass: 'octave', stab: 'pad', arp: 'up',
          drums: ['fourC', 'four', 'four', 'four', 'four', 'four', 'four', 'fourFill'] },
        { name: 'break', chords: ['Gm', 'Eb', 'F', 'D'],
          melody: [{ inst: 'soft', bars: R_C }],
          bass: 'half', stab: 'pad', arp: 'up',
          drums: ['half', 'half', 'buildA', 'buildB'] },
        { name: 'A2', chords: ['Gm', 'Gm', 'Eb', 'F', 'Gm', 'Gm', 'Eb', 'D'],
          melody: [{ inst: 'lead', bars: R_A }, { inst: 'harm', bars: R_A, transpose: -12, vol: 0.8 }],
          bass: 'drive', stab: 'offbeat', arp: 'up',
          drums: ['fourC', 'four', 'four', 'four', 'four', 'four', 'four', 'fourFill'] }
      ]
    },

    battleSmoking: {
      name: 'SMOKING AREA',
      bpm: 104,
      gain: 0.93,
      inst: { soft: { cut: 3600, vib: 20, send: 0.34 } },
      sections: [
        { name: 'intro', chords: ['Am7', 'E7'],
          bass: 'walk', stab: 'comp', drums: ['half', 'grooveFill'] },
        { name: 'A', loop: true, chords: ['Am7', 'D7', 'Gmaj7', 'Cmaj7', 'F#dim', 'B7', 'Em7', 'E7'],
          melody: [{ inst: 'soft', bars: M_A }],
          bass: ['funk', 'funk', 'funk', 'funk', 'funk', 'funk', 'funk', 'walk'], stab: 'comp',
          drums: ['groove', 'groove', 'groove', 'groove', 'groove', 'groove', 'groove', 'grooveFill'] },
        { name: 'B', chords: ['Fmaj7', 'Em7', 'Dm7', 'G7', 'Cmaj7', 'Fmaj7', 'Bm7', 'E7'],
          melody: [{ inst: 'harm', bars: M_B, vol: 0.9 }],
          bass: 'walk', stab: 'comp', arp: 'down',
          drums: ['groove', 'groove', 'groove', 'groove', 'groove', 'groove', 'groove', 'grooveFill'] },
        { name: 'A2', chords: ['Am7', 'D7', 'Gmaj7', 'Cmaj7', 'F#dim', 'B7', 'Em7', 'E7'],
          melody: [{ inst: 'soft', bars: M_A }, { inst: 'soft', bars: M_A, transpose: -12, vol: 0.6 }],
          bass: ['funk', 'funk', 'funk', 'funk', 'funk', 'funk', 'funk', 'walk'], stab: 'comp', arp: 'down',
          drums: ['groove', 'groove', 'groove', 'groove', 'groove', 'groove', 'groove', 'grooveFill'] }
      ]
    },

    battleSeibu: {
      name: 'SEIBU BREEZE',
      bpm: 126,
      gain: 1.03,
      sections: [
        { name: 'intro', chords: ['Bbmaj7', 'F7'],
          melody: [{ inst: 'bright', bars: B_INTRO }],
          bass: 'funk', stab: 'push', drums: ['hats', FILL] },
        { name: 'A', loop: true, chords: ['Bbmaj7', 'Gm7', 'Cm7', 'F7', 'Bbmaj7', 'Gm7', 'Eb', 'F7'],
          melody: [{ inst: 'bright', bars: B_A }],
          bass: 'funk', stab: 'push',
          drums: ['groove', 'groove', 'groove', 'groove', 'groove', 'groove', 'groove', 'grooveFill'] },
        { name: 'B', chords: ['Ebmaj7', 'Dm7', 'Gm7', 'C7', 'Fmaj7', 'Bbmaj7', 'Cm7', 'F7'],
          melody: [{ inst: 'lead', bars: B_B }],
          bass: 'syncop', stab: 'offbeat', arp: 'up',
          drums: ['rockC', ROCK, ROCK, ROCK, ROCK, ROCK, ROCK, FILL] },
        { name: 'A2', chords: ['Bbmaj7', 'Gm7', 'Cm7', 'F7', 'Bbmaj7', 'Gm7', 'Eb', 'F7'],
          melody: [{ inst: 'bright', bars: B_A }, { inst: 'harm', bars: B_A, transpose: -12, vol: 0.8 }],
          bass: 'funk', stab: 'push', arp: 'up',
          drums: ['rockC', ROCK, ROCK, ROCK, ROCK, ROCK, ROCK, FILL] }
      ]
    },

    win: {
      name: 'VICTORY',
      bpm: 140,
      once: true,
      sections: [
        { name: 'fanfare', chords: ['C', 'F', 'G', 'C'],
          melody: [{ inst: 'lead', bars: W }, { inst: 'harm', bars: W, transpose: -12, vol: 0.8 }],
          bass: ['drive', 'drive', 'drive', 'hold'], stab: ['push', 'push', 'push', 'pad'],
          drums: ['fanfare', 'fanfare', 'fanfare', 'end'] }
      ]
    },

    lose: {
      name: 'GAME OVER',
      bpm: 100,
      once: true,
      sections: [
        { name: 'fall', chords: ['Am', 'F', 'Am'],
          melody: [{ inst: 'soft', bars: L }, { inst: 'harm', bars: L, transpose: -12, vol: 0.6 }],
          bass: ['half', 'half', 'hold'], stab: 'pad', drums: ['doom', 'doom', 'endK'] }
      ]
    },

    draw: {
      name: 'DRAW',
      bpm: 110,
      once: true,
      sections: [
        { name: 'even', chords: ['Dm', 'Bb', 'Dm'],
          melody: [{ inst: 'soft', bars: D }, { inst: 'harm', bars: D, transpose: -12, vol: 0.6 }],
          bass: ['half', 'half', 'hold'], stab: 'pad', drums: ['soft', 'soft', 'endK'] }
      ]
    }
  });

  // 音声ファイルだけで流すステージ曲(music.config.js の files)。ファイルが読み込めないときの代わりに、ふだんの対戦曲の楽譜を流す
  Game.Config.music.songs.battleKabukicho = Game.Config.music.songs.battle1;
  Game.Config.music.songs.battleKanda = Game.Config.music.songs.battle1;

  // 音声ファイルのないステージ(PHOTO・NIGHT CITY・AKIHABARA・BRAVE ROOM)の対戦曲。ステージごとに別の曲になるよう、上の楽譜の曲に別名をつけて使う
  //   (どれも、音声ファイルを使うステージとは別の曲。音声ファイルを足したら、music.config.js の files に同じ名前で書けば差し替わる)
  Game.Config.music.songs.battlePhoto = Game.Config.music.songs.battleSeibu;         // PHOTO(池袋の写真)= SEIBU BREEZE(BPM126)
  Game.Config.music.songs.battleNight = Game.Config.music.songs.battleKaraoke;       // NIGHT CITY = NEON DOWNTOWN(BPM148)
  Game.Config.music.songs.battleAkihabara = Game.Config.music.songs.battleScramble;  // AKIHABARA = SCRAMBLE RUSH(BPM172)
  Game.Config.music.songs.battleBraveRoom = Game.Config.music.songs.battleSmoking;   // BRAVE ROOM(オフィスの部屋)= SMOKING AREA(BPM104)
})();
