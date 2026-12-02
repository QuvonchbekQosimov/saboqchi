"""Optional SMTP transport for account verification and password recovery."""
import logging
import os
import smtplib
import ssl
from email.message import EmailMessage


class AccountMail:
    def __init__(self):
        self.host = os.getenv("SABOQCHI_SMTP_HOST")
        self.sender = os.getenv("SABOQCHI_SMTP_FROM")
        self.port = int(os.getenv("SABOQCHI_SMTP_PORT", "587")) if self.host else 587
        self.username = os.getenv("SABOQCHI_SMTP_USER")
        self.password = os.getenv("SABOQCHI_SMTP_PASSWORD")

    @property
    def enabled(self):
        return bool(self.host and self.sender and bool(self.username) == bool(self.password))

    def send_code(self, email: str, purpose: str, code: str):
        msg = EmailMessage()
        msg["From"] = self.sender
        msg["To"] = email
        msg["Subject"] = "Saboqchi · " + ("Emailni tasdiqlash" if purpose == "verify" else "Parolni tiklash")
        msg.set_content("Saboqchi uchun bir martalik kod:\n\n" + code + "\n\nKod 15 daqiqa amal qiladi.")
        context = ssl.create_default_context()
        try:
            transport = smtplib.SMTP_SSL(self.host, self.port, timeout=8, context=context) if self.port == 465 else smtplib.SMTP(self.host, self.port, timeout=8)
            with transport as client:
                if self.port != 465:
                    client.starttls(context=context)
                if self.username:
                    client.login(self.username, self.password)
                client.send_message(msg)
        except (OSError, smtplib.SMTPException):
            logging.getLogger(__name__).warning("Saboqchi account email could not be delivered.")
