"""自分専用の音声対話AIエージェント。

拍手を2回して呼び名を呼びかけると起動し、Claude API を使って会話する。
実行前に .env.example を .env にコピーし、ANTHROPIC_API_KEY 等を設定すること。
マイク・スピーカーが使えるローカル環境で実行する必要がある。
"""

from __future__ import annotations

from voice_agent.config import config
from voice_agent.conversation import run_conversation
from voice_agent.llm import ConversationalAgent
from voice_agent.stt import SpeechToText
from voice_agent.tts import TextToSpeech
from voice_agent.wake import ClapWakeDetector


def main() -> None:
    config.validate()

    stt = SpeechToText()
    tts = TextToSpeech()
    agent = ConversationalAgent()
    wake_detector = ClapWakeDetector(stt)

    print(f"待機中... 拍手を2回してから「{config.WAKE_NAME}」と呼びかけてください。")

    while True:
        woke = wake_detector.wait_for_wake()
        if not woke:
            continue

        run_conversation(stt, tts, agent)
        print(f"待機中... 拍手を2回してから「{config.WAKE_NAME}」と呼びかけてください。")


if __name__ == "__main__":
    main()
