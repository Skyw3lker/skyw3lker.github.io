"""Offline sign-in correlation demo. Run with Python 3.10+ and no dependencies."""

from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from ipaddress import ip_address
from typing import Iterable

WINDOW = timedelta(minutes=5)
THRESHOLD = 5
OUTCOMES = {"OK": "success", "DENY": "failure"}


@dataclass(frozen=True)
class Event:
    time: datetime
    account: str
    source: str
    outcome: str


def parse(line: str) -> Event:
    """Normalize a fictional pipe-delimited access log. Preserve account case."""
    stamp, *fields = (part.strip() for part in line.split("|"))
    if stamp.endswith("Z"):
        stamp = stamp[:-1] + "+00:00"
    time = datetime.fromisoformat(stamp)
    if time.tzinfo is None:
        raise ValueError("missing timezone")

    values = {}
    for field in fields:
        key, _, value = field.partition("=")
        if key in values or not value:
            raise ValueError("duplicate or empty field")
        values[key] = value
    if values.keys() != {"acct", "client", "result"}:
        raise ValueError("unexpected schema")
    if values["result"] not in OUTCOMES:
        raise ValueError("unknown result")
    return Event(time.astimezone(timezone.utc), values["acct"],
                 str(ip_address(values["client"])), OUTCOMES[values["result"]])


def analyze(lines: Iterable[str]) -> tuple[list[dict], list[dict]]:
    """Process one batch in event time. Every success resets its own sequence."""
    events, alerts, rejected = [], [], []
    for number, line in enumerate(lines, start=1):
        try:
            events.append((parse(line), number))
        except ValueError as error:
            rejected.append({"line": number, "reason": str(error)})

    failures = defaultdict(deque)
    for event, number in sorted(events, key=lambda item: item[0].time):
        key = (event.account, event.source)
        recent = failures[key]
        while recent and recent[0][0] < event.time - WINDOW:
            recent.popleft()
        if event.outcome == "failure":
            recent.append((event.time, number))
            continue
        if len(recent) >= THRESHOLD:
            alerts.append({
                "account": event.account,
                "source": event.source,
                "success_utc": event.time.isoformat(),
                "failure_lines": [row for _, row in recent],
                "success_line": number,
            })
        failures.pop(key)
    return alerts, rejected


if __name__ == "__main__":
    import json
    from pathlib import Path

    sample = Path(__file__).with_name("sample.log")
    alerts, rejected = analyze(sample.read_text(encoding="utf-8").splitlines())
    print(json.dumps({"alerts": alerts, "rejected": rejected}, indent=2))
