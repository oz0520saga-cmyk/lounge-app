# Agent Story

Claude Codeのツール呼び出しを、カイロソフト風の見下ろしオフィスで働くキャラとして可視化するアプリ。

## 使い方

サーバー不要。`index.html` をブラウザで開くだけで動く。今はダミーイベントが2.6秒おきに発生し、自動再生される。

## ディレクトリ構成

```
agent-story/
├── index.html      画面の骨組み(HUD・キャンバス・ティッカーログ)
├── style.css        見た目(パネル・フォント・レイアウト)
├── config.js         ★ 素材・座標の設定はここだけ触れば良い
├── eventSource.js     イベント発生源(今はダミー。後で本物のhooksに差し替え)
├── main.js            描画・アニメーションのロジック本体
└── assets/
    ├── sprites/       キャラのスプライトシート
    └── tiles/          オフィスの小物・床タイル
```

## アセットの仕様

画像が無い間は色付きの仮ボックスで代替表示されるので、無くてもアプリは動く。差し替えると即座に見た目が変わる。

### キャラ (`assets/sprites/`)

- `hero.png`, `subagent.png`
- **横一列に並んだフレーム画像**(frame 0が一番左)。現在の設定は1フレーム32x32px、6フレーム構成:
  - frame 0: idle(待機)
  - frame 1-2: walk(歩行、2フレームで交互再生)
  - frame 3-5: work(作業中、3フレームで交互再生)
  - → 画像サイズは 192x32px
- フレームサイズやコマ数を変えたい場合は `config.js` の `CHARACTERS` を編集(`main.js`は変更不要)

### オフィスの小物 (`assets/tiles/`)

- `desk.png` / `shelf.png` / `server.png` / `window.png` / `meeting.png`: 各1枚絵(透過PNG推奨)
- `floor.png`: 床タイル1枚(デフォルト16x16、キャンバス全体に敷き詰め表示)
- 配置座標・サイズ・立ち位置は `config.js` の `PROPS` / `ZONES` で調整

## 本物のイベントと連携する

`eventSource.js` の `startSimulatedEvents` を差し替えるだけでよい。イベントの形は:

```js
{ type: 'read' | 'edit' | 'bash' | 'web' | 'task' | 'error' | 'done', zone: 'desk' | 'shelf' | 'server' | 'window' | 'meeting' | null, label: '表示テキスト' }
```

Claude Codeの hooks(PreToolUse / PostToolUse / SubagentStop など)をローカルサーバーで受けて、WebSocketやEventSourceでブラウザに配信し、受信のたびにこの形のオブジェクトを `main.js` の `handleEvent` に渡せば、そのまま本物のセッションで動く。
