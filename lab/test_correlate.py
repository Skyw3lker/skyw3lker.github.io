"""Regression tests for the synthetic sign-in example."""

import unittest
from pathlib import Path

from correlate import analyze


def event(seconds, result="DENY", account="demo07", source="192.0.2.7"):
    minute, second = divmod(seconds, 60)
    stamp = f"2026-01-15T10:{minute:02d}:{second:02d}Z"
    return f"{stamp} | acct={account} | client={source} | result={result}"


class CorrelationTests(unittest.TestCase):
    def setUp(self):
        self.failures = [event(i * 30) for i in range(5)]

    def test_example_includes_evidence(self):
        path = Path(__file__).with_name("sample.log")
        alerts, rejected = analyze(path.read_text(encoding="utf-8").splitlines())
        self.assertEqual(len(alerts), 1)
        self.assertEqual(alerts[0]["failure_lines"], [1, 2, 3, 4, 5])
        self.assertEqual(alerts[0]["success_line"], 7)
        self.assertEqual(rejected, [{"line": 8, "reason": "unknown result"}])

    def test_boundary_is_inclusive(self):
        alerts, _ = analyze(self.failures + [event(300, "OK")])
        self.assertEqual(len(alerts), 1)

    def test_oldest_failure_expired(self):
        self.assertEqual(analyze(self.failures + [event(301, "OK")]), ([], []))

    def test_distinct_accounts_and_sources(self):
        for other in [event(200, "OK", account="demo08"),
                      event(200, "OK", source="192.0.2.8")]:
            with self.subTest(other=other):
                self.assertEqual(analyze(self.failures + [other]), ([], []))

    def test_success_resets_even_below_threshold(self):
        rows = self.failures[:4] + [event(110, "OK"), event(120), event(150, "OK")]
        self.assertEqual(analyze(rows), ([], []))

    def test_event_time_and_utc_conversion(self):
        success = event(240, "OK").replace("10:04:00Z", "14:04:00+04:00")
        alerts, _ = analyze([success] + self.failures)
        self.assertEqual(alerts[0]["success_utc"], "2026-01-15T10:04:00+00:00")
        self.assertEqual(alerts[0]["success_line"], 1)

    def test_malformed_events_are_separate_from_detections(self):
        rows = [event(0, "PENDING"), event(1, source="invalid"),
                event(2) + " | acct=duplicate", event(3).replace("Z", ""),
                "missing timestamp"]
        alerts, rejected = analyze(rows)
        self.assertFalse(alerts)
        self.assertEqual([r["line"] for r in rejected], [1, 2, 3, 4, 5])


if __name__ == "__main__":
    unittest.main()
