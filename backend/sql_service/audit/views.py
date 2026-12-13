import json

from django.db.models import Count, Sum
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_http_methods

from .models import FoodEventLog

VALID_ACTIONS = {choice[0] for choice in FoodEventLog.ACTION_CHOICES}


def _serialize_log(log):
    return {
        "id": log.id,
        "item_name": log.item_name,
        "category": log.category,
        "action": log.action,
        "quantity": log.quantity,
        "actor_email": log.actor_email,
        "created_at": log.created_at.isoformat(),
    }


@require_GET
def health(_request):
    """Return service health and SQL database connectivity status."""
    total = FoodEventLog.objects.count()
    return JsonResponse({"status": "ok", "database": "sqlite3", "totalLogs": total})


@csrf_exempt
@require_http_methods(["GET", "POST"])
def logs(request):
    """List recent food event logs or create a new log entry."""
    if request.method == "GET":
        limit = min(int(request.GET.get("limit", 50)), 200)
        queryset = FoodEventLog.objects.all()[:limit]
        return JsonResponse({"logs": [_serialize_log(item) for item in queryset]})

    try:
        payload = json.loads(request.body.decode("utf-8") or "{}")
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON body"}, status=400)

    item_name = str(payload.get("item_name", "")).strip()
    if not item_name:
        return JsonResponse({"error": "item_name is required"}, status=400)

    action = str(payload.get("action", "added")).strip().lower()
    if action not in VALID_ACTIONS:
        return JsonResponse({"error": f"action must be one of {sorted(VALID_ACTIONS)}"}, status=400)

    try:
        quantity = float(payload.get("quantity", 1.0))
    except (TypeError, ValueError):
        return JsonResponse({"error": "quantity must be a number"}, status=400)

    entry = FoodEventLog.objects.create(
        item_name=item_name,
        category=str(payload.get("category", "General")).strip() or "General",
        action=action,
        quantity=quantity,
        actor_email=str(payload.get("actor_email", "")).strip(),
    )
    return JsonResponse(_serialize_log(entry), status=201)


@require_GET
def summary(_request):
    """Return SQL-aggregated counts and quantities grouped by action and category."""
    by_action = list(
        FoodEventLog.objects.values("action")
        .annotate(count=Count("id"), total_quantity=Sum("quantity"))
        .order_by("action")
    )
    by_category = list(
        FoodEventLog.objects.values("category")
        .annotate(count=Count("id"), total_quantity=Sum("quantity"))
        .order_by("-count")
    )
    return JsonResponse({"by_action": by_action, "by_category": by_category})
