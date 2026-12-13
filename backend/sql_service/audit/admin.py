from django.contrib import admin

from .models import FoodEventLog


@admin.register(FoodEventLog)
class FoodEventLogAdmin(admin.ModelAdmin):
    list_display = ("item_name", "category", "action", "quantity", "actor_email", "created_at")
    list_filter = ("action", "category")
    search_fields = ("item_name", "actor_email")
