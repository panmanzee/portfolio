# Static server for dist/ that sends the same security headers as nginx (CSP incl.), so CSP violations show up in tests.
import http.server, re, sys, os
os.chdir(os.path.join(os.path.dirname(__file__), '..', 'dist'))
conf = open(os.path.join('..', 'security.conf')).read()
H = re.findall(r'add_header\s+(\S+)\s+"(.*?)"\s+always;', conf)
class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        for k, v in H: self.send_header(k, v)
        super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), Handler).serve_forever()
