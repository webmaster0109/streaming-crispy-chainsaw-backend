import hashlib
import hmac
import time
from django.conf import settings


def sign_stream_path(stream_path: str) -> str:
    exp = int(time.time()) + settings.STREAM_SIGNING_TTL
    payload = f"{stream_path}:{exp}".encode("utf-8")
    signature = hmac.new(settings.STREAM_SIGNING_SECRET.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    return f"{stream_path}?exp={exp}&sig={signature}"
