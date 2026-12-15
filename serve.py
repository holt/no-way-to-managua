#!/usr/bin/env python3
"""Local dev server for the game: plain static files, but never cached.

Browsers cache ES modules from a bare `python3 -m http.server` for a while after a file changes,
so a reload can run a mix of old and new code. Sending no-store makes every reload pick up edits.
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    print(f'Serving on http://localhost:{port}')
    ThreadingHTTPServer(('', port), partial(Handler)).serve_forever()
