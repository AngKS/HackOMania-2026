from __future__ import annotations

import logging
import os

from dotenv import load_dotenv
from opentelemetry import metrics, trace
from opentelemetry.exporter.otlp.proto.http.metric_exporter import OTLPMetricExporter
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

load_dotenv()

_SERVICE_NAME = os.getenv("OTEL_SERVICE_NAME", "truthstake-api")
_OTLP_ENDPOINT = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://localhost:4318")
_OTLP_HEADERS = {}

# ClickHouse Cloud requires basic auth on the OTLP endpoint
_ch_user = os.getenv("CLICKHOUSE_USER")
_ch_pass = os.getenv("CLICKHOUSE_PASSWORD")
if _ch_user and _ch_pass:
    import base64

    _creds = base64.b64encode(f"{_ch_user}:{_ch_pass}".encode()).decode()
    _OTLP_HEADERS["Authorization"] = f"Basic {_creds}"

_resource = Resource.create({"service.name": _SERVICE_NAME})

# Module-level providers (set during init, used during shutdown)
_tracer_provider: TracerProvider | None = None
_meter_provider: MeterProvider | None = None

# ── App-level metrics ────────────────────────────────────────────────

_meter = metrics.get_meter(_SERVICE_NAME)

votes_placed_total = _meter.create_counter(
    "votes_placed_total",
    description="Total number of votes placed",
)
settlements_total = _meter.create_counter(
    "settlements_total",
    description="Total number of rounds settled",
)
auth_logins_total = _meter.create_counter(
    "auth_logins_total",
    description="Total number of user logins",
)
vote_stake_histogram = _meter.create_histogram(
    "vote_stake_amount",
    description="Distribution of credit stakes per vote",
    unit="credits",
)
settlement_duration_histogram = _meter.create_histogram(
    "settlement_duration_seconds",
    description="Time taken to settle a round",
    unit="s",
)


# ── Init / Shutdown ──────────────────────────────────────────────────


def init_telemetry(app) -> None:
    """Initialise OpenTelemetry traces, metrics, and logging. Call once at startup."""
    global _tracer_provider, _meter_provider

    # Traces
    span_exporter = OTLPSpanExporter(
        endpoint=f"{_OTLP_ENDPOINT}/v1/traces",
        headers=_OTLP_HEADERS,
    )
    _tracer_provider = TracerProvider(resource=_resource)
    _tracer_provider.add_span_processor(BatchSpanProcessor(span_exporter))
    trace.set_tracer_provider(_tracer_provider)

    # Metrics
    metric_exporter = OTLPMetricExporter(
        endpoint=f"{_OTLP_ENDPOINT}/v1/metrics",
        headers=_OTLP_HEADERS,
    )
    reader = PeriodicExportingMetricReader(metric_exporter, export_interval_millis=15000)
    _meter_provider = MeterProvider(resource=_resource, metric_readers=[reader])
    metrics.set_meter_provider(_meter_provider)

    # Auto-instrument FastAPI
    FastAPIInstrumentor.instrument_app(app)

    # Structured logging
    _setup_logging()


def shutdown_telemetry() -> None:
    """Flush and shut down all telemetry providers."""
    if _tracer_provider:
        _tracer_provider.shutdown()
    if _meter_provider:
        _meter_provider.shutdown()


def _setup_logging() -> None:
    """Configure the root logger with a structured format."""
    fmt = logging.Formatter(
        "[%(asctime)s] %(levelname)s %(name)s — %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    handler = logging.StreamHandler()
    handler.setFormatter(fmt)

    root = logging.getLogger()
    root.setLevel(os.getenv("OTEL_LOG_LEVEL", "INFO").upper())
    root.addHandler(handler)


def get_tracer(name: str) -> trace.Tracer:
    return trace.get_tracer(name)


def get_meter(name: str) -> metrics.Meter:
    return metrics.get_meter(name)
