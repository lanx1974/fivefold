import http.server, os, time, sys
MODE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'badmode.txt')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        m = open(MODE).read().strip() if os.path.exists(MODE) else ''
        if m == '503' and not self.path.endswith('sw.js'):
            b = b"<html><body><h1>We're having a really bad day.</h1></body></html>"
            self.send_response(503); self.send_header('Content-Type', 'text/html'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        if m == 'slow' and not self.path.endswith('sw.js'): time.sleep(15)
        return super().do_GET()
os.chdir(sys.argv[1]); http.server.ThreadingHTTPServer(('', 8813), H).serve_forever()
