from __future__ import annotations

import logging
import os
from contextlib import contextmanager

from dotenv import load_dotenv

load_dotenv()


# ── Noop metric instruments ──────────────────────────────────────────

class _NoopCounter:
    def add(self, amount, attributes=None):
        pass

class _NoopHistogram:
    def record(self, amount, attributes=None):
        pass

votes_placed_total = _NoopCounter()
settlements_total = _NoopCounter()
auth_logins_total = _NoopCounter()
vote_stake_histogram = _NoopHistogram()
settlement_duration_histogram = _NoopHistogram()


# ── Noop tracer ──────────────────────────────────────────────────────

class _NoopSpan:
    def set_attribute(self, key, value):
        pass
    def set_status(self, status, description=None):
        pass
    def record_exception(self, exception):
        pass
    def __enter__(self):
        return self
    def __exit__(self, *args):
        pass

class _NoopTracer:
    @contextmanager
    def start_as_current_span(self, name, **kwargs):
        yield _NoopSpan()

_noop_tracer = _NoopTracer()


# ── Init / Shutdown ──────────────────────────────────────────────────


def init_telemetry(app) -> None:
    """Set up structured logging only. OTel telemetry collection is disabled."""
    _setup_logging()
    print("[TELEMETRY] Disabled — using noop tracers and metrics")


def shutdown_telemetry() -> None:
    """Nothing to shut down when telemetry is disabled."""
    pass


def _setup_logging() -> None:
    """Configure the root logger with a structured format."""
    fmt = logging.Formatter(
        "[%(asctime)s] %(levelname)s %(name)s — %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    root = logging.getLogger()
    root.setLevel(os.getenv("LOG_LEVEL", "INFO").upper())

    for handler in root.handlers:
        if getattr(handler, "_truthstake_handler", False):
            handler.setFormatter(fmt)
            return

    handler = logging.StreamHandler()
    handler.setFormatter(fmt)
    handler._truthstake_handler = True
    root.addHandler(handler)


def get_tracer(name: str) -> _NoopTracer:
    return _noop_tracer


def get_meter(name: str) -> None:
    return None
