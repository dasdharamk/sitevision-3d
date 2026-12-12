"""Run with python -m unittest -v. Never opens the operator's site.db."""
import csv
import io
import tempfile
import unittest
from pathlib import Path

from PIL import Image
from app import SiteServer, app, init_db
from contextlib import redirect_stderr


class SiteTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(app.config.update, DATABASE=app.config["DATABASE"],
                        TESTING=app.testing)
        app.config.update(TESTING=True, DATABASE=Path(tmp.name) / "test.db")
        with app.app_context():
            init_db()
        self.client = app.test_client()
        self.client.environ_base["HTTP_X_SITEVISION"] = "1"
        self.path = "/api/assets"
        self.row = dict(code="T-99", name="日本語 O'Brien", type="tank",
                        area="Zone 1", status="normal")

    def test_seed_and_persistence(self):
        rows = self.client.get(self.path).json["items"]
        self.assertEqual(len(rows), 9)
        self.assertEqual(sum(a["status"] == "normal" for a in rows), 6)
        for a in rows:
            self.client.delete(f"{self.path}/{a['id']}")
        with app.app_context():
            init_db()
        self.assertEqual(self.client.get(self.path).json["items"], [])

    def test_reopen_with_saved_data(self):
        aid = self.client.post(self.path, data=self.row).json["id"]
        url = f"{self.path}/{aid}"
        self.client.put(url, data=dict(self.row, area="A-12"))
        self.client.post(url+"/records", data=dict(
            day="2025-05-01", status="check", kind="inspection", note="再点検"))
        image = io.BytesIO()
        Image.new("RGB", (12, 10)).save(image, "PNG")
        image.seek(0)
        self.client.post(url+"/photos", data={"photo": (image, "site.png")})

        # Requests have closed their connections. Run the startup routine again.
        with app.app_context():
            init_db()
        reopened = app.test_client()
        saved = reopened.get(url).json
        self.assertEqual((saved["area"], saved["status"]), ("A-12", "check"))
        self.assertEqual(saved["records"][0]["note"], "再点検")
        jpeg = reopened.get("/photos/"+str(saved["photos"][0])).data
        self.assertEqual(Image.open(io.BytesIO(jpeg)).size, (12, 10))
        self.assertEqual(len(reopened.get(self.path).json["items"]), 10)

    def test_demo_install(self):
        with app.app_context():
            init_db()
        for row in self.client.get(self.path).json["items"]:
            url = self.path + "/" + str(row["id"])
            detail = self.client.get(url).json
            self.assertEqual(len(detail["records"]), 2)
            self.assertTrue(all(r["note"].startswith("[DEMO] ") for r in detail["records"]))
            self.assertEqual(detail["photos"], detail["demoPhotos"])
            pid, = detail["photos"]
            jpg = Path(app.root_path, "demo", "assets", row["code"]+".jpg")
            self.assertEqual(self.client.get(f"/photos/{pid}").data, jpg.read_bytes())
        self.client.delete(f"{url}/photos/{pid}")
        with app.app_context():
            init_db()
        self.assertEqual(self.client.get(url).json["photos"], [])

    def test_crud(self):
        aid = self.client.post(self.path, data=self.row).json["id"]
        path = f"{self.path}/{aid}"
        self.assertEqual(self.client.post(self.path, data=self.row).status_code, 409)
        self.assertEqual(self.client.get(path).json["name"], self.row["name"])
        self.client.put(path, data=dict(self.row, status="alarm"))
        self.assertEqual(self.client.get(path).json["status"], "alarm")
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertEqual(self.client.get(path).status_code, 404)

    def test_validation(self):
        for key, value in [("code", "bad /"), ("name", " "), ("status", "X"),
                           ("area", "x"*31), ("type", "unknown")]:
            res = self.client.post(self.path, data=dict(self.row, **{key: value}))
            self.assertEqual(res.status_code, 400)
        self.assertEqual(app.test_client().delete(self.path+"/1").status_code, 403)
        self.assertEqual(self.client.post(self.path+"/1/records", data={
            "day": "2099-02-01"}).status_code, 400)

    def test_history_and_csv(self):
        aid = self.client.post(self.path, data=self.row).json["id"]
        path = f"{self.path}/{aid}"
        for day, status in [("2024-01-03", "alarm"), ("2024-01-01", "normal")]:
            res = self.client.post(path+"/records", data=dict(
                day=day, status=status, kind="maintenance", note="=1,点検"))
            self.assertEqual(res.status_code, 200)
        self.assertEqual(self.client.get(path).json["status"], "alarm")
        rows = list(csv.reader(io.StringIO(self.client.get("/records.csv").data.decode("utf-8-sig"))))
        self.assertEqual(len(rows), 21)
        self.assertEqual(rows[-1][-1], "'=1,点検")
        self.client.delete(path)
        self.assertNotIn(b"T-99", self.client.get("/records.csv").data)

    def test_duplicate_server_rejected(self):
        # Let Windows choose an unused port. No live server or database is needed.
        with SiteServer("127.0.0.1", 0, app) as server:
            port = server.server_address[1]
            with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                with SiteServer("127.0.0.1", port, app):
                    self.fail("Second listener was allowed")

    def test_delete_one_photo(self):
        path = self.path + "/1"
        for color in ("red", "blue"):
            image = io.BytesIO()
            Image.new("RGB", (12, 10), color).save(image, "PNG")
            image.seek(0)
            self.assertEqual(self.client.post(path+"/photos", data={
                "photo": (image, "photo.png")}).status_code, 200)

        before = self.client.get(path).json
        keep, remove, sample = before["photos"]
        url = f"{path}/photos/{remove}"
        original = self.client.get(f"/photos/{keep}").data
        self.assertEqual(app.test_client().delete(url).status_code, 403)
        self.assertEqual(self.client.delete(f"{self.path}/2/photos/{remove}").status_code, 404)
        self.assertEqual(self.client.get(path).json, before)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual(self.client.get(f"/photos/{remove}").status_code, 404)
        self.assertEqual(self.client.delete(url).status_code, 404)
        self.assertEqual(self.client.get(f"/photos/{keep}").data, original)
        self.assertEqual(self.client.get(path).json, dict(before, photos=[keep, sample]))

    def test_photos(self):
        path = self.path+"/1/photos"

        def send(data):
            return self.client.post(path, data={"photo": (io.BytesIO(data), "test.png")})

        self.assertEqual(send(b"fake").status_code, 415)
        self.assertEqual(send(b"x"*5300000).status_code, 413)
        for fmt in ("PNG", "JPEG", "WEBP"):
            data = io.BytesIO()
            Image.new("RGB", (30, 20)).save(data, fmt)
            self.assertEqual(send(data.getvalue()).status_code, 200)
        pid = self.client.get(self.path+"/1").json["photos"][0]
        url = f"/photos/{pid}"
        self.assertEqual(self.client.get(url).mimetype, "image/jpeg")
        self.client.delete(self.path+"/1")
        self.assertEqual(self.client.get(url).status_code, 404)
