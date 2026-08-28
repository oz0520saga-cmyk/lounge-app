import os

from dotenv import load_dotenv

load_dotenv()


class Config:
    ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
    WAKE_NAME = os.environ.get("WAKE_NAME", "ルナ")
    CLAUDE_MODEL = os.environ.get("CLAUDE_MODEL", "claude-sonnet-5")
    SYSTEM_PROMPT = os.environ.get(
        "SYSTEM_PROMPT",
        "あなたはユーザー専属の音声アシスタントです。日本語で、簡潔かつフレンドリーに応答してください。",
    )

    # 拍手検知のチューニング用パラメータ。環境の雑音レベルに応じて調整してください。
    CLAP_SAMPLE_RATE = 16000
    CLAP_CHUNK_MS = 50
    CLAP_ENERGY_MULTIPLIER = 6.0  # 直近の背景ノイズ平均に対する倍率でスパイクを判定
    CLAP_MIN_INTERVAL_S = 0.15  # これより短い間隔の連続スパイクは同一拍手とみなす
    CLAP_MAX_INTERVAL_S = 1.2  # 2回の拍手がこの秒数以内なら「拍手セット」とみなす
    WAKE_LISTEN_TIMEOUT_S = 4.0  # 拍手後、呼び名を待つ秒数

    # 会話モード：この秒数だけユーザーの発話が無ければ待機状態に戻る
    CONVERSATION_SILENCE_TIMEOUT_S = 10.0

    def validate(self) -> None:
        if not self.ANTHROPIC_API_KEY:
            raise RuntimeError(
                "ANTHROPIC_API_KEY が設定されていません。.env ファイルを作成し、"
                "ANTHROPIC_API_KEY=... を設定してください（.env.example を参照）。"
            )


config = Config()
