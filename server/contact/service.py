"""Separater Kontakt-Dienst. Nur am Loopback hinter dem eigenen HTTPS-Reverse-Proxy."""
import ipaddress
import json
import os
import re
import smtplib
import ssl
import threading
import time
from email.message import EmailMessage
from email.policy import SMTP
from email.utils import formatdate, make_msgid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAILBOX = "kontakt@nordsee-buesum-fewo.de"
SMTP_HOST = "smtp.ionos.de"
PATH = "/v1/contact"
MAX_BYTES = 24 * 1024
ALLOWED_ORIGINS = frozenset({"https://irisborck.github.io", "https://www.nordsee-buesum-fewo.de",
                             "https://nordsee-buesum-fewo.de"})
LOCAL_PART = re.compile(r"[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*")
LABEL = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?")

def checked_fields(value):
    if not isinstance(value, dict) or set(value) != {"name","email","phone","message","website"}:
        raise ValueError()
    if any(not isinstance(v, str) for v in value.values()) or value['website']:
        raise ValueError()
    for k in ('name', 'email', 'phone'):
        if any(ord(c) < 32 or ord(c) == 127 for c in value[k]):
            raise ValueError()
    value = {k:v.strip() for k,v in value.items()}
    if not 1 <= len(value['name']) <= 100 or not 1 <= len(value['message']) <= 4000:
        raise ValueError()
    if any((ord(c)<32 and c not in '\n\t\r') or ord(c)==127 for c in value['message']):
        raise ValueError()
    if value['phone'] and not re.fullmatch(r'[+0-9() ./-]{1,40}', value['phone']):
        raise ValueError()
    local, _, domain = value['email'].rpartition('@')
    if (not LOCAL_PART.fullmatch(local) or len(local)>64 or len(value['email'])>254 or
        '.' not in domain or not all(LABEL.fullmatch(s) for s in domain.split('.'))):
        raise ValueError()
    return value

def deliver(fields, password, *, host=SMTP_HOST, port=465, context=None):
    msg = EmailMessage(policy=SMTP)
    msg['From'] = f'Iris Borck · Haus Aquamarin <{MAILBOX}>'
    msg['To'] = MAILBOX
    msg['Reply-To'] = fields['email']
    msg['Subject'] = 'Kontaktanfrage · Haus Aquamarin'
    msg['Date'] = formatdate(localtime=False)
    msg['Message-ID'] = make_msgid(domain='nordsee-buesum-fewo.de')
    msg.set_content('Name: '+fields['name']+'\nTelefon: '+(fields['phone'] or 'nicht angegeben')+'\n\n'+fields['message'])
    # 250 after DATA means accepted by the relay. A later QUIT error must not
    # turn an already accepted message into a failed request and invite resends.
    client = smtplib.SMTP_SSL(host, port, timeout=12, context=context or ssl.create_default_context())
    try:
        client.login(MAILBOX, password)
        if client.send_message(msg, from_addr=MAILBOX, to_addrs=[MAILBOX]):
            raise smtplib.SMTPException()
    finally:
        client.close()

class Limiter:
    """Only expiration + counts per client, in process memory. One worker process."""
    def __init__(self, clock=time.monotonic):
        self.clock, self.entries, self.lock = clock, {}, threading.Lock()

    def accept(self, key, *, window=900, limit=5):
        with self.lock:
            now = self.clock()
            self.entries = {k:v for k,v in self.entries.items() if v[0] > now}
            until, count = self.entries.get(key, (now + window, 0))
            if count >= limit or (key not in self.entries and len(self.entries)>=2048):
                return False
            self.entries[key] = (until, count+1)
            return True

def make_handler(origins, send, limiter):
    slots = threading.BoundedSemaphore(4)
    hour = Limiter(clock=limiter.clock)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass  # no request paths, addresses or form data recorded
        def reply(self, status, result=None):
            body = b'' if result is None else json.dumps(result).encode()
            self.send_response(status)
            self.send_header('Vary','Origin')
            self.send_header('Cache-Control','no-store')
            if self.headers.get('Origin') in origins:
                self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
                self.send_header('Access-Control-Allow-Methods','POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers','Content-Type')
            self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('Content-Length',str(len(body)))
            if status == 429:
                self.send_header('Retry-After','900')
            self.end_headers()
            if body:
                self.wfile.write(body)

        def allowed(self):
            if self.path != PATH:
                self.reply(404)
                return False
            if len(self.headers.get_all('Origin',[])) != 1 or self.headers['Origin'] not in origins:
                self.reply(403)
                return False
            return True
        def do_OPTIONS(self):
            if self.allowed():
                self.reply(204)
        def do_POST(self):
            if not self.allowed():
                return
            if self.headers.get_content_type() != 'application/json':
                return self.reply(415)
            try:
                lengths = self.headers.get_all('Content-Length',[])
                if len(lengths)!=1 or not re.fullmatch('[0-9]{1,9}', lengths[0]) or self.headers.get('Transfer-Encoding'):
                    return self.reply(400)
                length = int(lengths[0])
                if length > MAX_BYTES:
                    return self.reply(413)
                # Listener is loopback only; nginx MUST overwrite X-Real-IP.
                client_ip = ipaddress.ip_address(self.headers.get('X-Real-IP',self.client_address[0]))
                key = str(ipaddress.ip_network((client_ip,64),strict=False)) if client_ip.version==6 else str(client_ip)
                if not limiter.accept(key):
                    return self.reply(429)
                raw = self.rfile.read(length)
                if len(raw) != length:
                    return self.reply(400)
                fields = checked_fields(json.loads(raw.decode('utf-8')))
                # Reject isolated Unicode surrogates before handing data to SMTP.
                for v in fields.values():
                    v.encode('utf-8')
            except (ValueError,RecursionError):
                return self.reply(422)
            if not slots.acquire(blocking=False):
                return self.reply(503)
            try:
                if not hour.accept('all', window=3600, limit=60):
                    return self.reply(503)
                send(fields)
            except Exception:
                # Never expose SMTP diagnostics: peer responses can contain PII.
                return self.reply(503)
            finally:
                slots.release()
            self.reply(200, {'accepted': True})
    return Handler

def main():
    chosen = frozenset(os.environ['CONTACT_ORIGINS'].split(','))
    password = os.environ['CONTACT_SMTP_PASSWORD']
    if not chosen or not chosen.issubset(ALLOWED_ORIGINS) or not password:
        raise SystemExit('Kontakt-Konfiguration ist unvollständig.')
    with ThreadingHTTPServer(('127.0.0.1',8790),
                             make_handler(chosen,lambda f:deliver(f,password),Limiter())) as srv:
        srv.serve_forever()

if __name__=='__main__':
    main()
