"""URL configuration for greenbite_sql project."""
from django.contrib import admin
from django.urls import path

from audit import views

urlpatterns = [
    path("admin/", admin.site.urls),
    path("health", views.health, name="health"),
    path("api/logs/", views.logs, name="logs"),
    path("api/summary/", views.summary, name="summary"),
]
