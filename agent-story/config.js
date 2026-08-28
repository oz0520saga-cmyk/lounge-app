// agent-story/config.js
// キャラ・オフィス素材の差し替え設定。画像は assets/sprites, assets/tiles に置く。
// ファイル名やフレーム構成を変えたらここを書き換えれば main.js は触らなくてよい。

// スプライトシートは「横一列に並んだフレーム画像」を想定(frame 0が一番左)。
// 例: frameWidth/Height=32, フレーム6枚 → 画像サイズは 192x32。
const CHARACTERS = {
  hero: {
    src: 'assets/sprites/hero.png',
    frameWidth: 32,
    frameHeight: 32,
    placeholderColor: '#f2a34d',
    animations: {
      idle: { frames: [0], fps: 2 },
      walk: { frames: [1, 2], fps: 6 },
      work: { frames: [3, 4, 5], fps: 6 },
    },
  },
  subagent: {
    src: 'assets/sprites/subagent.png',
    frameWidth: 32,
    frameHeight: 32,
    placeholderColor: '#6f9bb8',
    animations: {
      idle: { frames: [0], fps: 2 },
      walk: { frames: [1, 2], fps: 6 },
      work: { frames: [3, 4, 5], fps: 6 },
    },
  },
};

// オフィスの小物。x/y/w/h はキャンバス座標(左上原点)。
const PROPS = {
  desk:    { src: 'assets/tiles/desk.png',    x: 172, y: 96,  w: 44, h: 40, placeholderColor: '#8a6a45' },
  shelf:   { src: 'assets/tiles/shelf.png',   x: 20,  y: 30,  w: 36, h: 46, placeholderColor: '#6d5636' },
  server:  { src: 'assets/tiles/server.png',  x: 268, y: 96,  w: 34, h: 48, placeholderColor: '#3a3a3a' },
  window:  { src: 'assets/tiles/window.png',  x: 232, y: 24,  w: 40, h: 30, placeholderColor: '#3a5560' },
  meeting: { src: 'assets/tiles/meeting.png', x: 36,  y: 116, w: 44, h: 36, placeholderColor: '#7a5a3a' },
};

// 床タイル。1枚絵を敷き詰める。
const FLOOR_TILE = { src: 'assets/tiles/floor.png', size: 16, placeholderColor: '#5c4028' };

// 各ゾーンでキャラが立ち止まる座標(プロップの手前あたり)。
const ZONES = {
  desk:    { x: 178, y: 128 },
  shelf:   { x: 34,  y: 84  },
  server:  { x: 272, y: 132 },
  window:  { x: 246, y: 66  },
  meeting: { x: 48,  y: 148 },
};

const CANVAS_SIZE = { width: 320, height: 188 };
