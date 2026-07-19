# Health Portal

AI-powered healthcare platform for doctors and patients — appointment management, consultations, automated transcription, and clinical report generation.

## Project Overview

Health Portal connects doctors and patients through a unified clinical workflow. Consultations are recorded and transcribed automatically, speaker-diarized into doctor and patient turns, and passed to an AI layer that drafts consultation reports and prescriptions. Doctors review and edit every AI draft before finalizing.

The platform serves two portals from a single application:

- **Doctor Portal** — dashboard, appointments, calendar, patient queue, consultations, report templates, and AI report generation.
- **Patient Portal** — appointments, prescriptions, reports, medical history, and doctor discovery.

## Features

- Role-based authentication for doctors and patients
- Appointment lifecycle: pending → scheduled → completed / cancelled
- Consultation workflow with meeting rooms and recording
- Automatic speech-to-text transcription with speaker diarization
- Multilingual transcript normalization (Hindi/Marathi → English)
- AI-generated consultation reports from a configurable template schema
- AI-drafted prescriptions with diagnosis, medicines, and investigations
- Report template builder with reusable clinical section schemas
- PDF and DOCX report export
- Doctor calendar and patient queue management
- Notifications for appointments and meeting links

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| Backend | FastAPI, SQLAlchemy, Pydantic |
| Database | PostgreSQL 15 |
| AI | Azure OpenAI |
| Storage | AWS S3, with local disk fallback |
| Deployment | Docker, Docker Compose |

## Installation

Requires Docker and Docker Compose.

```bash
git clone <repository-url>
cd health-portal
cp HealthCareBackend/.env.example HealthCareBackend/.env
docker compose up -d --build
```

Frontend: `http://localhost:7046`
Backend API docs: `http://localhost:9412/docs`

For local development without Docker, see **Run Frontend** and **Run Backend** below.

## Environment Variables

Configured in `HealthCareBackend/.env`.

### Database

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |

### Authentication

| Variable | Description |
|---|---|
| `SECRET_KEY` | JWT signing key |
| `ALGORITHM` | JWT algorithm (`HS256`) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime in minutes |

### AI Provider

All AI calls route through a single client (`app/services/llm_client.py`). Switching providers is an environment change only.

| Variable | Description |
|---|---|
| `LLM_PROVIDER` | `azure` or `openai` |
| `LLM_MODEL` | Model id for non-Azure providers |
| `LLM_BASE_URL` | Base URL for OpenAI-compatible servers |
| `LLM_TIMEOUT_SECONDS` | Request timeout |
| `LLM_MAX_RETRIES` | Retry attempts on failure |
| `AZURE_OPENAI_ENDPOINT` | Azure resource endpoint |
| `AZURE_OPENAI_DEPLOYMENT` | Azure deployment name |
| `AZURE_OPENAI_API_VERSION` | Azure API version |
| `AZURE_OPENAI_API_KEY` | Azure API key |
| `OPENAI_API_KEY` | API key when `LLM_PROVIDER=openai` |

### Speech-to-Text and Storage

S3 is optional. When these credentials are absent, generated PDFs, recordings and
branding assets are written to `app/static/uploads` and served from `/static`.

| Variable | Description |
|---|---|
| `STT_API_URL` | Speech-to-text service endpoint |
| `MULTI_STT_API_URL` | Multilingual speech-to-text endpoint |
| `AWS_REGION` | AWS region |
| `AWS_S3_BUCKET_NAME` | S3 bucket for audio and assets |
| `AWS_ACCESS_KEY_ID` | AWS access key |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key |

### Frontend

| Variable | Description |
|---|---|
| `VITE_API_BACKEND_URL` | Backend API base URL |

## Run Frontend

```bash
cd healthcare-frontend
npm install
npm run dev
```

Runs on `http://localhost:7046`.

Production build:

```bash
npm run build
npm run preview
```

## Run Backend

```bash
cd HealthCareBackend
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 9412
```

API documentation: `http://localhost:9412/docs`

## Database Setup

PostgreSQL 15 is provisioned by Docker Compose. Tables are created automatically on backend startup.

Start the database only:

```bash
docker compose up -d db
```

Demo data — doctors, patients, appointments, consultations, and report templates — is seeded automatically on first startup.

Reset the database:

```bash
docker compose down -v
docker compose up -d
```

## Folder Structure

```
health-portal/
├── docker-compose.yml
├── Dockerfile
├── startup.sh
├── README.md
│
├── HealthCareBackend/
│   ├── requirements.txt
│   ├── .env.example
│   └── app/
│       ├── main.py              # App entry, router registration, demo seed
│       ├── api/                 # Route handlers
│       ├── models/              # SQLAlchemy ORM models
│       ├── schemas/             # Pydantic request/response schemas
│       ├── services/            # Business logic, AI client, S3
│       ├── core/                # Config, database, auth, PDF generation
│       └── utils/               # Shared helpers
│
└── healthcare-frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.ts
    ├── index.html
    └── src/
        ├── App.tsx              # Root router
        ├── main.tsx             # Entry point
        ├── pages/               # Route-level views
        │   ├── doctor/          # Doctor portal pages
        │   └── RCMpages/        # Revenue cycle management
        ├── components/
        │   ├── doctor/          # Doctor feature components
        │   ├── dashboard/       # Patient dashboard components
        │   ├── layout/          # Sidebars, navigation
        │   └── ui/              # shadcn/ui primitives
        ├── contexts/            # React context providers
        ├── hooks/               # Custom hooks
        ├── api/                 # Typed API wrappers
        └── lib/                 # Axios client, utilities
```
