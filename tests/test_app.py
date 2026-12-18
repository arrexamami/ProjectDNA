import io
import tempfile
import zipfile
from pathlib import Path

import pytest

import app as app_module


@pytest.fixture()
def client(tmp_path, monkeypatch):
    app_module.app.config.update(TESTING=True)
    with app_module.app.app_context():
        app_module.db.session.remove()
        app_module.db.drop_all()
        app_module.db.create_all()
        with app_module.app.test_client() as test_client:
            yield test_client


def test_dashboard_page(client):
    response = client.get("/")
    assert response.status_code == 200
    assert b"ProjectDNA" in response.data


def test_zip_import_and_persistence(client):
    memory = io.BytesIO()
    with zipfile.ZipFile(memory, "w") as archive:
        archive.writestr("sample/main.py", "print('hello')\n# TODO: improve\n")
        archive.writestr("sample/package.json", '{"dependencies":{"flask":"3.1.0"}}')
    memory.seek(0)
    response = client.post(
        "/api/import/zip",
        data={"file": (memory, "sample.zip")},
        content_type="multipart/form-data",
    )
    assert response.status_code == 201
    payload = response.get_json()
    assert payload["analysis"]["languages"][0]["name"] == "Python"
    assert payload["analysis"]["dependency_count"] == 1
    detail = client.get(f"/api/projects/{payload['id']}")
    assert detail.status_code == 200
    assert detail.get_json()["name"] == "sample"


def test_zip_import_requires_valid_archive(client):
    response = client.post(
        "/api/import/zip",
        data={"file": (io.BytesIO(b"not a zip"), "bad.zip")},
        content_type="multipart/form-data",
    )
    assert response.status_code == 400
    assert "ZIP" in response.get_json()["error"] or "zip" in response.get_json()["error"]


def test_json_and_pdf_reports(client):
    project = app_module.Project(
        name="demo",
        source="https://github.com/example/demo",
        source_type="github",
        analysis=app_module.analyze_directory(Path(tempfile.gettempdir())),
    )
    app_module.db.session.add(project)
    app_module.db.session.commit()
    json_response = client.get(f"/api/projects/{project.id}/report?format=json")
    assert json_response.status_code == 200
    assert json_response.mimetype == "application/json"
    pdf_response = client.get(f"/api/projects/{project.id}/report?format=pdf")
    assert pdf_response.status_code == 200
    assert pdf_response.mimetype == "application/pdf"
    assert pdf_response.data.startswith(b"%PDF")


def test_github_url_validation(client):
    response = client.post("/api/import/github", json={"url": "https://example.com/owner/repo"})
    assert response.status_code == 400
