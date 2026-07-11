"""TAF Robot Framework listener — reports keyword progress over TCP for sequence table highlighting."""
from __future__ import annotations

import json
import os
import socket
from typing import Any


class TafRunListener:
    ROBOT_LISTENER_API_VERSION = "3"

    def __init__(self) -> None:
        self._sock: socket.socket | None = None
        port = os.environ.get("TAF_PROGRESS_PORT")
        if port:
            try:
                self._sock = socket.create_connection(("127.0.0.1", int(port)), timeout=2)
            except OSError:
                self._sock = None

    def _send(self, event: str, payload: dict[str, Any]) -> None:
        if not self._sock:
            return
        try:
            msg = json.dumps({"event": event, **payload}, ensure_ascii=False) + "\n"
            self._sock.sendall(msg.encode("utf-8"))
        except OSError:
            pass

    def start_keyword(self, data: Any, _result: Any) -> None:
        if getattr(data, "type", "") not in ("KEYWORD", "SETUP", "TEARDOWN"):
            return
        self._send(
            "keywordStart",
            {
                "line": getattr(data, "lineno", None),
                "name": getattr(data, "name", ""),
                "source": str(getattr(data, "source", "") or ""),
            },
        )

    def end_keyword(self, data: Any, result: Any) -> None:
        if getattr(data, "type", "") not in ("KEYWORD", "SETUP", "TEARDOWN"):
            return
        self._send(
            "keywordEnd",
            {
                "line": getattr(data, "lineno", None),
                "name": getattr(data, "name", ""),
                "status": str(getattr(result, "status", "PASS")),
                "source": str(getattr(data, "source", "") or ""),
            },
        )

    def close(self) -> None:
        if self._sock:
            try:
                self._sock.close()
            except OSError:
                pass
            self._sock = None
