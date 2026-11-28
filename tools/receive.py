"""รับไฟล์คลิปจากสคริปต์อัดในเบราว์เซอร์: python tools/receive.py OUT.webm [--port 4800]
ฟังเฉพาะ 127.0.0.1 รับครั้งเดียวแล้วปิด"""
import argparse
from http.server import BaseHTTPRequestHandler, HTTPServer

ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--port", type=int, default=4800)
args = ap.parse_args()


class H(BaseHTTPRequestHandler):
    def cors(self):
        origin = self.headers.get("origin", "")
        if origin.startswith(("http://localhost:", "http://127.0.0.1:")):
            self.send_header("access-control-allow-origin", origin)
            self.send_header("access-control-allow-methods", "POST")
            self.send_header("access-control-allow-headers", "content-type")

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.end_headers()

    def do_POST(self):
        n = int(self.headers.get("content-length") or 0)
        with open(args.out, "wb") as f:
            f.write(self.rfile.read(n))
        self.send_response(200)
        self.cors()
        self.end_headers()
        self.wfile.write(b"ok")
        print(f"saved {n} bytes -> {args.out}", flush=True)
        self.server.done = True


srv = HTTPServer(("127.0.0.1", args.port), H)
srv.done = False
print(f"waiting on http://127.0.0.1:{args.port}/", flush=True)
while not srv.done:
    srv.handle_request()
