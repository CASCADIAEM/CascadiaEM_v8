import datetime
import json
import os
from pathlib import Path
from flask import Blueprint, jsonify, request
from .vault import get_vault_root

push_bp = Blueprint("wave1_push", __name__)

DEFAULT_TEST_TEMPLATE = "[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL"


def _subs_file() -> Path:
    path = get_vault_root() / "vapid_subscriptions.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _load_subscriptions() -> list:
    path = _subs_file()
    if not path.exists():
        return []
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return []


def _save_subscriptions(subs: list) -> None:
    _subs_file().write_text(json.dumps(subs, indent=2), encoding="utf-8")


@push_bp.route("/api/v1/push/vapid-public-key", methods=["GET"])
def get_vapid_public_key():
    # Self-hosted VAPID public key from environment (never hardcoded secret)
    return jsonify({
        "publicKey": os.getenv("VAPID_PUBLIC_KEY", ""),
        "configured": bool(os.getenv("VAPID_PUBLIC_KEY") and os.getenv("VAPID_PRIVATE_KEY")),
        "defaultTestTemplate": DEFAULT_TEST_TEMPLATE,
        "provider": "SELF_HOSTED_VAPID_WEB_PUSH",
    }), 200


@push_bp.route("/api/v1/push/subscriptions", methods=["GET", "POST"])
def manage_subscriptions():
    subs = _load_subscriptions()
    if request.method == "GET":
        return jsonify({"count": len(subs), "subscriptions": subs}), 200

    body = request.get_json(silent=True) or {}
    sub = body.get("subscription")
    if not isinstance(sub, dict) or not sub.get("endpoint"):
        return jsonify({"error": "Valid Web Push subscription object with endpoint is required."}), 400

    entry = {
        "tenant_id": body.get("tenant_id", "tenant-cascadia-default"),
        "actor_id": body.get("actor_id", "unknown"),
        "endpoint": sub["endpoint"],
        "subscription": sub,
        "registered_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }
    subs = [s for s in subs if s.get("endpoint") != entry["endpoint"]]
    subs.append(entry)
    _save_subscriptions(subs)
    return jsonify({"status": "subscribed", "count": len(subs)}), 201


@push_bp.route("/api/v1/push/send", methods=["POST"])
def send_vapid_push():
    body = request.get_json(silent=True) or {}
    is_exercise = bool(body.get("is_exercise", True))
    title = str(body.get("title") or DEFAULT_TEST_TEMPLATE).strip()
    message = str(body.get("body") or "Routine Watch Center diagnostic Web Push check.").strip()

    # Enforce visible notification payload for iOS Safari compliance (no silent pushes)
    if not title:
        title = DEFAULT_TEST_TEMPLATE

    payload = {
        "title": title,
        "body": message,
        "isExercise": is_exercise,
        "url": body.get("url", "/?module=watch-center"),
        "tag": "cem-exercise-push" if is_exercise else "cem-live-push",
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }

    subs = _load_subscriptions()
    vapid_private = os.getenv("VAPID_PRIVATE_KEY", "")
    vapid_subject = os.getenv("VAPID_SUBJECT", "mailto:watchcenter@cascadia-em.local")

    delivered = 0
    mode = "SIMULATED_LOCAL"
    if vapid_private and subs:
        try:
            from pywebpush import webpush  # type: ignore
            mode = "VAPID_LIVE"
            for item in subs:
                webpush(
                    subscription_info=item["subscription"],
                    data=json.dumps(payload),
                    vapid_private_key=vapid_private,
                    vapid_claims={"sub": vapid_subject},
                )
                delivered += 1
        except Exception as exc:
            return jsonify({"status": "error", "mode": mode, "error": str(exc)}), 500
    else:
        delivered = len(subs)

    return jsonify({
        "status": "dispatched",
        "mode": mode,
        "delivered_count": delivered,
        "payload": payload,
    }), 200
