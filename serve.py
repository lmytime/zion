#!/usr/bin/env python3
"""Development server for the Grotrian diagram app.

    python3 serve.py            # http://localhost:8000/
    python3 serve.py 9000       # pick another port

Serves `app/` at the root, so what you see locally is exactly what a static
host pointed at that folder will serve.  Sends no-store, so edits to the ES
modules show up on reload instead of coming back from the browser's module
cache; any ordinary static server will do for deployment.
"""

import functools
import http.server
import os
import socketserver
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'app')


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()

    def log_message(self, fmt, *args):  # keep the console quiet
        pass


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    if not os.path.isdir(ROOT):
        raise SystemExit(f'no app/ directory beside {__file__}')
    handler = functools.partial(Handler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('', port), handler) as httpd:
        print(f'Grotrian diagrams: http://localhost:{port}/')
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print()


if __name__ == '__main__':
    main()
