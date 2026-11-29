from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.cors import create_cors_application


PAGES_ORIGIN = "https://grace-pasion.github.io"


def test_preflight_allows_authorized_pages_requests():
    client = TestClient(create_cors_application(FastAPI(), [PAGES_ORIGIN]))

    response = client.options(
        "/api/projects/test/documents",
        headers={
            "Origin": PAGES_ORIGIN,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )

    assert response.status_code == 200
    assert response.headers["Access-Control-Allow-Origin"] == PAGES_ORIGIN
    assert "authorization" in response.headers["Access-Control-Allow-Headers"].lower()


def test_cors_headers_are_added_to_unhandled_error_responses():
    api = FastAPI()

    @api.get("/api/fail")
    def failing_route():
        raise RuntimeError("test server failure")

    client = TestClient(
        create_cors_application(api, [PAGES_ORIGIN]),
        raise_server_exceptions=False,
    )

    response = client.get("/api/fail", headers={"Origin": PAGES_ORIGIN})

    assert response.status_code == 500
    assert response.headers["Access-Control-Allow-Origin"] == PAGES_ORIGIN
