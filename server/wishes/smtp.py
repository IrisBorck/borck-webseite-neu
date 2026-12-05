"""Single transactional message, read from stdin. No access to booking data."""
import json
import os
import smtplib
import ssl
import sys
from email.message import EmailMessage

def main():
    try:
        data = json.load(sys.stdin)
        sender = os.environ["WISH_SMTP_USER"]
        message = EmailMessage()
        message["From"] = sender
        message["To"] = data["to"]
        message["Subject"] = data["subject"]
        message.set_content(data["body"])
        smtp = smtplib.SMTP_SSL("smtp.ionos.de", 465, timeout=10, context=ssl.create_default_context())
        smtp.login(sender, os.environ["WISH_SMTP_PASSWORD"])
    except Exception:
        return 2
    try:
        smtp.send_message(message)
    except Exception:
        return 1
    finally:
        smtp.close()
    return 0

if __name__ == "__main__":
    sys.exit(main())
