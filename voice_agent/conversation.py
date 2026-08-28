"""ウェイクアップ後の会話ループ。"""

from __future__ import annotations

from .config import config
from .llm import ConversationalAgent
from .stt import SpeechToText
from .tts import TextToSpeech

_EXIT_PHRASES = ("終了", "バイバイ", "おやすみ", "またね")


def run_conversation(stt: SpeechToText, tts: TextToSpeech, agent: ConversationalAgent) -> None:
    agent.reset()
    tts.speak(f"はい、{config.WAKE_NAME}です。ご用件をどうぞ。")

    while True:
        heard = stt.listen_once(
            timeout=config.CONVERSATION_SILENCE_TIMEOUT_S, phrase_time_limit=15.0
        )

        if heard is None:
            tts.speak("また呼んでくださいね。")
            return

        if any(phrase in heard for phrase in _EXIT_PHRASES):
            tts.speak("またね。")
            return

        try:
            reply = agent.ask(heard)
        except Exception as exc:  # Claude APIエラー時は会話を継続できるよう通知のみ行う
            tts.speak("すみません、うまく応答できませんでした。")
            print(f"[LLMエラー] {exc}")
            continue

        tts.speak(reply)
