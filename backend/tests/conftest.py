import os

os.environ["APP_ENV"] = "test"
os.environ["SEED_DEMO"] = "false"
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SECRET_KEY"] = "test-secret-key-at-least-32-bytes"
os.environ["BLOCKCHAIN_MODE"] = "simulated"

import pytest
from fastapi.testclient import TestClient

from app.core.database import Base, engine
from app.main import app


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as test_client:
        yield Api(test_client)
    Base.metadata.drop_all(bind=engine)


class Api:
    def __init__(self, client: TestClient):
        self.client = client

    def request(self, method: str, url: str, **kwargs):
        headers = {"X-Requested-With": "greenchain"}
        headers.update(kwargs.pop("headers", {}))
        return self.client.request(method, url, headers=headers, **kwargs)

    def get(self, url: str, **kwargs):
        return self.request("GET", url, **kwargs)

    def post(self, url: str, **kwargs):
        return self.request("POST", url, **kwargs)

    def patch(self, url: str, **kwargs):
        return self.request("PATCH", url, **kwargs)

    def delete(self, url: str, **kwargs):
        return self.request("DELETE", url, **kwargs)
