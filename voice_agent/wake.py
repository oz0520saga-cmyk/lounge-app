"""拍手2回 + 呼び名で起動するウェイクワード検知。

マイク入力のエネルギー（音量）を常時監視し、背景ノイズに対して
急激なスパイクが短時間に2回続けて発生したら「拍手」とみなす。
拍手を検知したら、直後の発話を音声認識し、設定された呼び名が
含まれているかを確認する。
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field

import numpy as np
import sounddevice as sd

from .config import config
from .stt import SpeechToText


@dataclass
class _ClapState:
    background_energy: float = 0.0
    initialized: bool = False
    spike_timestamps: list = field(default_factory=list)


class ClapWakeDetector:
    def __init__(self, stt: SpeechToText):
        self._stt = stt
        self._sample_rate = config.CLAP_SAMPLE_RATE
        self._chunk_size = int(self._sample_rate * config.CLAP_CHUNK_MS / 1000)

    def _is_spike(self, energy: float, state: _ClapState) -> bool:
        if not state.initialized:
            state.background_energy = energy
            state.initialized = True
            return False

        is_spike = energy > state.background_energy * config.CLAP_ENERGY_MULTIPLIER

        # 背景ノイズはスパイク以外のときだけ緩やかに更新する
        if not is_spike:
            state.background_energy = (
                0.95 * state.background_energy + 0.05 * energy
            )
        # 無音に近すぎるとゼロ除算的に敏感になりすぎるため下限を設ける
        state.background_energy = max(state.background_energy, 1e-6)

        return is_spike

    def _wait_for_double_clap(self) -> None:
        """拍手が2回連続で検知されるまでブロックする。"""
        state = _ClapState()

        with sd.InputStream(
            samplerate=self._sample_rate,
            channels=1,
            blocksize=self._chunk_size,
            dtype="float32",
        ) as stream:
            while True:
                block, _ = stream.read(self._chunk_size)
                energy = float(np.mean(np.square(block)))
                now = time.monotonic()

                if self._is_spike(energy, state):
                    # 直前のスパイクと近すぎる場合は同一拍手の一部として無視
                    if (
                        state.spike_timestamps
                        and now - state.spike_timestamps[-1] < config.CLAP_MIN_INTERVAL_S
                    ):
                        continue

                    state.spike_timestamps.append(now)
                    state.spike_timestamps = [
                        t for t in state.spike_timestamps
                        if now - t <= config.CLAP_MAX_INTERVAL_S
                    ]

                    if len(state.spike_timestamps) >= 2:
                        return

    def wait_for_wake(self) -> bool:
        """拍手2回 + 呼び名の発話を検知したら True を返す（ブロッキング）。

        拍手は検知したが呼び名が聞き取れなかった場合は False を返し、
        呼び出し側は再度 wait_for_wake() を呼んで待機を継続する想定。
        """
        self._wait_for_double_clap()

        heard = self._stt.listen_once(timeout=config.WAKE_LISTEN_TIMEOUT_S)
        if heard is None:
            return False

        return config.WAKE_NAME in heard
