"""Verify configured OpenRouter models before building on them (and on demo morning).

`python -m desktwin.scripts.smoke_openrouter` checks, per configured model: the ID exists, a
zero-data-retention endpoint exists, strict JSON output works, tool calling works (agent), latency.
Sends only synthetic prompts, no user data.
"""

import json
import time

import httpx
from openai import OpenAI

from desktwin.config import settings

ROUTE_SCHEMA = {
    "name": "route_decision",
    "strict": True,
    "schema": {
        "type": "object",
        "properties": {
            "route": {"type": "string", "enum": ["data", "coach", "out_of_scope", "red_flag"]},
            "language": {"type": "string", "enum": ["tr", "en"]},
        },
        "required": ["route", "language"],
        "additionalProperties": False,
    },
}
TOOL = {
    "type": "function",
    "function": {
        "name": "get_metric",
        "description": "Get a metric for the current user over a date range.",
        "parameters": {
            "type": "object",
            "properties": {
                "metric": {"type": "string", "enum": ["posture_ok_pct", "blink_rate_avg"]},
                "start": {"type": "string"},
                "end": {"type": "string"},
            },
            "required": ["metric", "start", "end"],
            "additionalProperties": False,
        },
    },
}


def main() -> None:
    headers = {"Authorization": f"Bearer {settings.openrouter_api_key}"}
    base = settings.openrouter_base_url
    with httpx.Client(timeout=30) as http:
        catalog = {m["id"]: m for m in http.get(f"{base}/models", headers=headers).json()["data"]}
        zdr_resp = http.get(f"{base}/endpoints/zdr", headers=headers)
    zdr_models = (
        {e.get("model_id") or e.get("model") for e in zdr_resp.json().get("data", [])} if zdr_resp.is_success else None
    )

    client = OpenAI(base_url=base, api_key=settings.openrouter_api_key)
    roles = {
        "router": settings.model_router,
        "agent": settings.model_agent,
        "nudge": settings.model_nudge,
        "insight": settings.model_insight,
        "judge": settings.model_judge,
    }
    for role, model in roles.items():
        print(f"\n[{role}] {model}")
        # Meta Muse models always reason: low effort + headroom, or content comes back empty.
        reasoning = {"reasoning": {"effort": "low"}} if model.startswith("meta/") else {}
        if model not in catalog:
            similar = [m for m in catalog if model.split("/")[-1].split("-")[0] in m][:8]
            print(f"  ID: NOT FOUND. Similar: {similar}")
            continue
        params = catalog[model].get("supported_parameters", [])
        print(f"  ID: ok | tools={'tools' in params} | structured_outputs={'structured_outputs' in params}")
        print(f"  ZDR endpoint: {'unknown' if zdr_models is None else model in zdr_models}")

        t0 = time.perf_counter()
        try:
            r = client.chat.completions.create(
                model=model,
                messages=[{"role": "user", "content": "Bu hafta duruşum toplantılarda nasıldı?"}],
                response_format={"type": "json_schema", "json_schema": ROUTE_SCHEMA},
                extra_body={"provider": {"require_parameters": True}, **reasoning},
                max_tokens=1500,
            )
            print(f"  strict JSON: {json.loads(r.choices[0].message.content)} ({time.perf_counter() - t0:.1f}s)")
        except Exception as exc:
            print(f"  strict JSON: FAILED {type(exc).__name__}: {str(exc)[:160]}")

        if role == "agent":
            t0 = time.perf_counter()
            try:
                r = client.chat.completions.create(
                    model=model,
                    messages=[
                        {"role": "user", "content": "What was my posture-in-range % from 2026-11-28 to 2026-12-05?"}
                    ],
                    tools=[TOOL],
                    extra_body={"provider": {"require_parameters": True}, **reasoning},
                    max_tokens=1500,
                )
                calls = r.choices[0].message.tool_calls or []
                print(
                    f"  tool call: {[(c.function.name, c.function.arguments) for c in calls]} "
                    f"({time.perf_counter() - t0:.1f}s)"
                )
            except Exception as exc:
                print(f"  tool call: FAILED {type(exc).__name__}: {str(exc)[:160]}")


if __name__ == "__main__":
    main()
