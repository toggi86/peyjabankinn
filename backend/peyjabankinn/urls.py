from django.contrib import admin
from django.urls import path, include

from accounts.admin_login import admin_login

urlpatterns = [
    path('admin/login/', admin_login),
    path('admin/', admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/', include('api.urls')),
]

