# SURAKSHA AI — API v2 Specification

**Base URL (Production):** `https://suraksha-ai-backend-wtej.onrender.com`
**Versioned Prefix:** `/api/v2`
**Legacy Compatible Prefix:** `/api` (preserved for existing v1.0.0 Android APKs)
**Response Header:** `X-Suraksha-API-Version: v2` (or `v1`)

## Authentication
Include the JWT token returned from `/api/v2/auth/login` or `/api/v2/auth/register`:
```http
Authorization: Bearer <jwt_token>
```

## Core Endpoints
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v2/health` | Public | Live backend, MongoDB Atlas, and AI status |
| `GET` | `/api/v2/meta` | Public | API version, backend version, min supported app version |
| `POST` | `/api/v2/auth/register` | Public | Register user account |
| `POST` | `/api/v2/auth/login` | Public | Authenticate email/password, returns JWT |
| `GET` | `/api/v2/auth/me` | Required | Current authenticated user profile |
| `POST` | `/api/v2/scan/text` | Optional | Multilingual SMS/text scam detection |
| `POST` | `/api/v2/scan/link` | Optional | URL redirect + heuristic + Safe Browsing check |
| `POST` | `/api/v2/scan/qr` | Optional | QR payload & UPI/URL inspection |
| `POST` | `/api/v2/scan/image` | Optional | Screenshot OCR (`tesseract.js`) + scam scan |
| `POST` | `/api/v2/scan/audio` | Optional | Audio STT (AssemblyAI) + transcript scam scan |
| `GET` | `/api/v2/scans` | Required | Authenticated scan history |
| `GET/POST/DELETE` | `/api/v2/evidence` | Required | Evidence Vault CRUD with SHA-256 deduplication |
| `POST` | `/api/v2/assistant/chat` | Optional | Multilingual SURAKSHA AI Assistant |
| `GET/DELETE` | `/api/v2/assistant/history` | Required | Persistent Assistant chat history |
| `GET/POST/DELETE` | `/api/v2/family` | Required | Family Circle management & alert dispatch |
| `GET/PUT` | `/api/v2/user/preferences` | Required | Synced user settings |
| `GET` | `/api/v2/intelligence` | Public | Scam intelligence feed |
| `GET` | `/api/v2/config/remote` | Public | Remote feature configuration |
| `GET/POST` | `/api/v2/complaints/*` | Optional | Cybercrime complaint draft lifecycle |

## Standard Error Format
```json
{ "error": "Human-readable message without internal stack traces or secrets" }
```

## Required Production Environment Variables
- `MONGODB_URI` — MongoDB Atlas connection string (`mongodb+srv://...`)
- `MONGODB_DB_NAME` — `suraksha_ai`
- `JWT_SECRET` — strong random secret (auto-generated on Render)
- `GEMINI_API_KEY` — Google AI Studio API key (`AIza...`)
- `GEMINI_MODEL` — `gemini-2.0-flash`
- `ASSEMBLYAI_API_KEY` — AssemblyAI speech-to-text key
- `CORS_ORIGINS` — optional comma-separated allowlist
