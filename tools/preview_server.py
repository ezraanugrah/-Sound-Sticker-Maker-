#!/usr/bin/env python3
"""Serves the built website (out/) on this computer for testing.

Besides the files, it accepts POST /__save/<name>: a test run in the browser can hand a finished sticker or sound
back, and it is written to the folder given as the third argument, so the file can be inspected with other tools.
With a fourth argument it also serves GET /__media/<name> from that folder, so a test run can open large test videos
that are not part of the website. It listens on this computer only. It is a test tool and is not part of the website
or the app.

Usage: preview_server.py <port> <site folder> <folder for received files> [folder with test media]
"""
import os
import re
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

port, site, received = int(sys.argv[1]), sys.argv[2], sys.argv[3]
media = sys.argv[4] if len(sys.argv) > 4 else None
NAME = r"[A-Za-z0-9_.-]{1,80}"


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        match = re.fullmatch(rf"/__media/({NAME})", path.split("?", 1)[0])
        if match and media and ".." not in match.group(1):
            return os.path.join(media, match.group(1))
        return super().translate_path(path)

    def do_POST(self):
        match = re.fullmatch(rf"/__save/({NAME})", self.path)
        if not match or ".." in match.group(1):
            self.send_error(404)
            return
        os.makedirs(received, exist_ok=True)
        data = self.rfile.read(int(self.headers.get("Content-Length", "0")))
        with open(os.path.join(received, match.group(1)), "wb") as out:
            out.write(data)
        self.send_response(204)
        self.end_headers()


ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=site)).serve_forever()
