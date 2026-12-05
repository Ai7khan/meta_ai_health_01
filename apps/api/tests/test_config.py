import pytest
from cryptography.fernet import Fernet
from pydantic import ValidationError

from desktwin.config import Settings


def test_local_derives_stable_dev_keys():
    a = Settings(_env_file=None, app_env="local")
    b = Settings(_env_file=None, app_env="local")
    assert a.token_encryption_key == b.token_encryption_key  # api and worker must agree
    Fernet(a.token_encryption_key)  # valid Fernet key
    assert a.jwt_private_key.startswith("-----BEGIN PRIVATE KEY-----")
    assert a.jwt_public_key.startswith("-----BEGIN PUBLIC KEY-----")


def test_non_local_requires_real_keys():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, app_env="prod")


def test_k_anonymity_floor():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, k_anonymity_min=3)
