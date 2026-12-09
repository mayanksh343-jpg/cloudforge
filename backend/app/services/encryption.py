
import os

from cryptography.fernet import Fernet


def get_cipher():
    key = os.getenv("CLOUD_FORGE_ENCRYPTION_KEY")

    if not key:
        raise RuntimeError(
            "CLOUD_FORGE_ENCRYPTION_KEY is missing from .env"
        )

    return Fernet(key.encode())


def encrypt_value(value: str) -> str:
    if not value:
        raise ValueError("Cannot encrypt an empty value")

    cipher = get_cipher()

    return cipher.encrypt(
        value.encode()
    ).decode()


def decrypt_value(encrypted_value: str) -> str:
    if not encrypted_value:
        raise ValueError("Encrypted value is missing")

    cipher = get_cipher()

    return cipher.decrypt(
        encrypted_value.encode()
    ).decode()
