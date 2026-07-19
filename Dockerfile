FROM node:20-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    DEBIAN_FRONTEND=noninteractive \
    DATABASE_URL=sqlite:////app/data/telehealth.db \
    SECRET_KEY=dev-secret-key \
    ALGORITHM=HS256 \
    ACCESS_TOKEN_EXPIRE_MINUTES=60 \
    JIBRI_RECORDINGS_PATH=/app/data/jibri_recordings \
    VITE_API_BACKEND_URL=http://localhost:9412

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-pip python3-dev python3-venv build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY HealthCareBackend/requirements.txt /tmp/requirements.txt
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt
ENV PATH="/opt/venv/bin:$PATH"

COPY healthcare-frontend/package.json ./frontend/package.json
COPY healthcare-frontend ./frontend
COPY HealthCareBackend ./backend

RUN cd /app/frontend && npm install

RUN mkdir -p /app/data /app/backend/app/static/doctors /app/data/jibri_recordings

COPY startup.sh /startup.sh
RUN chmod +x /startup.sh

EXPOSE 7046 9412

CMD ["/startup.sh"]
