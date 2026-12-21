"""MultiBot dashboard: read-only HTTP/WebSocket, no exchange credentials.
Phone mode accepts connections on trusted local Wi-Fi using a random URL token.
"""
import argparse,asyncio,http,ipaddress,json,logging,secrets,socket,threading,webbrowser
from pathlib import Path
from urllib.parse import urlsplit
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed
from websockets.http11 import Response
from websockets.datastructures import Headers
from live import Edge
ROOT=Path(__file__).resolve().parent/"web"
ASSETS={"/":("index.html","text/html; charset=utf-8"),"/app.js":("app.js","application/javascript"),
        "/style.css":("style.css","text/css"),"/vendor/lightweight-charts.js":("vendor/lightweight-charts.js","application/javascript"),
        "/vendor/LICENSE.txt":("vendor/LICENSE.txt","text/plain"),"/vendor/NOTICE.txt":("vendor/NOTICE.txt","text/plain")}

def bar(c):return [c.t,c.o,c.h,c.l,c.c,c.volume]
def payload(view,previous):
    raw=view["candles"]+((view["live"],) if view["live"] else ())
    # Repeat the forming candle so OHLC updates and missed seconds are recoverable.
    changed=[bar(c) for c in raw if previous is None or c.t>=previous]
    cursor=raw[-1].t if raw else previous
    result=view["result"]
    meta={k:view[k] for k in ("now","spot","perp","status","errors","state","reason","samples","held")}
    meta["result"]=result;meta["edge"]=view.get("edge")
    return {"initial":previous is None,"bars":changed,"marks":view["marks"],"meta":meta},cursor

def lan_ips():
    found=set()
    try:
        with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1",80)); found.add(s.getsockname()[0])
    except OSError:pass
    try:
        for i in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET):
            found.add(i[4][0])
    except OSError:pass
    return sorted(x for x in found if ipaddress.ip_address(x).is_private and not x.startswith("127."))

class Dashboard:
    def __init__(self,token=None):
        self.token=token or secrets.token_urlsafe(24)
        self.latest=None
        self.port=None
    def publish(self,v):self.latest=v
    def process(self,conn,request):
        path=urlsplit(request.path).path
        host=request.headers.get("Host","")
        try:allowed_host=host.rsplit(":",1)[1]==str(self.port) and ipaddress.ip_address(host.rsplit(":",1)[0]).version==4
        except (IndexError,ValueError):allowed_host=False
        if not allowed_host:return conn.respond(http.HTTPStatus.FORBIDDEN,"Use the printed IP address.")
        prefix="/"+self.token
        if path==prefix+"/stream":
            if request.headers.get("Origin")!="http://"+host:return conn.respond(http.HTTPStatus.FORBIDDEN,"Invalid origin")
            return None
        route=path[len(prefix):] if path.startswith(prefix+"/") else ""
        if route not in ASSETS:return conn.respond(http.HTTPStatus.NOT_FOUND,"Open the exact URL printed by the launcher.")
        file,ctype=ASSETS[route]; data=(ROOT/file).read_bytes()
        headers=Headers();headers["Content-Type"]=ctype;headers["Content-Length"]=str(len(data))
        headers["Cache-Control"]="no-store";headers["Referrer-Policy"]="no-referrer";headers["X-Content-Type-Options"]="nosniff"
        headers["Content-Security-Policy"]="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws://"+host+"; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
        return Response(200,"OK",headers,data)
    async def handler(self,ws):
        cursor=None; last=None
        try:
            while ws.close_code is None:
                v=self.latest
                if v is not None and v is not last:
                    data,cursor=payload(v,cursor);last=v
                    await ws.send(json.dumps(data,separators=(",",":"),allow_nan=False))
                await asyncio.sleep(.05)
        except ConnectionClosed:pass
    async def start(self,host,port):
        server=await serve(self.handler,host,port,process_request=self.process,max_size=1024,ping_interval=15)
        self.port=server.sockets[0].getsockname()[1]
        return server
    def url(self,ip="127.0.0.1"):return f"http://{ip}:{self.port}/{self.token}/"

async def main(args):
    stop=threading.Event(); d=Dashboard()
    engine=Edge()
    server=await d.start("0.0.0.0" if args.phone else "127.0.0.1",args.port)
    print("\nMAC: "+d.url(),flush=True)
    if args.phone:
        print("IPHONE — same trusted Wi-Fi, open one of these exact URLs in Safari:",flush=True)
        for ip in lan_ips():
            print("  "+d.url(ip),flush=True)
            try:
                import qrcode
                qr=qrcode.QRCode(border=2);qr.add_data(d.url(ip));qr.print_ascii(invert=True)
            except Exception:pass
        print("If no address appears, use your Mac's Wi-Fi IPv4 address in place of 127.0.0.1. Keep this Terminal open. Private Wi-Fi only; do not port-forward.",flush=True)
    if not args.no_browser:await asyncio.to_thread(webbrowser.open,d.url())
    try:await engine.run(d.publish,stop)
    finally:
        stop.set();server.close();await server.wait_closed()
if __name__=="__main__":
    logging.basicConfig(level=logging.INFO)
    p=argparse.ArgumentParser();p.add_argument("--phone",action="store_true");p.add_argument("--port",type=int,default=8785);p.add_argument("--no-browser",action="store_true")
    try:asyncio.run(main(p.parse_args()))
    except KeyboardInterrupt:pass
