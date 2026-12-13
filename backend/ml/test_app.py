import io
import unittest

import cv2
import numpy as np

from app import _match_date_in_text, app, normalize_date_string


class FlaskMLTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_health_endpoint(self):
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data["status"], "ok")
        self.assertIn("modelLoaded", data)

    def test_predict_returns_503_when_model_unavailable(self):
        res = self.client.post("/predict")
        self.assertEqual(res.status_code, 503)

    def test_upload_requires_file(self):
        res = self.client.post("/upload")
        self.assertEqual(res.status_code, 400)

    def test_date_normalization_and_matching(self):
        self.assertEqual(normalize_date_string("20/12/2026"), "2026-12-20")
        self.assertEqual(normalize_date_string("DEC 20 2026"), "2026-12-20")
        self.assertEqual(normalize_date_string("20-Dec-2026"), "2026-12-20")
        self.assertEqual(_match_date_in_text("BEST BEFORE DEC 20 2026"), "2026-12-20")
        self.assertEqual(_match_date_in_text("EXP: 2026-12-20"), "2026-12-20")

    def test_upload_ocr_extracts_month_name_and_numeric_dates(self):
        for label in ("EXP: 20/12/2026", "EXP: DEC 20 2026"):
            img = np.full((200, 560, 3), 255, dtype=np.uint8)
            cv2.putText(img, label, (30, 115), cv2.FONT_HERSHEY_SIMPLEX, 1.3, (0, 0, 0), 3)
            ok, buf = cv2.imencode(".png", img)
            self.assertTrue(ok)
            res = self.client.post(
                "/upload",
                data={"file": (io.BytesIO(buf.tobytes()), "expiry.png")},
                content_type="multipart/form-data",
            )
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.get_json()["expiry_date"], "2026-12-20")


if __name__ == "__main__":
    unittest.main()
