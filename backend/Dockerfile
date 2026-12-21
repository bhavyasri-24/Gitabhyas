# Gitabhyas API — Render Web Service (Docker)
FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim

WORKDIR /app

COPY pyproject.toml uv.lock README.md ./
COPY app ./app
COPY gita_data ./gita_data

RUN uv sync --frozen --no-dev

ENV PATH="/app/.venv/bin:$PATH"
ENV PYTHONUNBUFFERED=1

# Render sets PORT; default for local docker run
ENV PORT=8000
EXPOSE 8000

CMD sh -c 'uvicorn app.main:app --host 0.0.0.0 --port "${PORT}"'