import os
import json
import time
import logging
from typing import Dict, Any, Optional, Callable
import urllib.request
import urllib.error
from ..config import settings

logger = logging.getLogger("investra.llm")

class LLMProviderUnavailableError(Exception):
    pass

class GeminiClient:
    """Configurable Google Gemini API client with deterministic fallback."""

    def __init__(self, api_key: Optional[str] = None, model_name: Optional[str] = None):
        self.api_key = api_key or settings.GEMINI_API_KEY or os.environ.get("GEMINI_API_KEY", "")
        self.model_name = model_name or settings.AI_MODEL_NAME or "gemini-1.5-pro"
        self.timeout_seconds = 12

    def is_configured(self) -> bool:
        return bool(self.api_key and len(self.api_key.strip()) > 5)

    def _mask_key(self) -> str:
        if not self.api_key:
            return "[NONE]"
        return f"{self.api_key[:4]}...{self.api_key[-3:]}"

    def generate_content(
        self,
        prompt: str,
        system_instruction: Optional[str] = None,
        temperature: float = 0.2,
        max_output_tokens: int = 2048
    ) -> Dict[str, Any]:
        """Calls the Gemini REST API with strict timeouts and error isolation."""
        if not self.is_configured():
            raise LLMProviderUnavailableError("GEMINI_API_KEY not configured. Falling back to deterministic analysis.")

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model_name}:generateContent?key={self.api_key}"
        
        contents = []
        if system_instruction:
            contents.append({
                "role": "user",
                "parts": [{"text": f"SYSTEM INSTRUCTION: {system_instruction}"}]
            })
            contents.append({
                "role": "model",
                "parts": [{"text": "Understood. I will operate strictly in accordance with these forensic instructions."}]
            })
        
        contents.append({
            "role": "user",
            "parts": [{"text": prompt}]
        })

        payload = {
            "contents": contents,
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": max_output_tokens,
                "responseMimeType": "application/json" if "json" in prompt.lower() else "text/plain"
            }
        }

        data_bytes = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=data_bytes,
            headers={"Content-Type": "application/json"},
            method="POST"
        )

        t0 = time.time()
        try:
            with urllib.request.urlopen(req, timeout=self.timeout_seconds) as resp:
                resp_data = json.loads(resp.read().decode("utf-8"))
                duration_ms = int((time.time() - t0) * 1000)

                # Extract text
                candidates = resp_data.get("candidates", [])
                if not candidates:
                    raise LLMProviderUnavailableError("Gemini returned empty candidate array")

                content_parts = candidates[0].get("content", {}).get("parts", [])
                text = "".join([p.get("text", "") for p in content_parts])

                usage_meta = resp_data.get("usageMetadata", {})
                tokens_used = usage_meta.get("totalTokenCount", 0)

                logger.info(
                    f"Gemini API invocation succeeded: model={self.model_name}, "
                    f"tokens={tokens_used}, duration={duration_ms}ms"
                )

                return {
                    "text": text,
                    "model": self.model_name,
                    "tokens_used": tokens_used,
                    "duration_ms": duration_ms,
                    "is_llm_generated": True
                }

        except urllib.error.HTTPError as e:
            status_code = e.code
            err_body = ""
            try:
                err_body = e.read().decode("utf-8")
            except Exception:
                pass

            if status_code == 429:
                logger.warning("Gemini rate limit (429) encountered. Falling back to deterministic logic.")
                raise LLMProviderUnavailableError("Gemini rate limit exceeded (HTTP 429)")
            elif status_code in (401, 403):
                logger.error(f"Gemini authentication failed (HTTP {status_code}). Check GEMINI_API_KEY.")
                raise LLMProviderUnavailableError(f"Gemini authentication failed (HTTP {status_code})")
            else:
                logger.error(f"Gemini HTTP error {status_code}: {err_body}")
                raise LLMProviderUnavailableError(f"Gemini API returned HTTP {status_code}")

        except (urllib.error.URLError, TimeoutError, OSError) as e:
            logger.warning(f"Gemini connection failure or timeout: {str(e)}")
            raise LLMProviderUnavailableError(f"Network timeout reaching Gemini: {str(e)}")
        except Exception as e:
            logger.error(f"Unexpected error calling Gemini API: {str(e)}")
            raise LLMProviderUnavailableError(f"Unexpected LLM exception: {str(e)}")

    def execute_with_fallback(
        self,
        prompt: str,
        fallback_func: Callable[[], Dict[str, Any]],
        system_instruction: Optional[str] = None,
        temperature: float = 0.2
    ) -> Dict[str, Any]:
        """Attempts Gemini API generation; seamlessly falls back to deterministic analysis if unconfigured/failed."""
        if self.is_configured():
            try:
                res = self.generate_content(prompt, system_instruction=system_instruction, temperature=temperature)
                return {
                    "status": "success",
                    "content": res["text"],
                    "is_llm_generated": True,
                    "provider": "gemini_api",
                    "model": res["model"],
                    "token_usage": res["tokens_used"],
                    "duration_ms": res["duration_ms"]
                }
            except LLMProviderUnavailableError as err:
                logger.info(f"Gemini unavailable ({str(err)}). Engaging deterministic fallback.")

        # Fallback path
        t0 = time.time()
        fallback_result = fallback_func()
        duration_ms = int((time.time() - t0) * 1000)

        return {
            "status": "success",
            "content": fallback_result.get("text", ""),
            "structured_data": fallback_result.get("data", {}),
            "is_llm_generated": False,
            "provider": "deterministic_fallback",
            "model": "rule_based_forensic_engine",
            "token_usage": 0,
            "duration_ms": duration_ms,
            "fallback_reason": "Gemini API unconfigured, offline, or rate-limited. Deterministic forensic rules applied."
        }

# Global singleton client
gemini_client = GeminiClient()
