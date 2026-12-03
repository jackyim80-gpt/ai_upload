import sys,webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
ROOT=Path(__file__).resolve().parent
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  paths={'/':('index.html','text/html; charset=utf-8'),'/analyzer.js':('analyzer.js','text/javascript; charset=utf-8')}
  if self.path not in paths:self.send_error(404);return
  f,mime=paths[self.path];data=(ROOT/f).read_bytes();self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(data)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
url='http://127.0.0.1:'+str(server.server_port)
print('Hitachi Storage Desk 1.1 | '+url,flush=True)
print('Close this console to stop. All CSV processing stays in browser memory.',flush=True)
webbrowser.open(url)
try:server.serve_forever()
except KeyboardInterrupt:pass
finally:server.server_close()
