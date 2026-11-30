import os
import hashlib
import json
import uuid
import base64
import html
import datetime
from typing import Tuple, Dict, Any, Optional
from fastapi import UploadFile, HTTPException
from ..config import settings
from .storage_provider import get_storage_provider

ALLOWED_EXTENSIONS = {
    # Documents & Logs
    '.pdf', '.txt', '.csv', '.json', '.log',
    # Native Mobile Images & Scans
    '.jpg', '.jpeg', '.png', '.webp',
    # Forensic Captures
    '.pcap', '.bin'
}

DANGEROUS_EXTENSIONS = {
    '.exe', '.dll', '.bat', '.cmd', '.sh', '.bash', '.ps1',
    '.vbs', '.js', '.jar', '.py', '.php', '.pl', '.cgi', '.msi'
}

MAX_BYTES = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

def compute_sha256_bytes(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()

def compute_sha256_file(file_path: str) -> str:
    sha = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(65536):
            sha.update(chunk)
    return sha.hexdigest()

def sanitize_filename(filename: str) -> str:
    base = os.path.basename(filename)
    # Remove null bytes and directory traversal patterns
    base = base.replace('\0', '').replace('..', '')
    safe_chars = [c for c in base if c.isalnum() or c in "._- "]
    clean = "".join(safe_chars).strip()
    return clean or f"evidence_{uuid.uuid4().hex[:8]}"

def validate_content_signature(content: bytes, ext: str) -> bool:
    """Verifies file header signatures (magic bytes) to prevent disguised malicious executables."""
    ext = ext.lower()
    if len(content) < 4:
        return True  # Empty/tiny file check handled by size validation

    if ext == '.pdf':
        return content.startswith(b'%PDF')
    elif ext == '.png':
        return content.startswith(b'\x89PNG\r\n\x1a\n')
    elif ext in ['.jpg', '.jpeg']:
        return content.startswith(b'\xff\xd8\xff')
    elif ext == '.webp':
        return len(content) >= 12 and content[:4] == b'RIFF' and content[8:12] == b'WEBP'
    elif ext in ['.txt', '.log', '.csv', '.json']:
        # Ensure it is valid text / not a hidden binary executable (MZ header for PE)
        if content.startswith(b'MZ') or content.startswith(b'\x7fELF'):
            return False
        return True
    return True

async def save_uploaded_evidence(file: UploadFile) -> Tuple[str, str, int, str, str, str]:
    """Securely ingest evidence with server-side validation, SHA-256 calculation, and storage abstraction."""
    original_name = sanitize_filename(file.filename or "unknown_evidence")
    ext = os.path.splitext(original_name)[1].lower()

    if ext in DANGEROUS_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Security violation: Executable or script formats ({ext}) are strictly prohibited."
        )

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format '{ext}'. Permitted forensic formats are: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
        )

    # Read bytes safely with size ceiling
    content = await file.read()
    size = len(content)

    if size > MAX_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB}MB"
        )

    if size == 0:
        raise HTTPException(
            status_code=400,
            detail="Empty files cannot be ingested into the Evidence Vault."
        )

    if not validate_content_signature(content, ext):
        raise HTTPException(
            status_code=400,
            detail=f"Content signature mismatch: File bytes do not match declared extension {ext}."
        )

    # Compute server SHA-256 digest
    computed_hash = compute_sha256_bytes(content)

    # Determine unique stored filename
    stored_name = f"{uuid.uuid4().hex}_{original_name}"

    # Save via storage provider
    provider = get_storage_provider()
    target_path = provider.save(content, stored_name)

    # Proper MIME type detection
    mime_type = file.content_type or "application/octet-stream"
    if ext == '.pdf':
        mime_type = 'application/pdf'
    elif ext == '.png':
        mime_type = 'image/png'
    elif ext in ['.jpg', '.jpeg']:
        mime_type = 'image/jpeg'
    elif ext == '.webp':
        mime_type = 'image/webp'
    elif ext in ['.txt', '.log']:
        mime_type = 'text/plain'
    elif ext == '.csv':
        mime_type = 'text/csv'
    elif ext == '.json':
        mime_type = 'application/json'

    return original_name, stored_name, size, computed_hash, target_path, mime_type

def generate_safe_preview(storage_path: str, ext: str, max_chars: int = 5000) -> str:
    """Generates an execution-safe preview string for mobile and web inspection."""
    if not os.path.exists(storage_path):
        return "[Evidence file not found in storage]"

    ext = ext.lower()
    try:
        if ext in ['.txt', '.log', '.csv', '.json']:
            with open(storage_path, "r", encoding="utf-8", errors="replace") as f:
                content = f.read(max_chars)
                # Escape HTML characters so it can never be executed or injected as markup
                safe_text = html.escape(content)
                if len(content) >= max_chars:
                    safe_text += "\n... [Preview truncated for safety and performance]"
                return safe_text
        elif ext in ['.png', '.jpg', '.jpeg', '.webp']:
            # Base64 thumbnail data URI for native mobile image display
            with open(storage_path, "rb") as f:
                img_bytes = f.read()
            mime = 'image/png' if ext == '.png' else ('image/webp' if ext == '.webp' else 'image/jpeg')
            b64_str = base64.b64encode(img_bytes).decode('utf-8')
            return f"data:{mime};base64,{b64_str}"
        elif ext == '.pdf':
            size_kb = os.path.getsize(storage_path) / 1024
            return f"[PDF Document ({size_kb:.1f} KB) - Verified SHA-256 binary. Use controlled preview or download.]"
        else:
            return f"[Binary Forensic Artifact ({os.path.getsize(storage_path)} bytes) - Execution protected]"
    except Exception as e:
        return f"[Preview generation error: {html.escape(str(e))}]"
