from starlette.middleware.cors import CORSMiddleware
from starlette.types import ASGIApp


def create_cors_application(app: ASGIApp, allowed_origins: list[str]) -> CORSMiddleware:
    return CORSMiddleware(
        app=app,
        allow_origins=allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
