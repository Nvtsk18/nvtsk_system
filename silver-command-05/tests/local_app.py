"""Serve the existing Cloud shell against a loopback Supabase stack only."""
import argparse
import base64
import functools
import json
import os
import re
import shlex
import subprocess
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

app = Path(__file__).resolve().parents[1]

def local_server(base, key, port=0):
    if urlsplit(base).scheme not in ("http","https") or urlsplit(base).hostname not in ("localhost","127.0.0.1","::1"):
        raise ValueError("An isolated local Supabase endpoint is required")
    if not key.startswith("sb_publishable_"):
        try:
            claims=json.loads(base64.urlsafe_b64decode(key.split(".")[1]+"==="))
        except (ValueError,IndexError) as exc:
            raise ValueError("Local anonymous key required") from exc
        if claims.get("role") != "anon":
            raise ValueError("Only the local public anonymous key may be served to a browser")
    class LocalApp(SimpleHTTPRequestHandler):
        def do_GET(self):
            if urlsplit(self.path).path != "/cloud-client.js":
                return super().do_GET()
            source = (app / "cloud-client.js").read_text()
            for name, value in (("cloudUrl", base), ("cloudKey", key)):
                source = re.sub(r"export const "+name+r"='[^']*';", "export const "+name+"="+json.dumps(value)+";", source)
            content = source.encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript")
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)
        def log_message(self, *_):
            pass

    return ThreadingHTTPServer(("127.0.0.1",port),functools.partial(LocalApp,directory=str(app)))

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port",type=int,default=8080)
    args=parser.parse_args()
    base,key=os.getenv("API_URL"),os.getenv("ANON_KEY")
    if not (base and key):
        output=subprocess.check_output(["supabase","status","-o","env"],cwd=app.parent,text=True)
        config=dict(line.split("=",1) for line in shlex.split(output) if "=" in line)
        base,key=config["API_URL"],config.get("PUBLISHABLE_KEY") or config["ANON_KEY"]
    with local_server(base.rstrip("/"),key,args.port) as server:
        print(f"http://127.0.0.1:{server.server_port}/cloud.html",flush=True)
        server.serve_forever()
