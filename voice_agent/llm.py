"""Claude APIとの対話（会話履歴つき）。"""

from __future__ import annotations

from anthropic import Anthropic

from .config import config


class ConversationalAgent:
    def __init__(self):
        self._client = Anthropic(api_key=config.ANTHROPIC_API_KEY)
        self._history: list[dict] = []

    def reset(self) -> None:
        self._history = []

    def ask(self, user_text: str) -> str:
        self._history.append({"role": "user", "content": user_text})

        response = self._client.messages.create(
            model=config.CLAUDE_MODEL,
            max_tokens=1024,
            system=config.SYSTEM_PROMPT,
            messages=self._history,
        )

        reply = "".join(
            block.text for block in response.content if block.type == "text"
        )
        self._history.append({"role": "assistant", "content": reply})
        return reply
