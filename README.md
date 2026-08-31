## このリポジトリのアプリ

- [`voice_agent/`](./voice_agent) — 拍手で起動する音声対話AIエージェント（本README）
- [`ai_org_app/`](./ai_org_app) — AI組織（マルチエージェント）の作業工程を2Dレトロドット絵で可視化するWebアプリ

---

# 自分専用 音声対話AIエージェント

拍手を2回してから名前を呼びかけると起動し、Claude（Anthropic API）と音声で会話できる、
自分専用のパーソナルアシスタントです。マイクとスピーカーがあるローカルPCで動かします。

## 仕組み

1. マイク入力を常時監視し、音量の急な変化（拍手）を検知する
2. 拍手が2回続けて検知されたら、直後の発話を音声認識する
3. 発話に呼び名（デフォルト: 「ルナ」）が含まれていれば会話モードに入る
4. 会話モードでは、発話 → 音声認識 → Claude APIで応答生成 → 音声合成で読み上げ、を繰り返す
5. 一定時間発話が無い、または「バイバイ」「終了」等と言うと待機状態に戻る

## セットアップ

### 1. 必要なもの

- Python 3.10以上
- マイク・スピーカー
- Anthropic APIキー（https://console.anthropic.com/ で取得）
- OS側の音声認識/合成に必要なライブラリ
  - macOS: 追加設定は基本不要
  - Windows: 追加設定は基本不要
  - Linux: `sudo apt install portaudio19-dev espeak-ng ffmpeg` などが必要になる場合があります

### 2. インストール

```bash
python3 -m venv venv
source venv/bin/activate  # Windowsは venv\Scripts\activate
pip install -r requirements.txt
```

### 3. 設定

```bash
cp .env.example .env
```

`.env` を開き、以下を設定してください。

- `ANTHROPIC_API_KEY`: あなたのAnthropic APIキー
- `WAKE_NAME`: 呼びかけたい名前（例: ルナ、アレックス など）
- `SYSTEM_PROMPT`: アシスタントの性格・話し方を調整したい場合に編集

### 4. 実行

```bash
python3 main.py
```

「拍手を2回してから呼びかけてください」と表示されたら準備完了です。

## チューニング

環境の雑音レベルによって拍手検知の感度を調整したい場合は、
`voice_agent/config.py` の以下の値を編集してください。

- `CLAP_ENERGY_MULTIPLIER`: 大きくすると拍手判定が厳しくなる（誤検知が減るが、拍手も認識されにくくなる）
- `CLAP_MAX_INTERVAL_S`: 2回の拍手の間隔として許容する最大秒数

## 今後の拡張案

- 音声認識/合成をクラウドAPI（OpenAI Whisper/TTS、ElevenLabsなど）に差し替えて精度・自然さを向上
- 常駐起動（OS起動時に自動実行）
- スマートホーム連携やスケジュール管理などのツール呼び出し（Claudeのtool use機能）
- ウェイクワード検知をオフライン特化のライブラリ（例: openWakeWord）に置き換えて認識精度を向上

## 制限事項

- 音声認識はデフォルトでGoogle Web Speech API（無料・要ネット接続）を使用しています。認識精度や利用制限は保証されません。
- 音声合成（pyttsx3）は環境にインストールされている音声エンジンに依存します。日本語音声が入っていない環境では発音が不自然になることがあります。
- 拍手検知は音量スパイクによる簡易的な実装です。周囲の環境音によっては誤検知・未検知が発生します。
