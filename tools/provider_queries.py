"""Persistent, serialized provider admission; no automatic retries on HTTP errors."""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse


class ProviderHTTPError(RuntimeError):
    def __init__(self, message, *, status=None, retry_after=None):
        super().__init__(message)
        self.status = status
        self.retry_after = retry_after


class ProviderPaused(RuntimeError):
    pass


def timestamp(value):
    return value.isoformat().replace("+00:00", "Z")


def query_scope(url):
    """CelesTrak admission is shared across formats of the same query."""
    parsed = urlparse(url)
    query = sorted((key.upper(), value.lower()) for key, value in parse_qsl(parsed.query)
                   if key.upper() != "FORMAT")
    return urlunparse((parsed.scheme, parsed.netloc.lower(), parsed.path, "", urlencode(query), ""))


def next_allowed_at(state, url):
    # Include old URL-only ledgers so an upgrade cannot reset admission.
    scope = query_scope(url)
    values = [item.get("next_allowed_at") for key, item in state.get("urls", {}).items()
              if query_scope(key) == scope and isinstance(item, dict)]
    values.append(state.get("scopes", {}).get(scope, {}).get("next_allowed_at"))
    return max((value for value in values if value), default=None)


class ProviderQueries:
    """One shared request cache and durable admission ledger per update cycle.

    HTTP failures open the provider circuit until an operator explicitly resumes
    it. Network failures have exponential cooldowns. Neither force nor restart
    bypasses the admission ledger. The ledger survives rejected candidates.
    """

    def __init__(self, path, fetcher, *, now=None, dry_run=False, on_saved=None, clock=None):
        self.path = Path(path)
        self.fetcher = fetcher
        self.now = now or dt.datetime.now(dt.timezone.utc)
        self.dry_run = dry_run
        self.on_saved = on_saved
        self.clock = clock
        self.responses = {}
        self.failed = False
        self.state = self.read(self.path)

    @staticmethod
    def read(path):
        value = ProviderQueries._read(path)
        path = Path(path)
        # Older standalone exporters wrote a separate ledger. Import its cache
        # and admission limits without redownloading data in another format.
        if path.parent.name == "data-plane":
            legacy = ProviderQueries._read(path.parent.parent / path.name)
            for scope, old in legacy.get("scopes", {}).items():
                current = value.setdefault("scopes", {}).get(scope, {})
                value["scopes"][scope] = {"next_allowed_at": max(
                    old.get("next_allowed_at", ""), current.get("next_allowed_at", ""))}
            for url, old in legacy.get("urls", {}).items():
                current = value["urls"].get(url, {})
                merged = dict(old if old.get("last_attempt_at", "") > current.get("last_attempt_at", "") else current)
                cached = max((old, current), key=lambda item: item.get("last_success_at", ""))
                for key in ("response", "response_at", "last_success_at"):
                    if key in cached:
                        merged[key] = cached[key]
                merged["next_allowed_at"] = max(old.get("next_allowed_at", ""), current.get("next_allowed_at", ""))
                value["urls"][url] = merged
            resumed_at = value.get("operator_resume", {}).get("at", "")
            legacy_attempt = max((item.get("last_attempt_at", "") for item in legacy["urls"].values()), default="")
            if legacy.get("blocked") and resumed_at <= legacy_attempt:
                value.update(blocked=True, error=legacy.get("error"))
        return value

    @staticmethod
    def _read(path):
        path = Path(path)
        try:
            value = json.loads(path.read_text(encoding="utf-8-sig"))
            if not isinstance(value, dict):
                raise ValueError("expected a JSON object")
            for field in ("urls", "scopes"):
                entries = value.get(field, {})
                if not isinstance(entries, dict) or not all(isinstance(item, dict) for item in entries.values()):
                    raise ValueError(f"expected an object of records in '{field}'")
            value.setdefault("urls", {})
            return value
        except FileNotFoundError:
            return {"urls": {}, "blocked": False}
        except (ValueError, OSError) as exc:
            raise ProviderPaused(f"Provider admission state is unreadable at {path}: {exc}") from exc

    @staticmethod
    def write(path, state):
        from tools.satellite_data_tools import atomic_write_text
        atomic_write_text(Path(path), json.dumps(state, indent=2), backup=False, durable=True)

    def save(self):
        if self.dry_run:
            return
        self.write(self.path, self.state)
        if self.on_saved:
            self.on_saved(self.path)

    def __call__(self, url, headers=None):
        if self.dry_run:
            return self._query(url, headers)
        from tools.satellite_data_plane import _data_plane_lock
        with _data_plane_lock(self.path.parent / "provider-lock"):
            self.state = self.read(self.path)
            return self._query(url, headers)

    def cached(self, url, headers=None):
        """Explicit cache-only replay for candidate activation; never query."""
        if self.failed or self.state.get("blocked"):
            raise ProviderPaused(self.state.get("error") or "Provider queries are paused pending investigation.")
        entry = self.state["urls"].get(url, {})
        cached = entry.get("response")
        if (entry.get("failures") or not isinstance(cached, dict)
                or cached.get("url") != url or cached.get("status") != 200):
            raise ProviderPaused(f"No accepted cached response for {url}")
        from tools.satellite_data_tools import FetchResponse
        return FetchResponse(**cached, received_at=entry.get("response_at") or entry.get("last_success_at"))

    def _query(self, url, headers=None):
        if self.clock:
            self.now = self.clock()
        if url in self.responses:
            return self.responses[url]
        if self.failed or self.state.get("blocked"):
            raise ProviderPaused(self.state.get("error") or "Provider queries are paused pending investigation.")
        item = self.state["urls"].get(url, {})
        next_allowed = next_allowed_at(self.state, url)
        if next_allowed and dt.datetime.fromisoformat(next_allowed.replace("Z", "+00:00")) > self.now:
            cached = item.get("response")
            if isinstance(cached, dict) and not item.get("failures"):
                response = self.cached(url)
                self.responses[url] = response
                return response
            raise ProviderPaused(f"Provider query deferred until {next_allowed}: {url}")
        hours = 24 if urlparse(url).path.endswith("satcat.csv") else 2
        item = {**item, "last_attempt_at": timestamp(self.now),
                "next_allowed_at": timestamp(self.now + dt.timedelta(hours=hours))}
        self.state["urls"][url] = item
        scope = query_scope(url)
        self.state.setdefault("scopes", {})[scope] = {"next_allowed_at": item["next_allowed_at"]}
        # Persist admission before contacting the provider, including across crashes.
        self.save()
        try:
            response = self.fetcher(url, headers=headers)
            if response.status not in (200, 304):
                raise ProviderHTTPError(f"HTTP {response.status}: {url}", status=response.status,
                                        retry_after=response.headers.get("retry-after"))
        except Exception as exc:
            self.failed = True
            failures = int(item.get("failures", 0)) + 1
            delay = min(24 * 3600, 2 * 3600 * 2 ** min(failures - 1, 4))
            retry_after = getattr(exc, "retry_after", None)
            if retry_after:
                from email.utils import parsedate_to_datetime
                try:
                    delay = max(delay, float(retry_after))
                except ValueError:
                    try:
                        delay = max(delay, (parsedate_to_datetime(retry_after) - self.now).total_seconds())
                    except (TypeError, ValueError, OverflowError):
                        pass
            delay = max(hours * 3600, delay)
            item.update(failures=failures, next_allowed_at=timestamp(self.now + dt.timedelta(seconds=delay)))
            self.state["scopes"][scope]["next_allowed_at"] = item["next_allowed_at"]
            self.state.update(error=str(exc)[:2000], blocked=getattr(exc, "status", None) is not None)
            self.save()
            raise
        received_at = self.clock() if self.clock else self.now
        item.update(failures=0, status=response.status, last_success_at=timestamp(received_at),
                    next_allowed_at=timestamp(received_at + dt.timedelta(hours=hours)))
        self.state["scopes"][scope]["next_allowed_at"] = item["next_allowed_at"]
        if response.status == 200:
            item.pop("response", None)
            item.pop("response_at", None)
            if len(response.text.encode("utf-8")) <= 32 * 1024 * 1024:
                item["response_at"] = timestamp(received_at)
                item["response"] = {"url": url, "text": response.text, "status": response.status,
                                    "headers": response.headers, "not_modified": False}
        self.state.pop("error", None)
        self.responses[url] = response
        self.save()
        return response
