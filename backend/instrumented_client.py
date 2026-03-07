from __future__ import annotations

from opentelemetry import trace
from opentelemetry.trace import StatusCode

_tracer = trace.get_tracer("clickhouse")


class InstrumentedClickHouseClient:
    """Thin wrapper around clickhouse_connect.Client that emits OTel spans."""

    def __init__(self, client):
        self._client = client

    def query(self, query_text: str, **kwargs):
        with _tracer.start_as_current_span("clickhouse.query") as span:
            span.set_attribute("db.system", "clickhouse")
            span.set_attribute("db.statement", query_text[:200])
            try:
                result = self._client.query(query_text, **kwargs)
                span.set_attribute("db.row_count", len(result.result_rows))
                return result
            except Exception as e:
                span.set_status(StatusCode.ERROR, str(e))
                span.record_exception(e)
                raise

    def insert(self, table: str, data, **kwargs):
        with _tracer.start_as_current_span("clickhouse.insert") as span:
            span.set_attribute("db.system", "clickhouse")
            span.set_attribute("db.sql.table", table)
            span.set_attribute("db.row_count", len(data) if data else 0)
            try:
                return self._client.insert(table, data, **kwargs)
            except Exception as e:
                span.set_status(StatusCode.ERROR, str(e))
                span.record_exception(e)
                raise

    def command(self, cmd: str, **kwargs):
        return self._client.command(cmd, **kwargs)

    def close(self):
        return self._client.close()
