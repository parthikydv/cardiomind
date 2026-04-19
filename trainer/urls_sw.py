from django.urls import path

from .views import service_worker

urlpatterns = [
    path("", service_worker, name="service-worker"),
]
