#!/usr/bin/env python3
"""Generic livestream event bridge for YuiHime.

Forwards normalized or raw livestream events to POST /api/stream/ingest.
Platform-specific adapters (TikTok, YouTube, Twitch, ...) only need to emit
JSON matching the universal contract; this script handles delivery, retries,
optional auth, and webhook/stdio modes.

Examples:
  python3 tools/live_bridge.py --platform tiktok --json '{"type":"gift","sender":"Budi","meta":{"giftName":"Rose","count":5}}'
  echo '{"message":"hi","sender":"Sari","platform":"youtube"}' | python3 tools/live_bridge.py --stdin
  python3 tools/live_bridge.py --listen 8787
  curl -s -X POST http://127.0.0.1:8787 -d '{"message":"hi","sender":"Sari"}'

No third-party dependencies (Python 3 stdlib only).
"""

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict, Optional, Tuple

DEFAULT_BASE_URL = os.environ.get("YUIHIME_URL") or os.environ.get("YUIHIME_BASE_URL") or "http://127.0.0.1:3000"
INGEST_PATH = "/api/stream/ingest"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generic YuiHime livestream event bridge.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--json", metavar="PAYLOAD", help="Forward a single JSON payload and exit.")
    mode.add_argument("--stdin", action="store_true", help="Read one JSON payload per line from stdin.")
    mode.add_argument("--listen", nargs="?", const=8787, type=int, metavar="PORT", help="Run a webhook proxy (default port 8787).")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host for --listen (default 127.0.0.1).")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL, help="YuiHime base URL (default %(default)s).")
    parser.add_argument("--platform", default="", help="Default platform injected when the payload omits it.")
    parser.add_argument("--context", default="", help="Default context injected when the payload omits it.")
    parser.add_argument("--token", default=os.environ.get("YUIHIME_INGEST_TOKEN", ""), help="Ingest access token (x-yui-ingest-token).")
    parser.add_argument("--timeout", type=float, default=10.0, help="HTTP timeout in seconds (default 10).")
    parser.add_argument("--retries", type=int, default=2, help="Retries for network failures (default 2).")
    return parser.parse_args()


def build_payload(raw: Dict[str, Any], args: argparse.Namespace) -> Dict[str, Any]:
    payload = dict(raw)
    if args.platform and not payload.get("platform") and not payload.get("channel") and not payload.get("source"):
        payload["platform"] = args.platform
    if args.context and not payload.get("context") and not payload.get("contextId"):
        payload["context"] = args.context
    return payload


def forward(payload: Dict[str, Any], args: argparse.Namespace) -> Tuple[Optional[int], str]:
    url = args.base_url.rstrip("/") + INGEST_PATH
    body = json.dumps(payload).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if args.token:
        headers["x-yui-ingest-token"] = args.token

    attempts = max(0, args.retries) + 1
    last_error = ""
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(url, data=body, headers=headers, method="POST")
            with urllib.request.urlopen(request, timeout=args.timeout) as response:
                return response.status, response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as err:
            detail = err.read().decode("utf-8", "replace")
            return err.code, detail
        except (urllib.error.URLError, TimeoutError, OSError) as err:
            last_error = str(err)
            if attempt < attempts - 1:
                time.sleep(min(2.0, 0.25 * (attempt + 1)))
    return None, last_error or "network failure"


def emit_once(payload: Dict[str, Any], args: argparse.Namespace) -> int:
    status, detail = forward(payload, args)
    if status is None:
        print(json.dumps({"ok": False, "error": detail}))
        return 3
    ok = 200 <= status < 300
    print(json.dumps({"ok": ok, "status": status, "response": detail}))
    return 0 if ok else 2


def run_stdin(args: argparse.Namespace) -> int:
    worst = 0
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            raw = json.loads(line)
        except json.JSONDecodeError as err:
            print(json.dumps({"ok": False, "error": "invalid json: %s" % err}))
            worst = max(worst, 2)
            continue
        if not isinstance(raw, dict):
            print(json.dumps({"ok": False, "error": "payload must be a JSON object"}))
            worst = max(worst, 2)
            continue
        code = emit_once(build_payload(raw, args), args)
        if code != 0:
            worst = max(worst, code)
    return worst


def make_handler(args: argparse.Namespace):
    class Handler(BaseHTTPRequestHandler):
        def _reply(self, status: int, body: str) -> None:
            data = body.encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self) -> None:
            self._reply(200, json.dumps({
                "ok": True,
                "usage": "POST JSON livestream events to this endpoint; they are forwarded to %s%s" % (
                    args.base_url.rstrip("/"), INGEST_PATH),
            }))

        def do_POST(self) -> None:
            length = int(self.headers.get("Content-Length") or 0)
            raw_body = self.rfile.read(length) if length > 0 else b"{}"
            try:
                raw = json.loads(raw_body.decode("utf-8", "replace"))
            except json.JSONDecodeError as err:
                self._reply(400, json.dumps({"ok": False, "error": "invalid json: %s" % err}))
                return
            if not isinstance(raw, dict):
                self._reply(400, json.dumps({"ok": False, "error": "payload must be a JSON object"}))
                return
            status, detail = forward(build_payload(raw, args), args)
            if status is None:
                self._reply(502, json.dumps({"ok": False, "error": detail}))
                return
            self._reply(status, detail)

        def log_message(self, fmt: str, *values: Any) -> None:
            sys.stderr.write("[live_bridge] %s - %s\n" % (self.address_string(), fmt % values))

    return Handler


def run_listen(args: argparse.Namespace) -> int:
    server = ThreadingHTTPServer((args.host, args.listen), make_handler(args))
    print("[live_bridge] listening on http://%s:%d -> %s%s" % (
        args.host, args.listen, args.base_url.rstrip("/"), INGEST_PATH), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


def main() -> int:
    args = parse_args()
    if args.json:
        try:
            raw = json.loads(args.json)
        except json.JSONDecodeError as err:
            print(json.dumps({"ok": False, "error": "invalid json: %s" % err}))
            return 2
        if not isinstance(raw, dict):
            print(json.dumps({"ok": False, "error": "payload must be a JSON object"}))
            return 2
        return emit_once(build_payload(raw, args), args)
    if args.stdin:
        return run_stdin(args)
    return run_listen(args)


if __name__ == "__main__":
    sys.exit(main())