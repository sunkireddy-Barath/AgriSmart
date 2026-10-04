from fastapi import UploadFile

from app.core.errors import InvalidInput


async def read_limited(upload: UploadFile, max_bytes: int, allowed_types: set[str]) -> bytes:
    """Read an upload without ever buffering more than `max_bytes + 1`.

    The declared content type is only a first filter; decoders validate the real content.
    """
    if upload.content_type not in allowed_types:
        raise InvalidInput(
            f"Unsupported file type {upload.content_type}", code="unsupported_media_type"
        )
    data = await upload.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise InvalidInput(
            f"File is larger than {max_bytes // (1024 * 1024)} MB", code="file_too_large"
        )
    if not data:
        raise InvalidInput("File is empty", code="empty_file")
    return data
