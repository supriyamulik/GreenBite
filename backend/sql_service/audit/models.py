from django.db import models


class FoodEventLog(models.Model):
    """Relational SQL record of food inventory and donation events."""

    ACTION_CHOICES = [
        ("added", "Added"),
        ("donated", "Donated"),
        ("consumed", "Consumed"),
        ("expired", "Expired"),
    ]

    item_name = models.CharField(max_length=120)
    category = models.CharField(max_length=60, default="General")
    action = models.CharField(max_length=20, choices=ACTION_CHOICES, default="added")
    quantity = models.FloatField(default=1.0)
    actor_email = models.EmailField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.item_name} ({self.action}) - {self.quantity}"
