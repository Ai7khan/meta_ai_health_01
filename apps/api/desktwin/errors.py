"""RFC 9457 problem+json errors (docs/api.md §1)."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class Problem(Exception):
    def __init__(self, status: int, code: str, title: str, detail: str = "") -> None:
        self.status, self.code, self.title, self.detail = status, code, title, detail


def install(app: FastAPI) -> None:
    @app.exception_handler(Problem)
    async def _problem(request: Request, exc: Problem) -> JSONResponse:
        return JSONResponse(
            {
                "type": f"https://docs.desktwin.app/errors/{exc.code.replace('_', '-')}",
                "title": exc.title,
                "status": exc.status,
                "detail": exc.detail,
                "instance": request.url.path,
                "code": exc.code,
            },
            status_code=exc.status,
            media_type="application/problem+json",
        )
