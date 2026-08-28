"""音声認識（Speech-to-Text）。

デフォルトは追加のAPIキー不要な Google Web Speech API（SpeechRecognitionの
recognize_google）を利用する。ネットワーク接続が必要。
"""

from __future__ import annotations

import speech_recognition as sr


class SpeechToText:
    def __init__(self, language: str = "ja-JP"):
        self._language = language
        self._recognizer = sr.Recognizer()
        self._microphone = sr.Microphone()

        with self._microphone as source:
            self._recognizer.adjust_for_ambient_noise(source, duration=0.5)

    def listen_once(self, timeout: float | None = None, phrase_time_limit: float | None = 8.0) -> str | None:
        """マイクから1フレーズ分の音声を聞き取り、テキストに変換する。

        聞き取れなかった場合・タイムアウトした場合は None を返す。
        """
        with self._microphone as source:
            try:
                audio = self._recognizer.listen(
                    source, timeout=timeout, phrase_time_limit=phrase_time_limit
                )
            except sr.WaitTimeoutError:
                return None

        try:
            return self._recognizer.recognize_google(audio, language=self._language)
        except (sr.UnknownValueError, sr.RequestError):
            return None
