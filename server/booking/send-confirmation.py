"""One private message, one recipient. Never retry a failed or uncertain handoff."""
import base64
import json
import re
import smtplib
import ssl
import sys
from email.message import EmailMessage
from email.policy import SMTP
from email.utils import formatdate


def mailbox(value):
    local, _, domain = value.rpartition('@')
    if (len(value) > 254 or len(local) > 64 or not re.fullmatch(
            r"[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*", local)
            or '.' not in domain or not all(re.fullmatch(
                r'[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?', d) for d in domain.split('.'))):
        raise ValueError()
    return value


def compose(data):
    sender, recipient = mailbox(data['from']), mailbox(data['to'])
    pdf = base64.b64decode(data['pdf'], validate=True)
    if not pdf.startswith(b'%PDF-') or not re.fullmatch('[a-f0-9]{64}', data['reference']):
        raise ValueError()
    message = EmailMessage(policy=SMTP)
    message['From'] = 'Haus Aquamarin <' + sender + '>'
    message['To'] = recipient
    message['Date'] = formatdate(usegmt=True)
    message['Subject'] = data['subject']
    message['Message-ID'] = '<' + data['reference'] + '@' + sender.split('@')[1] + '>'
    message.set_content(data['text'])
    message.add_alternative(data['html'], subtype='html')
    message.add_attachment(pdf, maintype='application', subtype='pdf',
                           filename='Aquamarin-Buchungsbestaetigung.pdf')
    return message


def deliver(data, transport=smtplib.SMTP_SSL):
    message = compose(data)
    client = transport('smtp.ionos.de', 465, timeout=12, context=ssl.create_default_context())
    try:
        client.login(data['from'], data['password'])
        if client.send_message(message, from_addr=data['from'], to_addrs=[data['to']]):
            raise RuntimeError()
    finally:
        client.close()


if __name__ == '__main__':
    try:
        deliver(json.loads(sys.stdin.buffer.read(8000000)))
    except Exception:
        sys.exit(1)
