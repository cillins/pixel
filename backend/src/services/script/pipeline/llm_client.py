"""Lightweight LLM client replacing AgentScope's ReActAgent for script analysis pipeline.

Uses openai.AsyncOpenAI directly with ModelRegistry config resolution.
Supports structured output via function calling with JSON mode fallback.
"""

import json
import logging
import os
from dataclasses import dataclass
from typing import Any, Dict, Optional, Type

import json_repair
import openai
from pydantic import BaseModel
from tenacity import retry, stop_after_attempt, wait_exponential

from src.services.provider.registry import ModelRegistry

logger = logging.getLogger(__name__)


@dataclass
class LLMResponse:
    """Response from LLMClient.chat()."""

    content: str = ""
    parsed: Optional[Dict[str, Any]] = None


class LLMClient:
    """Lightweight async LLM client using openai.AsyncOpenAI.

    Replaces AgentScope's ReActAgent + PixelAgentScopeModel for script analysis.
    Resolves API configuration from ModelRegistry with environment variable fallback.
    """

    def __init__(
        self,
        provider: Optional[str] = None,
        model_name: Optional[str] = None,
        base_url: Optional[str] = None,
        api_key: Optional[str] = None,
    ):
        self._provider = provider or "dashscope"
        self._model_name = model_name or "qwen-plus"
        self._base_url_override = base_url
        self._api_key_override = api_key

        # Resolved at first use
        self._resolved_model_name: Optional[str] = None
        self._client: Optional[openai.AsyncOpenAI] = None

    def _ensure_client(self) -> openai.AsyncOpenAI:
        """Lazily create the AsyncOpenAI client with resolved config."""
        if self._client is None:
            api_key, base_url, model_name = self._resolve_config()
            self._resolved_model_name = model_name

            client_kwargs: Dict[str, Any] = {"api_key": api_key}
            if base_url:
                client_kwargs["base_url"] = base_url

            self._client = openai.AsyncOpenAI(**client_kwargs)
            logger.info(f"LLMClient initialized: model={model_name}, base_url={base_url}")

        return self._client

    @property
    def model_name(self) -> str:
        return self._resolved_model_name or self._model_name

    def set_api_key(self, api_key: str):
        """Dynamically update the API key (for user-key mode)."""
        self._api_key_override = api_key
        # Rebuild client
        _, base_url, _ = self._resolve_config()
        client_kwargs: Dict[str, Any] = {"api_key": api_key}
        if base_url:
            client_kwargs["base_url"] = base_url
        self._client = openai.AsyncOpenAI(**client_kwargs)
        logger.debug(f"LLMClient API key updated for model {self.model_name}")

    def _resolve_config(self) -> tuple:
        """Resolve api_key, base_url, model_name from ModelRegistry + env vars.

        Returns:
            (api_key, base_url, resolved_model_name)
        """
        full_model_id = f"{self._provider}/{self._model_name}"
        service_config = ModelRegistry.get_config(full_model_id)

        resolved_model_name = self._model_name
        api_key = self._api_key_override
        base_url = self._base_url_override

        if service_config:
            if isinstance(service_config, dict):
                service_kwargs = service_config.get("kwargs", {})
            else:
                service_kwargs = service_config.kwargs

            resolved_model_name = service_kwargs.get(
                "model_name", service_kwargs.get("model", resolved_model_name)
            )

            if not api_key:
                api_key = service_kwargs.get("api_key")

            if not base_url:
                base_url = service_kwargs.get("base_url")
                if base_url and str(base_url).isupper() and not str(base_url).startswith("http"):
                    resolved = os.getenv(str(base_url))
                    if resolved:
                        base_url = resolved

        else:
            # Fallback: environment variables
            if self._provider == "dashscope" or full_model_id.startswith(("qwen", "dashscope")):
                if not api_key:
                    api_key = os.getenv("SCRIPT_DASHSCOPE_API_KEY") or os.getenv("DASHSCOPE_API_KEY")
                if not base_url:
                    base_url = os.getenv("SCRIPT_DASHSCOPE_BASE_URL") or os.getenv(
                        "DASHSCOPE_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1"
                    )
            else:
                if not api_key:
                    api_key = os.getenv("SCRIPT_OPENAI_API_KEY") or os.getenv("OPENAI_API_KEY")
                if not base_url:
                    base_url = os.getenv("SCRIPT_OPENAI_BASE_URL") or os.getenv("OPENAI_BASE_URL")

        return api_key, base_url, resolved_model_name

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
    async def chat(
        self,
        system_prompt: str,
        user_message: str,
        response_model: Optional[Type[BaseModel]] = None,
    ) -> LLMResponse:
        """Send a chat request with optional structured output.

        Args:
            system_prompt: System message content
            user_message: User message content
            response_model: Optional Pydantic model for structured output parsing

        Returns:
            LLMResponse with content (text) and parsed (dict if structured)
        """
        client = self._ensure_client()
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ]

        if response_model is None:
            return await self._call_plain(client, messages)

        # Structured output: try function calling first, then JSON mode, then raw parse
        try:
            return await self._call_with_function_calling(client, messages, response_model)
        except Exception as e:
            logger.warning(f"Function calling failed, falling back to JSON mode: {e}")

        try:
            return await self._call_with_json_mode(client, messages, response_model)
        except Exception as e:
            logger.warning(f"JSON mode failed, falling back to raw parse: {e}")

        return await self._call_plain_and_parse(client, messages, response_model)

    async def _call_plain(self, client: openai.AsyncOpenAI, messages: list) -> LLMResponse:
        """Standard chat call without structured output."""
        response = await client.chat.completions.create(
            model=self.model_name,
            messages=messages,
        )
        content = response.choices[0].message.content or ""
        return LLMResponse(content=content)

    async def _call_with_function_calling(
        self, client: openai.AsyncOpenAI, messages: list, response_model: Type[BaseModel]
    ) -> LLMResponse:
        """Structured output via function calling (Tier 1)."""
        schema = response_model.model_json_schema()
        tool_name = response_model.__name__

        response = await client.chat.completions.create(
            model=self.model_name,
            messages=messages,
            tools=[
                {
                    "type": "function",
                    "function": {
                        "name": tool_name,
                        "description": f"Return structured data as {tool_name}",
                        "parameters": schema,
                    },
                }
            ],
            tool_choice={"type": "function", "function": {"name": tool_name}},
        )

        message = response.choices[0].message
        tool_calls = message.tool_calls

        if not tool_calls or len(tool_calls) == 0:
            raise ValueError("No tool call in response")

        arguments = tool_calls[0].function.arguments
        parsed = response_model.model_validate_json(arguments)
        return LLMResponse(content=message.content or "", parsed=parsed.model_dump())

    async def _call_with_json_mode(
        self, client: openai.AsyncOpenAI, messages: list, response_model: Type[BaseModel]
    ) -> LLMResponse:
        """Structured output via JSON mode (Tier 2)."""
        json_messages = list(messages)
        json_messages.append(
            {"role": "system", "content": "Respond only with valid JSON matching the required schema."}
        )

        response = await client.chat.completions.create(
            model=self.model_name,
            messages=json_messages,
            response_format={"type": "json_object"},
        )

        content = response.choices[0].message.content or ""
        raw = json_repair.loads(content)
        parsed = response_model.model_validate(raw)
        return LLMResponse(content=content, parsed=parsed.model_dump())

    async def _call_plain_and_parse(
        self, client: openai.AsyncOpenAI, messages: list, response_model: Type[BaseModel]
    ) -> LLMResponse:
        """Plain text call with best-effort JSON parsing (Tier 3)."""
        response = await client.chat.completions.create(
            model=self.model_name,
            messages=messages,
        )
        content = response.choices[0].message.content or ""

        try:
            raw = json_repair.loads(content)
        except Exception:
            # Last resort: try to extract JSON from markdown code blocks
            raw = self._extract_json_from_text(content)

        if raw is not None:
            try:
                parsed = response_model.model_validate(raw)
                return LLMResponse(content=content, parsed=parsed.model_dump())
            except Exception as e:
                logger.warning(f"Final parse attempt failed: {e}")

        return LLMResponse(content=content)

    @staticmethod
    def _extract_json_from_text(text: str) -> Any:
        """Try to extract JSON from markdown code blocks or raw text."""
        # Try ```json ... ``` blocks
        import re

        json_block = re.search(r"```(?:json)?\s*\n(.*?)\n```", text, re.DOTALL)
        if json_block:
            try:
                return json.loads(json_block.group(1))
            except json.JSONDecodeError:
                pass

        # Try parsing the whole text
        try:
            return json_repair.loads(text)
        except Exception:
            return None
