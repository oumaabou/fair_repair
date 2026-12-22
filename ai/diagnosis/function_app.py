"""Azure Functions entry point (Python v2 programming model).

POST /api/diagnose   body: report JSON (see pipeline/diagnose.py)  -> DiagnosisResponse JSON
GET  /api/health

Called only by the backend, with the function key in the `x-functions-key` header.
"""
import json
import logging

import azure.functions as func

from pipeline.diagnose import Deps, diagnose

app = func.FunctionApp(http_auth_level=func.AuthLevel.FUNCTION)
_deps = None


def _get_deps() -> Deps:
    global _deps
    if _deps is None:
        _deps = Deps.from_env()
    return _deps


@app.route(route="diagnose", methods=["POST"])
def diagnose_http(req: func.HttpRequest) -> func.HttpResponse:
    try:
        report = req.get_json()
    except ValueError:
        return _json({"error": "BAD_REQUEST", "message": "Body must be JSON."}, 400)
    if not any(report.get(k) for k in ("text", "audioUrl", "imageUrls", "videoUrl")) and not report.get("followUps"):
        return _json({"error": "BAD_REQUEST",
                      "message": "Provide at least one of text, audioUrl, imageUrls, videoUrl."}, 400)
    try:
        return _json(diagnose(report, _get_deps()), 200)
    except Exception:
        logging.exception("diagnosis failed")
        return _json({"error": "DIAGNOSIS_FAILED", "message": "The diagnosis could not be completed."}, 500)


@app.route(route="health", methods=["GET"], auth_level=func.AuthLevel.ANONYMOUS)
def health(req: func.HttpRequest) -> func.HttpResponse:
    return _json({"status": "ok"}, 200)


def _json(body, code):
    return func.HttpResponse(json.dumps(body), status_code=code, mimetype="application/json")
