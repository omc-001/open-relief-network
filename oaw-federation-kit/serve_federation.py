import functools, http.server, sys, threading
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()
for s in (sys.argv[1:] or ["8080:sites/relief-coord","8081:sites/shelter-grid","8082:sites/med-dispatch"]):
    p,d = s.split(":",1); threading.Thread(target=lambda p=int(p),d=d: http.server.ThreadingHTTPServer(("127.0.0.1",p), functools.partial(H,directory=d)).serve_forever(), daemon=True).start()
input("Running with CORS. Press Enter to stop...\n")

