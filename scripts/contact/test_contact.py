"""Full local HTTP -> authenticated TLS SMTP smoke test; no network outside loopback."""
import base64
import contextlib
import http.client
import json
import socketserver
import ssl
import subprocess
import tempfile
import threading
import unittest
from email import policy
from email.parser import BytesParser
from http.server import ThreadingHTTPServer
from pathlib import Path
from server.contact.service import MAILBOX, PATH, Limiter, deliver, make_handler

ORIGIN = 'https://irisborck.github.io'
FORM = dict(name='Testgast', email='gast@example.invalid', phone='', message='Frage zur Anreise.\nDanke!', website='')

class Relay(socketserver.StreamRequestHandler):
    def handle(self):
        sock = self.server.context.wrap_socket(self.request, server_side=True)
        try:
            with sock.makefile('rwb') as io:
                def line(data):
                    io.write(data + b'\r\n'); io.flush()
                line(b'220 localhost test')
                authed=False
                while raw:=io.readline():
                    cmd=raw.rstrip(b'\r\n')
                    if cmd.startswith(b'ehlo ') or cmd.startswith(b'EHLO '):
                        line(b'250-localhost'); line(b'250 AUTH PLAIN')
                    elif cmd.startswith(b'AUTH PLAIN '):
                        authed = base64.b64decode(cmd.split()[-1]) == b'\0'+MAILBOX.encode()+b'\0local-fixture'
                        line(b'235 ok' if authed else b'535 no')
                    elif cmd.lower().startswith((b'mail from:',b'rcpt to:')):
                        self.server.envelope.append(cmd.lower())
                        line(b'250 ok' if authed and MAILBOX.encode() in cmd.lower() else b'550 no')
                    elif cmd.lower()==b'data':
                        line(b'354 data')
                        body=[]
                        while (chunk:=io.readline()) not in (b'.\r\n',b''):
                            body.append(chunk)
                        if self.server.reject:
                            line(b'451 not accepted')
                        else:
                            self.server.messages.append(BytesParser(policy=policy.default).parsebytes(b''.join(body)))
                            line(b'250 accepted')
                    else:
                        line(b'250 ok')
        finally:
            sock.close()

@contextlib.contextmanager
def serving(server):
    with server:
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try: yield server.server_address[1]
        finally: server.shutdown();thread.join()

class ContactTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.stack=contextlib.ExitStack()
        cls.addClassCleanup(cls.stack.close)
        tmp=Path(cls.stack.enter_context(tempfile.TemporaryDirectory()))
        cert,key=tmp/'cert.pem',tmp/'key.pem'
        subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-noenc','-subj','/CN=localhost',
                        '-addext','subjectAltName=IP:127.0.0.1','-days','1','-out',str(cert),'-keyout',str(key)],
                        check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);tls.load_cert_chain(cert,key)
        cls.relay=socketserver.ThreadingTCPServer(('127.0.0.1',0),Relay)
        cls.relay.context=tls;cls.relay.messages=[];cls.relay.envelope=[];cls.relay.reject=False
        cls.smtp=cls.stack.enter_context(serving(cls.relay))
        cls.client=ssl.create_default_context(cafile=str(cert))
    def setUp(self):
        self.relay.messages.clear();self.relay.envelope.clear();self.relay.reject=False
        self.port=self.enterContext(serving(ThreadingHTTPServer(('127.0.0.1',0),
            make_handler({ORIGIN},lambda f:deliver(f,'local-fixture',host='127.0.0.1',port=self.smtp,context=self.client),Limiter()))))
    def post(self,data=FORM,origin=ORIGIN,method='POST',path=PATH,content='application/json'):
        conn=http.client.HTTPConnection('127.0.0.1',self.port,timeout=3)
        try:
            conn.request(method,path,body=json.dumps(data),headers={'Origin':origin,'Content-Type':content})
            res=conn.getresponse()
            return res.status,res.getheader('Access-Control-Allow-Origin'),res.read()
        finally: conn.close()
    def test_accepted(self):
        status,_,body=self.post()
        self.assertEqual(status,200);self.assertEqual(json.loads(body),{'accepted':True})
        msg,=self.relay.messages
        self.assertEqual(str(msg['Reply-To']),FORM['email'])
        self.assertEqual(msg['From'].addresses[0].addr_spec,MAILBOX)
        self.assertEqual(msg['To'].addresses[0].addr_spec,MAILBOX)
        self.assertEqual(self.relay.envelope,[f'mail from:<{MAILBOX}>'.encode(),f'rcpt to:<{MAILBOX}>'.encode()])
        self.assertIn('Frage zur Anreise.',msg.get_content())
    def test_rejected_smtp_no_success(self):
        self.relay.reject=True
        self.assertEqual(self.post(),(503,ORIGIN,b''));self.assertFalse(self.relay.messages)
    def test_origin_preflight_and_endpoint(self):
        self.assertEqual(self.post(method='OPTIONS')[:2],(204,ORIGIN))
        self.assertEqual(self.post(origin='https://example.invalid')[:2],(403,None))
        self.assertEqual(self.post(path='/somewhere')[0],404)
        self.assertEqual(self.post(content='text/plain')[0],415)
        self.assertFalse(self.relay.messages)
    def test_validation_no_mail(self):
        for change in [dict(email='invalid'),dict(message=''),dict(website='filled'),dict(name='\r\nName'),dict(to='a@example.invalid')]:
            with self.subTest(change=change): self.assertEqual(self.post(FORM|change)[0],422)
        self.assertFalse(self.relay.messages)
    def test_size_and_rate(self):
        self.assertEqual(self.post(FORM|{'message':'a'*25000})[0],413)
        for _ in range(5): self.assertEqual(self.post(FORM|{'name':''})[0],422)
        self.assertEqual(self.post()[0],429);self.assertFalse(self.relay.messages)
    def test_limiter_expires(self):
        now=[0];lim=Limiter(lambda:now[0])
        for _ in range(5): self.assertTrue(lim.accept('test'))
        self.assertFalse(lim.accept('test'));now[0]=901;self.assertTrue(lim.accept('test'))
