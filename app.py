import os
import ipaddress
import secrets
from functools import wraps

from flask import Flask, render_template, request, redirect, url_for, jsonify, session
from flask_cors import CORS
from werkzeug.security import check_password_hash
from database.database import get_connection, create_table
from monitoring.ping import ping_device
from monitoring.monitor import start_monitoring

app = Flask(__name__)

app.secret_key = os.environ.get("FLASK_SECRET_KEY")
if not app.secret_key:
    raise RuntimeError("Set FLASK_SECRET_KEY before starting Netwatch.")

app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE=os.environ.get("SESSION_COOKIE_SAMESITE", "Lax"),
    SESSION_COOKIE_SECURE=os.environ.get("SESSION_COOKIE_SECURE", "false").lower() == "true",
    PERMANENT_SESSION_LIFETIME=60 * 60 * 12,
)

allowed_origins = {
    "http://localhost:3000",
    "http://127.0.0.1:3000",
}
if os.environ.get("FRONTEND_ORIGIN"):
    allowed_origins.add(os.environ["FRONTEND_ORIGIN"].rstrip("/"))

CORS(
    app,
    resources={r"/*": {"origins": list(allowed_origins)}},
    supports_credentials=True,
)

create_table()
start_monitoring()


@app.before_request
def require_admin_login():
    if request.method == "OPTIONS":
        return None

    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        origin = request.headers.get("Origin")
        if origin and origin.rstrip("/") not in allowed_origins:
            return jsonify({"error": "Request origin is not allowed"}), 403

    public_endpoints = {"login", "auth_status", "logout"}
    if request.endpoint in public_endpoints:
        return None

    if not session.get("admin_authenticated"):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Authentication required"}), 401
        return redirect("/auth/sign-in/default")


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))

    admin_username = os.environ.get("ADMIN_USERNAME")
    password_hash = os.environ.get("ADMIN_PASSWORD_HASH")

    if not admin_username or not password_hash:
        return jsonify({"error": "Admin login is not configured on the server."}), 503

    if username != admin_username or not check_password_hash(password_hash, password):
        return jsonify({"error": "Incorrect username or password."}), 401

    session.clear()
    session["admin_authenticated"] = True
    session["admin_username"] = admin_username
    session.permanent = True
    return jsonify({"authenticated": True, "username": admin_username})


@app.route("/api/auth/me", methods=["GET"])
def auth_status():
    if not session.get("admin_authenticated"):
        return jsonify({"authenticated": False}), 401
    return jsonify({
        "authenticated": True,
        "username": session.get("admin_username", ""),
    })


@app.route("/api/auth/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"authenticated": False})


@app.route("/")
def home():
    return redirect("/admin/default")


@app.route("/api/devices", methods=["GET"])
def get_devices():
    connection = get_connection()
    devices = connection.execute("SELECT * FROM devices").fetchall()
    connection.close()

    device_list = []
    for device in devices:
        device_list.append({
            "id": device["id"],
            "name": device["name"],
            "ip_address": device["ip_address"],
            "device_type": device["device_type"]
        })
    return jsonify(device_list)


@app.route("/devices/add", methods=["POST"])
def add_device():
    name = request.form.get("name", "").strip()
    ip_address = request.form.get("ip_address", "").strip()
    device_type = request.form.get("device_type", "")
    allowed_types = ["Router", "Computer", "Server", "Switch", "Other", "Printer"]

    if not name or device_type not in allowed_types:
        return jsonify({"error": "Invalid device information"}), 400

    try:
        ipaddress.ip_address(ip_address)
    except ValueError:
        return jsonify({"error": "Invalid IP address"}), 400

    connection = get_connection()
    connection.execute(
        "INSERT INTO devices (name, ip_address, device_type) VALUES (?, ?, ?)",
        (name, ip_address, device_type)
    )
    connection.commit()
    connection.close()
    return jsonify({"message": "Device added successfully"}), 201


@app.route("/api/devices/<int:device_id>", methods=["DELETE"])
def api_delete_device(device_id):
    connection = get_connection()
    cursor = connection.execute("DELETE FROM devices WHERE id = ?", (device_id,))
    connection.commit()
    connection.close()
    if cursor.rowcount == 0:
        return jsonify({"error": "Device not found"}), 404
    return jsonify({"message": "Device deleted successfully"})


@app.route("/api/devices/<int:device_id>/check", methods=["POST"])
def check_device(device_id):
    connection = get_connection()
    device = connection.execute("SELECT * FROM devices WHERE id = ?", (device_id,)).fetchone()
    if device is None:
        connection.close()
        return jsonify({"error": "Device not found"}), 404

    result = ping_device(device["ip_address"])
    connection.execute(
        "INSERT INTO check_history (device_id, status, latency) VALUES (?, ?, ?)",
        (device_id, result["status"], result["latency"])
    )
    connection.commit()
    connection.close()
    return jsonify({
        "id": device["id"],
        "name": device["name"],
        "ip_address": device["ip_address"],
        "status": result["status"],
        "latency": result["latency"]
    })


@app.route("/api/devices/<int:device_id>/history", methods=["GET"])
def get_device_history(device_id):
    connection = get_connection()
    history = connection.execute(
        """SELECT * FROM check_history WHERE device_id = ?
        ORDER BY checked_at DESC LIMIT 50""",
        (device_id,)
    ).fetchall()
    connection.close()

    return jsonify([{
        "id": item["id"],
        "device_id": item["device_id"],
        "status": item["status"],
        "latency": item["latency"],
        "checked_at": item["checked_at"]
    } for item in history])


@app.route("/api/devices/<int:device_id>/stats", methods=["GET"])
def device_stats(device_id):
    connection = get_connection()
    device = connection.execute("SELECT * FROM devices WHERE id = ?", (device_id,)).fetchone()
    if device is None:
        connection.close()
        return jsonify({"error": "Device not found"}), 404

    history = connection.execute(
        "SELECT status FROM check_history WHERE device_id = ?", (device_id,)
    ).fetchall()
    connection.close()

    total = len(history)
    online = sum(1 for check in history if check["status"] == "Online")
    offline = total - online
    uptime = round((online / total) * 100, 2) if total else 0

    return jsonify({
        "total_checks": total,
        "online_checks": online,
        "offline_checks": offline,
        "uptime": uptime
    })


@app.route("/devices")
def devices():
    connection = get_connection()
    device_rows = connection.execute("SELECT * FROM devices").fetchall()
    connection.close()
    return render_template("devices.html", devices=device_rows)


@app.route("/devices/delete/<int:device_id>", methods=["POST"])
def delete_device(device_id):
    connection = get_connection()
    connection.execute("DELETE FROM devices WHERE id = ?", (device_id,))
    connection.commit()
    connection.close()
    return redirect(url_for("devices"))


if __name__ == "__main__":
    app.run(debug=True)
