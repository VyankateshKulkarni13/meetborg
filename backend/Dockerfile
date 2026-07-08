# ──────────────────────────────────────────────────────────────────────────────
# MeetBorg Backend — FastAPI
# ──────────────────────────────────────────────────────────────────────────────
FROM python:3.11-slim

# System deps (psycopg2-dev, curl for Docker CLI download)
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev curl \
    && rm -rf /var/lib/apt/lists/*

# Install Docker CLI (static binary — needed to spawn bot-worker containers)
RUN curl -fsSL https://download.docker.com/linux/static/stable/x86_64/docker-24.0.7.tgz | \
    tar xzf - --strip-components=1 -C /usr/local/bin docker/docker && \
    chmod +x /usr/local/bin/docker && \
    docker --version

WORKDIR /app

# Install Python dependencies (minimal set for the API server)
COPY requirements-minimal.txt .
RUN pip install --no-cache-dir -r requirements-minimal.txt

# Copy backend source code
COPY . .

# Create recordings directory
RUN mkdir -p /app/recordings

EXPOSE 8000

# Start the FastAPI server
CMD ["python", "start.py"]
