from datetime import timedelta
from app.core.security import verify_password, get_password_hash, create_access_token, create_refresh_token, decode_token

def test_password_hashing():
    password = "MySafeCitizenPassword123!"
    hashed = get_password_hash(password)
    
    assert hashed != password
    assert verify_password(password, hashed) is True
    assert verify_password("WrongPassword", hashed) is False

def test_jwt_access_token_generation():
    subject = "user123"
    role = "Citizen"
    token = create_access_token(subject=subject, role=role, expires_delta=timedelta(minutes=15))
    
    assert isinstance(token, str)
    payload = decode_token(token)
    assert payload is not None
    assert payload["sub"] == subject
    assert payload["role"] == role
    assert payload["type"] == "access"

def test_jwt_refresh_token_generation():
    subject = "user999"
    token = create_refresh_token(subject=subject, expires_delta=timedelta(days=1))
    
    assert isinstance(token, str)
    payload = decode_token(token)
    assert payload is not None
    assert payload["sub"] == subject
    assert payload["type"] == "refresh"
    assert "role" not in payload

def test_decode_invalid_token():
    invalid_token = "some-malformed-jwt-header.payload.signature"
    payload = decode_token(invalid_token)
    assert payload is None
