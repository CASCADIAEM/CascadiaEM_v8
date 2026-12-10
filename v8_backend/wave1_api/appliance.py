import datetime
import json
import os
import shutil
import socket
import subprocess
from pathlib import Path
from flask import Blueprint, jsonify, request
from .vault import get_vault_root

appliance_bp = Blueprint("wave1_appliance", __name__)

REPO_ROOT = Path(__file__).resolve().parents[2]
COMPOSE_FILE = REPO_ROOT / "deploy" / "docker-compose.yml"
ALLOWED_PROFILES = {"meshcore", "nomad-vault"}


def _is_port_open(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.25)
        return sock.connect_ex(("127.0.0.1", port)) == 0


def _dev_mode_enabled() -> bool:
    return os.getenv("DEV_MODE", "false").lower() in ("1", "true", "yes")


def _profile_state_file() -> Path:
    path = get_vault_root() / "docker_profiles_state.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _load_profile_state() -> dict:
    path = _profile_state_file()
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"meshcore": False, "nomad-vault": False}


def _save_profile_state(state: dict) -> None:
    _profile_state_file().write_text(json.dumps(state, indent=2), encoding="utf-8")


@appliance_bp.route("/api/v1/appliance/status", methods=["GET"])
def appliance_status():
    vault_root = get_vault_root()
    vault_root.mkdir(parents=True, exist_ok=True)
    usage = shutil.disk_usage(vault_root)
    backup_script = REPO_ROOT / "backup.sh"

    origin = request.headers.get("Origin", "")
    frontend_online = _is_port_open(8080) or (":8080" in origin)

    services = [
        {"id": "frontend", "name": "Vite PWA Frontend (:8080)", "status": "ONLINE" if frontend_online else "STOPPED"},
        {"id": "management-api", "name": "Local Management API (:5001)", "status": "ONLINE"},
        {"id": "caddy", "name": "Caddy LAN HTTPS (:443)", "status": "ONLINE" if _is_port_open(443) else "STANDBY"},
        {"id": "powersync", "name": "PowerSync Service (:8085)", "status": "ONLINE" if _is_port_open(8085) else "STANDBY"},
        {"id": "postgres", "name": "PostgreSQL WAL (:5432)", "status": "ONLINE" if _is_port_open(5432) else "STANDBY"},
    ]

    return jsonify({
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "dev_mode": _dev_mode_enabled(),
        "vault_root": str(vault_root),
        "vault_free_gb": round(usage.free / (1024 ** 3), 2),
        "vault_total_gb": round(usage.total / (1024 ** 3), 2),
        "backup_script_present": backup_script.exists(),
        "docker_available": shutil.which("docker") is not None,
        "profiles": _load_profile_state(),
        "services": services,
    }), 200


@appliance_bp.route("/api/v1/appliance/profiles/<profile_name>", methods=["POST"])
def toggle_compose_profile(profile_name: str):
    if profile_name not in ALLOWED_PROFILES:
        return jsonify({"error": f"Unsupported profile: {profile_name}"}), 400

    body = request.get_json(silent=True) or {}
    enabled = bool(body.get("enabled", False))
    state = _load_profile_state()
    state[profile_name] = enabled
    _save_profile_state(state)

    docker_bin = shutil.which("docker")
    if docker_bin and COMPOSE_FILE.exists():
        action = ["up", "-d"] if enabled else ["stop"]
        cmd = [docker_bin, "compose", "-f", str(COMPOSE_FILE), "--profile", profile_name, *action]
        proc = subprocess.run(cmd, cwd=str(REPO_ROOT), capture_output=True, text=True, timeout=25)
        return jsonify({
            "profile": profile_name,
            "enabled": enabled,
            "executed": True,
            "returncode": proc.returncode,
            "output": (proc.stdout or proc.stderr).strip()[:600],
        }), 200

    return jsonify({
        "profile": profile_name,
        "enabled": enabled,
        "executed": False,
        "output": "Profile preference saved locally (Docker daemon not active on host).",
    }), 200


@appliance_bp.route("/api/v1/appliance/backup", methods=["POST"])
def trigger_nvme_backup():
    backup_script = REPO_ROOT / "backup.sh"
    backups_dir = get_vault_root() / "backups"
    backups_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")

    if backup_script.exists():
        proc = subprocess.run(["bash", str(backup_script)], cwd=str(REPO_ROOT), capture_output=True, text=True, timeout=60)
        return jsonify({
            "status": "completed" if proc.returncode == 0 else "failed",
            "mode": "backup.sh",
            "returncode": proc.returncode,
            "output": (proc.stdout or proc.stderr).strip()[:600],
            "timestamp": ts,
        }), 200 if proc.returncode == 0 else 500

    # Safe fallback snapshot of eoc_persistent.db when host backup.sh is absent
    db_src = REPO_ROOT / "v8_frontend" / "eoc_persistent.db"
    snap_path = backups_dir / f"eoc_persistent_{ts}.db"
    if db_src.exists():
        shutil.copy2(db_src, snap_path)
    return jsonify({
        "status": "completed",
        "mode": "sqlite_snapshot_fallback",
        "snapshot_path": str(snap_path),
        "timestamp": ts,
    }), 200


@appliance_bp.route("/api/v1/appliance/git/status", methods=["GET"])
def dev_git_status():
    if not _dev_mode_enabled():
        return jsonify({"error": "Git controls are disabled outside DEV_MODE=true."}), 403
    branch = subprocess.run(["git", "rev-parse", "--abbrev-ref", "HEAD"], cwd=str(REPO_ROOT), capture_output=True, text=True).stdout.strip()
    commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=str(REPO_ROOT), capture_output=True, text=True).stdout.strip()
    status_out = subprocess.run(["git", "status", "--short"], cwd=str(REPO_ROOT), capture_output=True, text=True).stdout.strip()
    return jsonify({
        "branch": branch,
        "commit": commit,
        "dirty_files": [line for line in status_out.splitlines() if line.strip()][:30],
    }), 200
