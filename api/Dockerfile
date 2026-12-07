# Build context: repository root (needs specs/rds/schemas).
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 SPECS_DIR=/srv/specs
WORKDIR /srv/api
COPY api/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY api/ .
COPY specs/ /srv/specs/
# Vendor the pinned official schemas at build time (reproducible: commit SHAs in app/registry.py).
RUN rm -rf vendor && python scripts/vendor.py
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
