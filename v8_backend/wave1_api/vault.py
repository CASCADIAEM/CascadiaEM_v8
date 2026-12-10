import hashlib
import os
import re
from pathlib import Path
from flask import Blueprint, jsonify, request, send_file

vault_bp = Blueprint("wave1_vault", __name__)

REPO_ROOT = Path(__file__).resolve().parents[2]
SAFE_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{1,64}$")
SHA256_RE = re.compile(r"^[a-fA-F0-9]{64}$")


def get_vault_root() -> Path:
    configured = os.getenv("CEM_VAULT_ROOT")
    if configured:
        return Path(configured)
    return REPO_ROOT / "local_vault"


def get_media_root() -> Path:
    root = get_vault_root() / "media"
    root.mkdir(parents=True, exist_ok=True)
    return root


@vault_bp.route("/api/v1/media/upload", methods=["POST"])
def upload_media():
    if "file" not in request.files:
        return jsonify({"error": "Multipart file field 'file' is required."}), 400

    uploaded = request.files["file"]
    tenant_id = request.form.get("tenant_id", "tenant-cascadia-default")
    client_sha = request.form.get("sha256_hash", "").lower()

    if not SAFE_ID_RE.match(tenant_id):
        return jsonify({"error": "Invalid tenant_id format."}), 400

    raw_bytes = uploaded.read()
    computed_sha = hashlib.sha256(raw_bytes).hexdigest()

    if client_sha and SHA256_RE.match(client_sha) and client_sha != computed_sha:
        return jsonify({"error": "SHA-256 integrity mismatch between client and vault."}), 400

    original_name = uploaded.filename or "attachment.bin"
    ext = original_name.rsplit(".", 1)[-1] if "." in original_name else "bin"
    ext = re.sub(r"[^a-z0-9]", "", ext.lower()) or "bin"

    shard_dir = get_media_root() / tenant_id / computed_sha[:2]
    shard_dir.mkdir(parents=True, exist_ok=True)
    dest_file = shard_dir / f"{computed_sha}.{ext}"
    dest_file.write_bytes(raw_bytes)

    logical_path = f"/vault/media/{tenant_id}/{computed_sha[:2]}/{computed_sha}.{ext}"
    return jsonify({
        "status": "stored",
        "sha256_hash": computed_sha,
        "byte_size": len(raw_bytes),
        "mime_type": uploaded.mimetype or "application/octet-stream",
        "local_vault_path": logical_path,
        "thumb_vault_path": None,
    }), 201


@vault_bp.route("/api/v1/media/file/<tenant_id>/<shard>/<filename>", methods=["GET"])
def fetch_media_file(tenant_id: str, shard: str, filename: str):
    if not SAFE_ID_RE.match(tenant_id) or not re.match(r"^[a-fA-F0-9]{2}$", shard):
        return jsonify({"error": "Invalid media path parameters."}), 400
    if "/" in filename or "\\" in filename or ".." in filename:
        return jsonify({"error": "Invalid filename."}), 400

    target = get_media_root() / tenant_id / shard / filename
    if not target.exists() or not target.is_file():
        return jsonify({"error": "Media file not found in NVMe vault."}), 404
    return send_file(target)
