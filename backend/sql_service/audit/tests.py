import json

from django.test import TestCase


class FoodEventLogTests(TestCase):
    def test_health_endpoint(self):
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "ok")

    def test_create_list_and_summary(self):
        create_res = self.client.post(
            "/api/logs/",
            data=json.dumps(
                {
                    "item_name": "Tomatoes",
                    "category": "Produce",
                    "action": "donated",
                    "quantity": 5,
                    "actor_email": "user@example.com",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(create_res.status_code, 201)
        self.assertEqual(create_res.json()["item_name"], "Tomatoes")

        list_res = self.client.get("/api/logs/")
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.json()["logs"]), 1)

        summary_res = self.client.get("/api/summary/")
        self.assertEqual(summary_res.status_code, 200)
        self.assertEqual(summary_res.json()["by_action"][0]["action"], "donated")
        self.assertEqual(summary_res.json()["by_action"][0]["total_quantity"], 5.0)

    def test_cors_headers_and_preflight(self):
        preflight = self.client.options("/api/logs/", HTTP_ORIGIN="http://localhost:5173")
        self.assertEqual(preflight.status_code, 204)
        self.assertEqual(preflight["Access-Control-Allow-Origin"], "http://localhost:5173")

        res = self.client.get("/health", HTTP_ORIGIN="http://localhost:5173")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Access-Control-Allow-Origin"], "http://localhost:5173")
