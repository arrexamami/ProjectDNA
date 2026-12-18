import os
import io
import json
import shutil
import tempfile
import zipfile
import re
from pathlib import Path
from urllib.parse import urlparse

import requests
from flask import Flask, jsonify, render_template, request, send_file
from flask_sqlalchemy import SQLAlchemy

BASE_DIR = Path(__file__).resolve().parent
app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = f"sqlite:///{BASE_DIR / 'instance' / 'projectdna.db'}"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["MAX_CONTENT_LENGTH"] = 100 * 1024 * 1024
(BASE_DIR / "instance").mkdir(exist_ok=True)
db = SQLAlchemy(app)


class Project(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    source = db.Column(db.String(500), nullable=False)
    source_type = db.Column(db.String(20), nullable=False)
    analysis = db.Column(db.JSON, nullable=False)
    created_at = db.Column(db.DateTime, server_default=db.func.now())


LANGUAGE_EXTENSIONS = {
    ".py": "Python", ".js": "JavaScript", ".ts": "TypeScript", ".tsx": "TypeScript",
    ".jsx": "JavaScript", ".java": "Java", ".c": "C", ".h": "C", ".cpp": "C++",
    ".cxx": "C++", ".cc": "C++", ".cs": "C#", ".go": "Go", ".rs": "Rust",
    ".rb": "Ruby", ".php": "PHP", ".swift": "Swift", ".kt": "Kotlin",
    ".kts": "Kotlin", ".html": "HTML", ".css": "CSS", ".scss": "SCSS",
    ".vue": "Vue", ".svelte": "Svelte", ".sql": "SQL", ".sh": "Shell",
}
TEXT_EXTENSIONS = set(LANGUAGE_EXTENSIONS) | {
    ".json", ".xml", ".yaml", ".yml", ".toml", ".ini", ".md", ".txt",
}
SKIP_DIRS = {
    ".git", ".svn", ".hg", "node_modules", "vendor", "dist", "build",
    "__pycache__", ".venv", "venv", "target", "coverage",
}
SECRET_PATTERNS = (
    ("Potential API key", "api[_-]?key"),
    ("Potential access token", "(access|auth)[_-]?token"),
    ("Potential AWS key", "AKIA[0-9A-Z]{16}"),
    ("Private key marker", "-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----"),
)


def iter_source_files(root):
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.suffix.lower() not in TEXT_EXTENSIONS:
            continue
        yield path


def analyze_directory(root):
    language_counts = {}
    file_count = 0
    code_lines = 0
    comment_lines = 0
    blank_lines = 0
    todo_lines = []
    security_findings = []
    imports = []
    dependencies = {}
    large_files = []
    for path in iter_source_files(root):
        file_count += 1
        language = LANGUAGE_EXTENSIONS.get(path.suffix.lower())
        if language:
            language_counts[language] = language_counts.get(language, 0) + 1
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        lines = text.splitlines()
        code_lines += sum(bool(line.strip()) for line in lines)
        blank_lines += sum(not line.strip() for line in lines)
        comment_lines += sum(line.lstrip().startswith(("#", "//", "/*", "*")) for line in lines)
        todo_lines.extend(line.strip() for line in lines if "TODO" in line.upper())
        if len(lines) > 500:
            large_files.append({"path": str(path.relative_to(root)), "lines": len(lines)})
        for name, pattern in SECRET_PATTERNS:
            if re.search(pattern, text, re.I):
                security_findings.append({
                    "severity": "high",
                    "title": name,
                    "detail": f"Detected in {path.relative_to(root)}",
                })
        if path.name == "package.json":
            try:
                package = json.loads(text)
                dependencies["npm"] = sorted(set(
                    list(package.get("dependencies", {})) + list(package.get("devDependencies", {}))
                ))
            except json.JSONDecodeError:
                pass
        elif path.name == "requirements.txt":
            dependencies["pip"] = sorted({
                line.strip().split("==")[0].split(">=")[0].split("<")[0]
                for line in lines if line.strip() and not line.startswith("#")
            })
        elif path.name == "pyproject.toml":
            for line in lines:
                stripped = line.strip()
                if stripped.startswith(("dependencies =", "requires =")):
                    continue
    total = sum(language_counts.values()) or 1
    languages = [
        {"name": name, "files": count, "percent": round(count * 100 / total, 1)}
        for name, count in sorted(language_counts.items(), key=lambda item: item[1], reverse=True)
    ]
    dependency_count = sum(len(values) for values in dependencies.values())
    quality_score = max(0, min(100, 100 - len(todo_lines) * 2 - len(large_files) * 3))
    security_score = max(0, 100 - len(security_findings) * 15)
    health = round((quality_score * 0.45 + security_score * 0.35 +
                    (75 if file_count else 40) * 0.20))
    architecture = {
        "root": {"type": "repository", "children": [
            {"name": directory.name, "type": "directory", "size": sum(
                1 for _ in directory.rglob("*") if _.is_file()
            )}
            for directory in sorted(root.iterdir(), key=lambda p: p.name)
            if directory.is_dir() and directory.name not in SKIP_DIRS
        ]},
    }
    return {
        "name": root.name,
        "file_count": file_count,
        "code_lines": code_lines,
        "comment_lines": comment_lines,
        "blank_lines": blank_lines,
        "languages": languages,
        "dependencies": dependencies,
        "dependency_count": dependency_count,
        "quality": {
            "score": quality_score,
            "todos": len(todo_lines),
            "large_files": large_files,
            "todo_examples": todo_lines[:20],
        },
        "security": {
            "score": security_score,
            "finding_count": len(security_findings),
            "findings": security_findings,
        },
        "health_score": health,
        "architecture": architecture,
        "fingerprint": {
            "sha": __import__("hashlib").sha256(
                json.dumps(languages + [str(dependency_count)], sort_keys=True).encode()
            ).hexdigest()[:16],
            "profile": " ".join(item["name"] for item in languages[:4]) or "No detected source",
        },
        "roadmap": [
            {"priority": "High", "title": "Strengthen security coverage",
             "detail": "Review secret findings and add automated secret scanning."},
            {"priority": "Medium", "title": "Improve test coverage",
             "detail": "Add tests around critical and frequently changed modules."},
            {"priority": "Low", "title": "Refactor large modules",
             "detail": f"{len(large_files)} source files exceed 500 lines."},
        ],
    }


def github_archive_url(repo_url):
    parsed = urlparse(repo_url)
    if parsed.hostname != "github.com":
        raise ValueError("Only github.com public repository URLs are supported")
    parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(parts) < 2:
        raise ValueError("Invalid GitHub repository URL")
    owner, repo = parts[0], parts[1].removesuffix(".git")
    return f"https://api.github.com/repos/{owner}/{repo}/zipball"


def extract_zip_upload(storage):
    temp_dir = Path(tempfile.mkdtemp(prefix="projectdna-"))
    archive = temp_dir / "project.zip"
    storage.save(archive)
    with zipfile.ZipFile(archive) as zf:
        zf.extractall(temp_dir, members=[
            member for member in zf.namelist()
            if not (member.startswith("/") or ".." in Path(member).parts)
        ])
    archive.unlink()
    candidates = [p for p in temp_dir.iterdir() if p.is_dir()]
    root = candidates[0] if candidates and len(candidates) == 1 else temp_dir
    return temp_dir, root


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/<page>")
def pages(page):
    allowed = {
        "dashboard", "import", "overview", "architecture", "languages",
        "quality", "security", "dependencies", "assistant", "health",
        "roadmap", "history", "comparison", "settings", "about",
    }
    if page not in allowed:
        return "Not found", 404
    return render_template("index.html")


@app.route("/api/projects")
def projects():
    items = Project.query.order_by(Project.created_at.desc()).all()
    return jsonify([{
        "id": p.id, "name": p.name, "source": p.source,
        "source_type": p.source_type, "created_at": p.created_at.isoformat(),
        "health_score": p.analysis.get("health_score"),
    } for p in items])


@app.route("/api/projects/<int:project_id>")
def project_detail(project_id):
    project = db.get_or_404(Project, project_id)
    return jsonify({
        "id": project.id, "name": project.name, "source": project.source,
        "source_type": project.source_type, "created_at": project.created_at.isoformat(),
        "analysis": project.analysis,
    })


@app.route("/api/import/zip", methods=["POST"])
def import_zip():
    if "file" not in request.files:
        return jsonify({"error": "ZIP file is required"}), 400
    file = request.files["file"]
    if not file.filename.lower().endswith(".zip"):
        return jsonify({"error": "Only ZIP files are accepted"}), 400
    temp_dir = None
    try:
        temp_dir, root = extract_zip_upload(file)
        analysis = analyze_directory(root)
        analysis["name"] = Path(file.filename).stem
        project = Project(name=analysis["name"], source=file.filename,
                          source_type="zip", analysis=analysis)
        db.session.add(project)
        db.session.commit()
        return jsonify({"id": project.id, "analysis": analysis}), 201
    except zipfile.BadZipFile:
        return jsonify({"error": "The uploaded file is not a valid ZIP archive"}), 400
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400
    finally:
        if temp_dir:
            shutil.rmtree(temp_dir, ignore_errors=True)


@app.route("/api/import/github", methods=["POST"])
def import_github():
    payload = request.get_json(silent=True) or {}
    repo_url = payload.get("url", "").strip()
    if not repo_url:
        return jsonify({"error": "GitHub repository URL is required"}), 400
    try:
        archive_url = github_archive_url(repo_url)
        response = requests.get(archive_url, timeout=30, headers={"Accept": "application/vnd.github+json"})
        if response.status_code != 200:
            return jsonify({"error": "Repository is not accessible or is private"}), 404
        temp_dir = Path(tempfile.mkdtemp(prefix="projectdna-"))
        archive = temp_dir / "repo.zip"
        archive.write_bytes(response.content)
        with zipfile.ZipFile(archive) as zf:
            zf.extractall(temp_dir, members=[
                member for member in zf.namelist()
                if not (member.startswith("/") or ".." in Path(member).parts)
            ])
        archive.unlink()
        candidates = [p for p in temp_dir.iterdir() if p.is_dir()]
        root = candidates[0] if candidates else temp_dir
        analysis = analyze_directory(root)
        parts = [p for p in urlparse(repo_url).path.strip("/").split("/") if p]
        name = parts[1].removesuffix(".git") if len(parts) > 1 else "GitHub Project"
        analysis["name"] = name
        project = Project(name=name, source=repo_url, source_type="github", analysis=analysis)
        db.session.add(project)
        db.session.commit()
        shutil.rmtree(temp_dir, ignore_errors=True)
        return jsonify({"id": project.id, "analysis": analysis}), 201
    except (ValueError, zipfile.BadZipFile, requests.RequestException) as exc:
        return jsonify({"error": str(exc)}), 400


@app.route("/api/projects/<int:project_id>/report")
def report(project_id):
    project = db.get_or_404(Project, project_id)
    report_format = request.args.get("format", "html")
    if report_format == "json":
        return send_file(
            io.BytesIO(json.dumps(project.analysis, ensure_ascii=False, indent=2).encode("utf-8")),
            mimetype="application/json",
            as_attachment=True,
            download_name=f"{project.name}-report.json",
        )
    if report_format == "pdf":
        from reportlab.lib.pagesizes import A4
        from reportlab.lib import colors
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        from reportlab.pdfgen import canvas
        pdf_buffer = io.BytesIO()
        pdf = canvas.Canvas(pdf_buffer, pagesize=A4)
        width, height = A4
        pdf.setFillColor(colors.HexColor("#172033"))
        pdf.setFont("Helvetica-Bold", 20)
        pdf.drawString(40, height - 60, f"ProjectDNA - {project.name}")
        pdf.setFont("Helvetica", 11)
        analysis = project.analysis
        rows = [
            ("Health score", f"{analysis['health_score']}/100"),
            ("Files", str(analysis["file_count"])),
            ("Code lines", str(analysis["code_lines"])),
            ("Dependencies", str(analysis["dependency_count"])),
            ("Security findings", str(analysis["security"]["finding_count"])),
        ]
        y = height - 110
        for label, value in rows:
            pdf.setFillColor(colors.HexColor("#8057ff"))
            pdf.rect(40, y - 8, 515, 28, fill=1, stroke=0)
            pdf.setFillColor(colors.white)
            pdf.setFont("Helvetica-Bold", 11)
            pdf.drawString(52, y + 2, f"{label}: {value}")
            y -= 38
        pdf.setFillColor(colors.HexColor("#172033"))
        pdf.setFont("Helvetica-Bold", 14)
        pdf.drawString(40, y - 10, "Language Intelligence")
        y -= 35
        pdf.setFont("Helvetica", 11)
        for language in analysis["languages"]:
            pdf.drawString(50, y, f"{language['name']}: {language['percent']}%")
            y -= 18
        pdf.setTitle(f"{project.name} - ProjectDNA Report")
        pdf.save()
        pdf_buffer.seek(0)
        return send_file(
            pdf_buffer,
            mimetype="application/pdf",
            as_attachment=True,
            download_name=f"{project.name}-report.pdf",
        )
    html = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
    <title>{project.name} - ProjectDNA Report</title>
    <style>body{{font-family:Arial;padding:40px;color:#172033}} h1{{color:#4f46e5}}
    .grid{{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}}
    .card{{border:1px solid #ddd;border-radius:12px;padding:16px}}
    </style></head><body><h1>{project.name}</h1><p>ProjectDNA professional analysis report</p>
    <div class="grid"><div class="card"><b>Health</b><h2>{project.analysis['health_score']}/100</h2></div>
    <div class="card"><b>Files</b><h2>{project.analysis['file_count']}</h2></div>
    <div class="card"><b>Dependencies</b><h2>{project.analysis['dependency_count']}</h2></div></div>
    <h2>Languages</h2><ul>{''.join(f"<li>{x['name']}: {x['percent']}%</li>" for x in project.analysis['languages'])}</ul>
    <h2>Security findings</h2><p>{project.analysis['security']['finding_count']} finding(s)</p>
    <p>Generated by ProjectDNA</p><script>window.print()</script></body></html>"""
    return send_file(
        io.BytesIO(html.encode("utf-8")),
        mimetype="text/html",
        as_attachment=True,
        download_name=f"{project.name}-report.html",
    )


@app.route("/api/projects/compare")
def compare():
    ids = [int(value) for value in request.args.get("ids", "").split(",") if value.isdigit()]
    projects = [db.get_or_404(Project, project_id) for project_id in ids[:5]]
    return jsonify([{
        "id": p.id, "name": p.name, "health_score": p.analysis["health_score"],
        "file_count": p.analysis["file_count"], "dependency_count": p.analysis["dependency_count"],
        "security_score": p.analysis["security"]["score"],
        "quality_score": p.analysis["quality"]["score"],
        "languages": p.analysis["languages"],
    } for p in projects])


@app.route("/api/assistant", methods=["POST"])
def assistant():
    payload = request.get_json(silent=True) or {}
    question = payload.get("question", "").strip()
    project_id = payload.get("project_id")
    if not question:
        return jsonify({"error": "Question is required"}), 400
    project = db.get(Project, project_id) if project_id else None
    if project:
        analysis = project.analysis
        answer = (
            f"برای «{project.name}»، امتیاز سلامت {analysis['health_score']} از 100 است. "
            f"{analysis['security']['finding_count']} یافته امنیتی و "
            f"{analysis['dependency_count']} وابستگی شناسایی شد. "
            f"زبان‌های اصلی: {', '.join(x['name'] for x in analysis['languages'][:3]) or 'نامشخص'}."
        )
    else:
        answer = "ابتدا یک پروژه وارد کنید تا دستیار بتواند امتیاز، زبان‌ها، وابستگی‌ها و یافته‌های امنیتی آن را تحلیل کند."
    return jsonify({"answer": answer})


@app.route("/api/settings", methods=["GET", "POST"])
def settings():
    if request.method == "POST":
        payload = request.get_json(silent=True) or {}
        return jsonify({"saved": True, "settings": payload})
    return jsonify({"language": "fa", "theme": "dark", "github_token_configured": bool(os.getenv("GITHUB_TOKEN"))})


with app.app_context():
    db.create_all()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
