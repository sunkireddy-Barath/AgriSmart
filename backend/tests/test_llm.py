import pytest

import app.assistant.llm as llm
from app.core.errors import ServiceUnavailable


async def test_gemini_joins_all_answer_parts_and_skips_thoughts(monkeypatch):
    async def fake_post(provider, url, payload, headers, timeout):
        assert payload["generationConfig"]["thinkingConfig"] == {"thinkingBudget": 0}
        return {"candidates": [{"content": {"parts": [
            {"text": "plan the reply", "thought": True},
            {"text": "Give fresh water. "},
            {"text": "Call a vet if she still refuses food."},
        ]}}]}

    monkeypatch.setattr(llm, "_post", fake_post)
    answer = await llm.GeminiLLM("key", "gemini-flash-latest").complete("system", [{"role": "user", "content": "hi"}])
    assert answer == "Give fresh water. Call a vet if she still refuses food."


async def test_gemini_empty_answer_is_unavailable(monkeypatch):
    async def fake_post(*args, **kwargs):
        return {"candidates": [{"finishReason": "MAX_TOKENS", "content": {}}]}

    monkeypatch.setattr(llm, "_post", fake_post)
    with pytest.raises(ServiceUnavailable):
        await llm.GeminiLLM("key", "m").complete("system", [{"role": "user", "content": "hi"}])
