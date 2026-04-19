from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("", include("trainer.urls")),
    path("sw.js", include("trainer.urls_sw")),
    path("admin/", admin.site.urls),
]
