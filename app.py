"""SiteVision 3D – local, single-operator edition."""
import csv
import io
import re
import socket
import sqlite3
from datetime import date, timedelta
from pathlib import Path

from flask import Flask, Response, abort, g, render_template, request
from PIL import Image, ImageOps
from werkzeug.exceptions import HTTPException
from werkzeug.serving import ThreadedWSGIServer

app = Flask(__name__)
app.config.update(DATABASE=Path(app.instance_path) / "site.db",
                  MAX_CONTENT_LENGTH=6 * 1024**2,
                  TRUSTED_HOSTS=["localhost", "127.0.0.1"])
TYPES = ("tank", "pump", "motor", "unit")
STATES = ("normal", "check", "alarm")


def db():
    # Each request shares one connection. Row lets us read columns by name.
    if "db" not in g:
        g.db = sqlite3.connect(app.config["DATABASE"])
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys=ON")
    return g.db


@app.teardown_appcontext
def close(error):
    if "db" in g:
        g.db.close()


def init_db():
    Path(app.config["DATABASE"]).parent.mkdir(exist_ok=True)
    with db() as con:
        # Seed only a new database so deleting the last asset stays permanent.
        if con.execute("PRAGMA user_version").fetchone()[0]:
            return
        con.executescript("""
        BEGIN;
        CREATE TABLE assets(
          id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL, type TEXT NOT NULL, area TEXT NOT NULL, status TEXT NOT NULL);
        CREATE TABLE records(
          id INTEGER PRIMARY KEY, asset INTEGER REFERENCES assets ON DELETE CASCADE,
          day TEXT, kind TEXT, status TEXT, note TEXT);
        CREATE TABLE photos(
          id INTEGER PRIMARY KEY AUTOINCREMENT, asset INTEGER REFERENCES assets ON DELETE CASCADE,
          image BLOB NOT NULL, demo INTEGER NOT NULL DEFAULT 0);
        """)
        samples = [
            ("TK-101", "貯水タンク", "tank", "A-01", "normal"),
            ("TK-102", "冷却水タンク", "tank", "A-02", "normal"),
            ("CU-301", "冷却ユニット", "unit", "A-03", "check"),
            ("P-201", "循環ポンプ", "pump", "B-01", "normal"),
            ("M-401", "誘導モーター", "motor", "B-02", "alarm"),
            ("P-202", "給水ポンプ", "pump", "B-03", "normal"),
            ("M-402", "駆動モーター", "motor", "C-01", "check"),
            ("P-203", "排水ポンプ", "pump", "C-02", "normal"),
            ("M-403", "補助モーター", "motor", "C-03", "normal")]
        con.executemany("INSERT INTO assets VALUES(NULL,?,?,?,?,?)", samples)
        for i, row in enumerate(samples, 1):
            # Only the nine fixed sample codes can select a bundled JPEG.
            photo_path = Path(app.root_path) / "demo" / "assets" / (row[0] + ".jpg")
            con.execute("INSERT INTO photos(asset,image,demo) VALUES(?,?,1)",
                        (i, photo_path.read_bytes()))
            for age, kind, state, note in [
                (35+i, "maintenance", "normal", "清掃完了 / Cleaned"),
                (i, "inspection", row[-1], {
                    "normal": "異常なし / No issues", "check": "再点検予定 / Follow-up due",
                    "alarm": "振動異常 / Excess vibration"}[row[-1]])]:
                con.execute("INSERT INTO records VALUES(NULL,?,?,?,?,?)",
                            (i, (date.today()-timedelta(days=age)).isoformat(), kind, state, "[DEMO] " + note))
        con.execute("PRAGMA user_version=2")


@app.before_request
def protect():
    if request.method in ("POST", "PUT", "DELETE") and request.headers.get("X-SiteVision") != "1":
        abort(403)


@app.errorhandler(HTTPException)
def problem(error):
    return {"error": error.code}, error.code


@app.errorhandler(sqlite3.Error)
def database_error(error):
    app.logger.exception("Database failure")
    return {"error": 503}, 503


def field(key, limit=60, choices=None):
    value = request.form.get(key, "").strip()
    if not 0 < len(value) <= limit or "\x00" in value or (choices and value not in choices):
        abort(400)
    return value


def asset(aid):
    return db().execute("SELECT * FROM assets WHERE id=?", (aid,)).fetchone() or abort(404)


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/assets")
def listing():
    rows = db().execute("""SELECT a.*, (SELECT max(day) FROM records WHERE asset=a.id)
                         AS latest FROM assets a ORDER BY id""")
    return {"items": [dict(row) for row in rows], "today": date.today().isoformat()}


@app.get("/api/assets/<int:aid>")
def detail(aid):
    # Existing v1 databases have no demo column. Never rewrite user uploads.
    item = asset(aid)
    demo_photos = []
    if db().execute("PRAGMA user_version").fetchone()[0] >= 2:
        demo_photos = [r[0] for r in db().execute(
            "SELECT id FROM photos WHERE asset=? AND demo=1", (aid,))]
    return dict(item, demoPhotos=demo_photos, records=[dict(r) for r in db().execute(
        "SELECT * FROM records WHERE asset=? ORDER BY day DESC,id DESC", (aid,))],
        photos=[r[0] for r in db().execute(
            "SELECT id FROM photos WHERE asset=? ORDER BY id DESC", (aid,))])


@app.post("/api/assets")
@app.route("/api/assets/<int:aid>", methods=["PUT", "DELETE"])
def save(aid=None):
    with db() as con:
        if aid is not None:
            asset(aid)
        if request.method == "DELETE":
            con.execute("DELETE FROM assets WHERE id=?", (aid,))
            return "", 204
        code = field("code", 20).upper()
        if not re.fullmatch("[A-Z0-9][A-Z0-9_-]*", code):
            abort(400)
        values = (code, field("name"), field("type", choices=TYPES),
                  field("area", 30), field("status", choices=STATES))
        # Placeholders keep user input separate from SQL commands.
        try:
            if aid is None:
                aid = con.execute("INSERT INTO assets VALUES(NULL,?,?,?,?,?)", values).lastrowid
            else:
                con.execute("UPDATE assets SET code=?,name=?,type=?,area=?,status=? WHERE id=?",
                            (*values, aid))
        except sqlite3.IntegrityError:
            abort(409)
    return {"id": aid}


@app.post("/api/assets/<int:aid>/records")
def record(aid):
    asset(aid)
    day = field("day", 10)
    try:
        parsed = date.fromisoformat(day)
        if parsed.isoformat() != day or parsed > date.today():
            abort(400)
    except ValueError:
        abort(400)
    state = field("status", choices=STATES)
    with db() as con:
        con.execute("INSERT INTO records VALUES(NULL,?,?,?,?,?)",
                    (aid, day, field("kind", choices=("inspection", "maintenance")),
                     state, field("note", 1000)))
        # An older entry belongs in history without changing today's indicator.
        con.execute("""UPDATE assets SET status=? WHERE id=? AND
            ?=(SELECT max(day) FROM records WHERE asset=?)""", (state, aid, day, aid))
    return {"id": aid}


@app.post("/api/assets/<int:aid>/photos")
def upload(aid):
    asset(aid)
    file = request.files["photo"]
    data = file.read()
    if len(data) > 5 * 1024**2:
        abort(413)
    out = io.BytesIO()
    try:
        # Decode actual pixels and store only a fresh JPEG, without EXIF metadata.
        with Image.open(io.BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as img:
            if img.width * img.height > 20000000 or getattr(img, "is_animated", False):
                abort(415)
            img.load()
            img.thumbnail((1920, 1920))
            ImageOps.exif_transpose(img).convert("RGB").save(out, "JPEG", quality=90)
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        abort(415)
    with db() as con:
        con.execute("INSERT INTO photos(asset,image) VALUES(?,?)", (aid, out.getvalue()))
    return {"id": aid}


@app.delete("/api/assets/<int:aid>/photos/<int:pid>")
def delete_photo(aid, pid):
    # The image bytes and the equipment reference share one row.
    with db() as con:
        result = con.execute("DELETE FROM photos WHERE id=? AND asset=?", (pid, aid))
        if result.rowcount != 1:
            abort(404)
    return "", 204


@app.get("/photos/<int:pid>")
def photo(pid):
    row = db().execute("SELECT image FROM photos WHERE id=?", (pid,)).fetchone() or abort(404)
    return Response(row[0], mimetype="image/jpeg")


@app.get("/records.csv")
def export():
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["Date", "Code", "Name", "Area", "Activity", "Status", "Notes"])
    for row in db().execute("""SELECT day,code,name,area,kind,r.status,note FROM records r
           JOIN assets a ON a.id=r.asset ORDER BY day DESC,r.id DESC"""):
        # Prevent spreadsheet programs interpreting a note as a formula.
        writer.writerow(["'"+s if s.lstrip().startswith(("=", "+", "-", "@")) else s for s in row])
    return Response(out.getvalue().encode("utf-8-sig"), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=sitevision.csv"})


class SiteServer(ThreadedWSGIServer):
    # Windows can let two development servers share a port with SO_REUSEADDR.
    # Reserve the actual listening socket exclusively, before opening SQLite.
    allow_reuse_address = not hasattr(socket, "SO_EXCLUSIVEADDRUSE")

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


if __name__ == "__main__":
    with SiteServer("127.0.0.1", 5000, app) as server:
        with app.app_context():
            init_db()
        server.log_startup()
        server.serve_forever()
