import datetime
import json
import os
import sqlite3
import uuid
from pathlib import Path
from flask import Blueprint, jsonify, request

sqlite_bp = Blueprint("wave1_sqlite", __name__)

REPO_ROOT = Path(__file__).resolve().parents[2]
MIGRATION_PATH = REPO_ROOT / "deploy" / "db" / "migrations" / "001_wave1_schema.sql"
DEFAULT_DB_PATH = REPO_ROOT / "v8_frontend" / "eoc_persistent.db"


def get_db_path() -> Path:
    return Path(os.getenv("CEM_SQLITE_PATH", str(DEFAULT_DB_PATH)))


def get_connection() -> sqlite3.Connection:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_sqlite_schema() -> None:
    if not MIGRATION_PATH.exists():
        return
    sql = MIGRATION_PATH.read_text(encoding="utf-8")
    with get_connection() as conn:
        conn.executescript(sql)


@sqlite_bp.route("/api/v1/health", methods=["GET"])
def wave1_health():
    db_path = get_db_path()
    tables = []
    if db_path.exists():
        with get_connection() as conn:
            rows = conn.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").fetchall()
            tables = [row["name"] for row in rows]
    return jsonify({
        "status": "ok",
        "sqlite_wal": True,
        "db_path": str(db_path),
        "table_count": len(tables),
        "tables": tables,
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }), 200


@sqlite_bp.route("/api/v1/auth/break-glass", methods=["POST"])
def record_break_glass():
    payload = request.get_json(silent=True) or {}
    actor_id = str(payload.get("actor_id", "")).strip()
    role = str(payload.get("role", "WATCH_OFFICER")).strip()
    justification = str(payload.get("justification", "")).strip()
    is_exercise = 1 if payload.get("is_exercise") else 0

    if not actor_id or len(justification) < 6:
        return jsonify({"error": "actor_id and operational justification (>= 6 chars) required"}), 400

    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    audit_id = str(uuid.uuid4())
    with get_connection() as conn:
        tenant_row = conn.execute("SELECT id FROM tenants LIMIT 1").fetchone()
        tenant_id = tenant_row["id"] if tenant_row else "tenant-cascadia-default"
        if not tenant_row:
            conn.execute(
                "INSERT INTO tenants (id, name, jurisdiction_type, updated_at) VALUES (?, ?, ?, ?)",
                (tenant_id, "Cascadia Emergency Management District", "DISTRICT", now),
            )
        conn.execute(
            """
            INSERT INTO audit_trail (
                id, tenant_id, is_exercise, event_type, entity_table, entity_id,
                actor_id, source_type, before_json, after_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                audit_id,
                tenant_id,
                is_exercise,
                "AUTH_BREAK_GLASS",
                "personnel_roster",
                actor_id,
                actor_id,
                "Human-Verified",
                None,
                json.dumps({"role": role, "justification": justification}),
                now,
            ),
        )
    return jsonify({"status": "audited", "audit_id": audit_id, "timestamp": now}), 201
