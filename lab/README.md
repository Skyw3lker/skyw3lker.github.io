# Sign-in correlation lab

Run locally with Python 3.10+ and the standard library. From this directory run

    python correlate.py
    python -m unittest -v

The [synthetic sample](https://github.com/Skyw3lker/Skyw3lker/blob/main/lab/sample.log) represents one fictional account. The parser checks the schema, converts timestamps to UTC and validates IP addresses. The correlator sorts the batch by event time and keeps a separate queue for each account and source IP. On success it checks for five or more denials in the prior five minutes, inclusive, then clears that pair.

Expect one alert citing lines 1–5 and 7. Line 6 has a different client. Line 8 is rejected because PENDING is outside the schema. Seven regression tests cover evidence, boundary conditions, grouping, resets, time normalization and invalid inputs.

This exercise uses a fixed batch. It does not handle persistent state or deduplicate events. Shared IPs and ordinary password mistakes can produce false positives. Investigate session and device context before drawing conclusions. The browser slider illustrates the matching sequence using fixed timestamps and a variable lookback.
