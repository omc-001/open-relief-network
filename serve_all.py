import http.server, threading, functools

class CORSHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        super().end_headers()
    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

def serve(port, directory):
    handler = functools.partial(CORSHandler, directory=directory)
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"Serving {directory} on http://127.0.0.1:{port} (CORS enabled)")
        httpd.serve_forever()

for port, folder in [(8080, "sites/relief-coord"), (8081, "sites/shelter-grid"), (8082, "sites/med-dispatch")]:
    threading.Thread(target=serve, args=(port, folder), daemon=True).start()

input("All 3 nodes running with CORS. Keep this terminal open. Press Enter to stop...\n")
