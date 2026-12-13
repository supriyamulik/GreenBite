import os

from django.http import HttpResponse


class SimpleCorsMiddleware:
    """Lightweight CORS middleware allowing configurable frontend origins."""

    def __init__(self, get_response):
        self.get_response = get_response
        raw_origins = os.getenv("CORS_ORIGIN", "http://localhost:5173,http://localhost:3000")
        self.allowed_origins = {
            origin.strip() for origin in raw_origins.split(",") if origin.strip()
        }

    def _apply_cors_headers(self, request, response):
        origin = request.headers.get("Origin", "")
        if "*" in self.allowed_origins:
            response["Access-Control-Allow-Origin"] = "*"
        elif origin in self.allowed_origins:
            response["Access-Control-Allow-Origin"] = origin
            response["Vary"] = "Origin"

        response["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        response["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        return response

    def __call__(self, request):
        if request.method == "OPTIONS":
            return self._apply_cors_headers(request, HttpResponse(status=204))

        response = self.get_response(request)
        return self._apply_cors_headers(request, response)
