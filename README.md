# ProjectDNA

ProjectDNA is a dark, bilingual software repository analysis platform built with Flask, SQLite, SQLAlchemy, vanilla JavaScript, Chart.js, and D3.js.

## Features

- ZIP and public GitHub repository import
- Static source analysis without executing imported code
- DNA fingerprinting
- Language, quality, dependency, security, architecture, and health analysis
- Interactive dashboard, architecture map, and project comparison
- Persistent SQLite history
- JSON and PDF report exports
- Optional local assistant responses based on stored analysis data
- Persian RTL default interface and English layout support

## Run locally

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open `http://localhost:5000`.

## Tests

```bash
pytest -q
```

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/projects` | List analyzed projects |
| GET | `/api/projects/<id>` | Get project and analysis |
| POST | `/api/import/zip` | Upload a ZIP archive |
| POST | `/api/import/github` | Import a public GitHub repository |
| GET | `/api/projects/<id>/report?format=json` | Download JSON report |
| GET | `/api/projects/<id>/report?format=pdf` | Download PDF report |
| GET | `/api/projects/compare?ids=1,2` | Compare projects |
| POST | `/api/assistant` | Ask the local project assistant |

GitHub public repository imports use the GitHub REST API. Set `GITHUB_TOKEN` if higher API rate limits are needed.

## Security model

Imported archives are extracted only for read-only static analysis. ZIP paths containing traversal segments are rejected, temporary extraction directories are removed, source files are never executed, and secret detection is defensive pattern matching rather than live credential verification.
