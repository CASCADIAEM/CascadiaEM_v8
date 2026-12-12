from __future__ import annotations

import base64
import re
import shutil
import sqlite3
import subprocess
import tempfile
from pathlib import Path
from flask import Blueprint, Response, jsonify, request
from .vault import get_vault_root

maps_bp = Blueprint("wave1_maps", __name__)

SAFE_MAP_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{1,80}$")
SQLITE_MAGIC = b"SQLite format 3\x00"


def get_maps_root() -> Path:
    root = get_vault_root() / "maps"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _sanitize_map_id(filename: str) -> str:
    stem = Path(filename).stem
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "_", stem).strip("_")[:64]
    return cleaned or "local_map"


def _detect_raster_mime(tile_bytes: bytes) -> str | None:
    if tile_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if tile_bytes.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if tile_bytes.startswith(b"RIFF") and tile_bytes[8:12] == b"WEBP":
        return "image/webp"
    return None


def _inspect_mbtiles(path: Path) -> dict:
    meta: dict[str, str] = {}
    min_zoom: int | None = None
    max_zoom: int | None = None
    sample_format: str | None = None
    tile_count = 0

    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        cur = conn.cursor()
        try:
            for row in cur.execute("SELECT name, value FROM metadata"):
                if row[0] is not None and row[1] is not None:
                    meta[str(row[0]).lower()] = str(row[1])
        except sqlite3.OperationalError:
            pass

        try:
            row = cur.execute(
                "SELECT COUNT(*), MIN(zoom_level), MAX(zoom_level) FROM tiles"
            ).fetchone()
            if row:
                tile_count = int(row[0] or 0)
                min_zoom = int(row[1]) if row[1] is not None else None
                max_zoom = int(row[2]) if row[2] is not None else None
            sample = cur.execute("SELECT tile_data FROM tiles LIMIT 1").fetchone()
            if sample and isinstance(sample[0], (bytes, bytearray)):
                mime = _detect_raster_mime(bytes(sample[0]))
                if mime:
                    sample_format = mime.split("/")[-1]
                elif bytes(sample[0]).startswith(b"\x1f\x8b"):
                    sample_format = "pbf"
        except sqlite3.OperationalError:
            pass
    finally:
        conn.close()

    bounds = None
    if "bounds" in meta:
        parts = [p.strip() for p in meta["bounds"].split(",")]
        if len(parts) == 4:
            try:
                bounds = [float(p) for p in parts]
            except ValueError:
                bounds = None

    if min_zoom is None and "minzoom" in meta:
        try:
            min_zoom = int(float(meta["minzoom"]))
        except ValueError:
            pass
    if max_zoom is None and "maxzoom" in meta:
        try:
            max_zoom = int(float(meta["maxzoom"]))
        except ValueError:
            pass

    fmt = (meta.get("format") or sample_format or "png").lower()
    map_id = path.stem
    return {
        "id": map_id,
        "name": meta.get("name") or map_id.replace("_", " "),
        "description": meta.get("description") or "",
        "fileName": path.name,
        "format": fmt,
        "isRaster": fmt in ("png", "jpg", "jpeg", "webp"),
        "minzoom": min_zoom if min_zoom is not None else 0,
        "maxzoom": max_zoom if max_zoom is not None else 16,
        "bounds": bounds,
        "tileCount": tile_count,
        "tileUrlTemplate": f"/api/v1/maps/mbtiles/{map_id}/{{z}}/{{x}}/{{y}}.png",
    }


@maps_bp.route("/api/v1/maps/mbtiles", methods=["GET"])
def list_mbtiles():
    maps_root = get_maps_root()
    items = []
    for entry in sorted(maps_root.glob("*.mbtiles")):
        if not entry.is_file():
            continue
        try:
            items.append(_inspect_mbtiles(entry))
        except Exception:
            continue
    return jsonify({"maps": items, "vaultMapsDir": str(maps_root)}), 200


@maps_bp.route("/api/v1/maps/mbtiles/upload", methods=["POST"])
def upload_mbtiles():
    if "file" not in request.files:
        return jsonify({"error": "Multipart file field 'file' is required."}), 400

    uploaded = request.files["file"]
    original_name = uploaded.filename or "local_map.mbtiles"
    if not original_name.lower().endswith(".mbtiles"):
        return jsonify({"error": "Only .mbtiles SQLite archives are supported on this endpoint."}), 400

    map_id = _sanitize_map_id(original_name)
    if not SAFE_MAP_ID_RE.match(map_id):
        return jsonify({"error": "Invalid map filename."}), 400

    maps_root = get_maps_root()
    dest = maps_root / f"{map_id}.mbtiles"
    uploaded.save(dest)

    with dest.open("rb") as fh:
        header = fh.read(16)
    if header != SQLITE_MAGIC:
        dest.unlink(missing_ok=True)
        return jsonify({"error": "Uploaded file is not a valid SQLite .mbtiles archive."}), 400

    try:
        info = _inspect_mbtiles(dest)
    except Exception as exc:
        dest.unlink(missing_ok=True)
        return jsonify({"error": f"Unable to inspect .mbtiles archive: {exc}"}), 400

    return jsonify({"status": "stored", "map": info}), 201


@maps_bp.route("/api/v1/maps/mbtiles/<map_id>/<int:z>/<int:x>/<int:y>.<ext>", methods=["GET"])
def serve_mbtiles_tile(map_id: str, z: int, x: int, y: int, ext: str):
    if not SAFE_MAP_ID_RE.match(map_id):
        return jsonify({"error": "Invalid map ID."}), 400

    target = get_maps_root() / f"{map_id}.mbtiles"
    if not target.exists() or not target.is_file():
        return jsonify({"error": "MBTiles archive not found."}), 404

    tms_y = (1 << z) - 1 - y
    conn = sqlite3.connect(f"file:{target}?mode=ro", uri=True)
    try:
        cur = conn.cursor()
        row = cur.execute(
            "SELECT tile_data FROM tiles WHERE zoom_level = ? AND tile_column = ? AND tile_row = ? LIMIT 1",
            (z, x, tms_y),
        ).fetchone()
        if not row:
            row = cur.execute(
                "SELECT tile_data FROM tiles WHERE zoom_level = ? AND tile_column = ? AND tile_row = ? LIMIT 1",
                (z, x, y),
            ).fetchone()
    except sqlite3.OperationalError:
        return jsonify({"error": "Invalid tiles schema in MBTiles file."}), 400
    finally:
        conn.close()

    if not row or not row[0]:
        return Response(status=404)

    tile_bytes = bytes(row[0])
    mime = _detect_raster_mime(tile_bytes)
    if not mime:
        return jsonify({"error": "Vector/PBF tile cannot be drawn directly as raster PNG."}), 415

    resp = Response(tile_bytes, status=200, mimetype=mime)
    resp.headers["Cache-Control"] = "public, max-age=3600"
    resp.headers["Access-Control-Allow-Origin"] = "*"
    return resp


@maps_bp.route("/api/v1/maps/pdf-preview", methods=["POST"])
def render_pdf_preview():
    if "file" not in request.files:
        return jsonify({"error": "Multipart file field 'file' is required."}), 400

    uploaded = request.files["file"]
    original_name = uploaded.filename or "map.pdf"
    raw_bytes = uploaded.read()
    if not raw_bytes.startswith(b"%PDF"):
        return jsonify({"error": "Uploaded file is not a valid PDF document."}), 400

    sips_bin = shutil.which("sips")
    pdftoppm_bin = shutil.which("pdftoppm")
    if not sips_bin and not pdftoppm_bin:
        return jsonify(
            {"error": "No local PDF rasterizer (sips or pdftoppm) is installed on this host."}
        ), 501

    with tempfile.TemporaryDirectory() as tmpdir:
        pdf_path = Path(tmpdir) / "input.pdf"
        png_path = Path(tmpdir) / "output.png"
        pdf_path.write_bytes(raw_bytes)

        if sips_bin:
            proc = subprocess.run(
                [sips_bin, "-s", "format", "png", "-Z", "1400", str(pdf_path), "--out", str(png_path)],
                capture_output=True,
                text=True,
                timeout=20,
            )
            if proc.returncode != 0 or not png_path.exists():
                return jsonify({"error": f"PDF conversion failed: {proc.stderr.strip()}"}), 500
        else:
            prefix = Path(tmpdir) / "page"
            proc = subprocess.run(
                [pdftoppm_bin, "-png", "-f", "1", "-l", "1", "-scale-to", "1400", str(pdf_path), str(prefix)],
                capture_output=True,
                text=True,
                timeout=20,
            )
            candidates = sorted(Path(tmpdir).glob("page*.png"))
            if proc.returncode != 0 or not candidates:
                return jsonify({"error": f"PDF conversion failed: {proc.stderr.strip()}"}), 500
            png_path = candidates[0]

        png_bytes = png_path.read_bytes()

    data_url = "data:image/png;base64," + base64.b64encode(png_bytes).decode("ascii")
    return jsonify({
        "status": "rendered",
        "fileName": original_name,
        "mimeType": "image/png",
        "byteSize": len(png_bytes),
        "dataUrl": data_url,
    }), 200
