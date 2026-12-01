from hashlib import scrypt
from hmac import compare_digest
from secrets import token_bytes


def derive(password: str, salt: bytes) -> bytes:
    return scrypt(
        password.encode("utf-8"), salt=salt, n=2**15, r=8, p=3,
        maxmem=64 * 1024 * 1024, dklen=32,
    )


def hash_password(password: str) -> str:
    salt = token_bytes(16)
    return f"scrypt-v1${salt.hex()}${derive(password, salt).hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    salt = bytes(16)
    expected = bytes(32)
    if stored is not None:
        try:
            version, salt_hex, key_hex = stored.split("$")
            if version != "scrypt-v1":
                return False
            salt = bytes.fromhex(salt_hex)
            expected = bytes.fromhex(key_hex)
        except ValueError:
            return False
    matches = compare_digest(derive(password, salt), expected)
    return stored is not None and matches
