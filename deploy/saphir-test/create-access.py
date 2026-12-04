"""One-time credential provisioning, run as root on the VPS."""
import getpass
import json
import os
from pathlib import Path
import secrets

if os.geteuid() != 0:
    raise SystemExit("Bitte mit sudo auf dem VPS starten.")
os.umask(0o077)
folder = Path("/etc/aquamarin-test")
folder.mkdir(mode=0o700, exist_ok=True)
if folder.is_symlink() or folder.stat().st_uid != 0 or folder.stat().st_mode & 0o077:
    raise SystemExit("Konfigurationsverzeichnis prüfen.")
path = folder / "access.env"
if path.exists():
    raise SystemExit("Zugänge sind bereits vorhanden.")
fields = {"BOOKING_USER": "pilot", "BOOKING_PASSWORD": secrets.token_hex(32)}
for role, user in [("DIRECT", "gast"), ("ADMIN", "iris")]:
    password = getpass.getpass(f"Neues separates VPS-Testpasswort für {user}: ")
    if len(password) < 24 or not password.isprintable() or password in fields.values():
        raise SystemExit("Mindestens 24 druckbare Zeichen und getrennte Passwörter erforderlich.")
    if password != getpass.getpass("Bitte wiederholen: "):
        raise SystemExit("Eingaben stimmen nicht überein.")
    fields[f"BOOKING_{role}_USER"] = user
    fields[f"BOOKING_{role}_PASSWORD"] = password
with path.open("x", encoding="utf-8") as file:
    for key, value in fields.items():
        file.write(f"{key}={json.dumps(value, ensure_ascii=False)}\n")
print("Separate Testzugänge gespeichert.")
