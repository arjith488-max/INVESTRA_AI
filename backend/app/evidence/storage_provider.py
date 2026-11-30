import os
import shutil
from abc import ABC, abstractmethod
from typing import Optional
from ..config import settings

class BaseStorageProvider(ABC):
    """Abstract Storage Provider interface for INVESTRA Evidence Vault.
    Enables zero-friction local filesystem storage and future S3 / Azure Blob storage without changing Vault logic."""

    @abstractmethod
    def save(self, content: bytes, destination_key: str) -> str:
        """Saves file bytes to destination key and returns the physical storage reference."""
        pass

    @abstractmethod
    def read(self, destination_key: str) -> bytes:
        """Reads and returns file bytes from destination key."""
        pass

    @abstractmethod
    def delete(self, destination_key: str) -> bool:
        """Deletes the stored file."""
        pass

    @abstractmethod
    def exists(self, destination_key: str) -> bool:
        """Checks if file exists at destination key."""
        pass

    @abstractmethod
    def get_size(self, destination_key: str) -> int:
        """Gets exact file size in bytes."""
        pass

    @abstractmethod
    def get_absolute_path(self, destination_key: str) -> str:
        """Gets physical path (for local storage) or URI."""
        pass


class LocalStorageProvider(BaseStorageProvider):
    """Production-grade local persistent storage provider with path-traversal prevention."""

    def __init__(self, base_directory: Optional[str] = None):
        self.base_dir = os.path.abspath(base_directory or settings.STORAGE_DIR)
        os.makedirs(self.base_dir, exist_ok=True)

    def _resolve_safe_path(self, destination_key: str) -> str:
        # Prevent any path traversal attacks (e.g. ../ or absolute paths)
        safe_key = os.path.basename(destination_key)
        resolved = os.path.abspath(os.path.join(self.base_dir, safe_key))
        if not resolved.startswith(self.base_dir):
            raise ValueError(f"Path traversal detected for storage key: {destination_key}")
        return resolved

    def save(self, content: bytes, destination_key: str) -> str:
        safe_path = self._resolve_safe_path(destination_key)
        with open(safe_path, "wb") as f:
            f.write(content)
        return safe_path

    def read(self, destination_key: str) -> bytes:
        safe_path = self._resolve_safe_path(destination_key)
        if not os.path.exists(safe_path):
            raise FileNotFoundError(f"Storage key {destination_key} does not exist on disk.")
        with open(safe_path, "rb") as f:
            return f.read()

    def delete(self, destination_key: str) -> bool:
        safe_path = self._resolve_safe_path(destination_key)
        if os.path.exists(safe_path):
            os.remove(safe_path)
            return True
        return False

    def exists(self, destination_key: str) -> bool:
        safe_path = self._resolve_safe_path(destination_key)
        return os.path.exists(safe_path)

    def get_size(self, destination_key: str) -> int:
        safe_path = self._resolve_safe_path(destination_key)
        if not os.path.exists(safe_path):
            return 0
        return os.path.getsize(safe_path)

    def get_absolute_path(self, destination_key: str) -> str:
        return self._resolve_safe_path(destination_key)


_default_provider: Optional[BaseStorageProvider] = None

def get_storage_provider() -> BaseStorageProvider:
    global _default_provider
    if _default_provider is None:
        _default_provider = LocalStorageProvider()
    return _default_provider
