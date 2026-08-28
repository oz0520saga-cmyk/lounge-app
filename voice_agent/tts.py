"""音声合成（Text-to-Speech）。

デフォルトはオフラインで動作する pyttsx3 を利用する。
利用可能な音声の中に日本語音声があれば自動的に選択する。
"""

from __future__ import annotations

import pyttsx3


class TextToSpeech:
    def __init__(self, rate: int = 175):
        self._engine = pyttsx3.init()
        self._engine.setProperty("rate", rate)
        self._select_japanese_voice()

    def _select_japanese_voice(self) -> None:
        for voice in self._engine.getProperty("voices"):
            languages = getattr(voice, "languages", []) or []
            name = (voice.name or "").lower()
            id_ = (voice.id or "").lower()
            if (
                "ja" in name
                or "japanese" in name
                or "ja" in id_
                or any(b"ja" in lang.lower() for lang in languages if isinstance(lang, bytes))
            ):
                self._engine.setProperty("voice", voice.id)
                return

    def speak(self, text: str) -> None:
        self._engine.say(text)
        self._engine.runAndWait()
