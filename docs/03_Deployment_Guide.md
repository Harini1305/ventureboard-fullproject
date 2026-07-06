# VentureBoard AI – Production Deployment Guide

This document describes the environment prerequisites, installation scripts, configurations, local execution, and production deployment strategies (via Render and Vercel) for the VentureBoard AI platform.

---

## 1. Deployment Architecture Diagram

The diagram below details the production deployment model where the frontend SPA is compiled and served globally via Vercel’s edge networks, and backend requests are routed via HTTPS/CORS proxying to FastAPI running on Render:

```mermaid
graph TD
    classDef client fill:#e0f2fe,stroke:#0284c7,stroke-width:1px;
    classDef server fill:#f0fdf4,stroke:#16a34a,stroke-width:1px;
    classDef database fill:#fef8e6,stroke:#d97706,stroke-width:1px;

    User([User Browser]) -->|HTTPS Requests| Vercel["Vercel CDN (Frontend SPA Host)"]
    Vercel -->|Serves Compiled Static Assets| User
    User -->|API Requests /api/...| Render["Render (Backend FastAPI ASGI Service)"]
    Render -->|JSON Session State| LocalCache[(Local Disk Cache / Temp Storage)]
    Render -->|Structured JSON Reasoning| Groq["Groq API (Llama 3.1 8B)"]
    Render -->|Real-Time Queries| DDG["DuckDuckGo Search Engine"]

    class User client;
    class Vercel,Render server;
    class LocalCache database;
```

---

## 2. Prerequisites

Before installing and deploying, verify that the target system satisfies the following runtime specifications:

| Resource | Required Version | Purpose |
| :--- | :--- | :--- |
| **Python** | 3.10.x or 3.11.x | Backend FastAPI runtime, LangChain/LangGraph, ReportLab PDF. |
| **Node.js** | 18.x or 20.x | Package manager (`npm`), Vite asset bundling, React compilation. |
| **Git** | 2.x+ | Repository version control and deployments. |
| **Groq API Key** | Valid API Key | Low-latency LLM agent inference. |

---

## 3. Local Installation & Environment Setup

### Step 1: Clone the Repository
Open a terminal and download the source code:
```bash
git clone <repository-url> ventureboard
cd ventureboard
```

### Step 2: Configure Backend Environment Variables
1. Navigate to the `backend/` directory.
2. Create or open the environment configuration file named `.env`:
   ```bash
   # Inside ventureboard/backend/.env
   GROQ_API_KEY=your_actual_groq_api_key_here
   ```
> [!IMPORTANT]
> Never commit the `.env` file containing secrets to public version control. It is already added to `.gitignore`.

### Step 3: Set Up the Python Virtual Environment
Deploy the virtual environment, activate it, and install python dependencies:

**On Windows (PowerShell)**:
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**On macOS / Linux**:
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Step 4: Install Frontend Dependencies
Navigate back to the workspace root directory and install node modules:
```bash
cd ..
npm install
```

---

## 4. Running the Application Locally

To test the application locally, run both the backend and frontend concurrently in separate terminal sessions:

### Start the Backend Server
1. Open a terminal and navigate to `backend/`.
2. Activate the virtual environment.
3. Run the ASGI server:
   ```bash
   python run.py
   ```
   *Alternative command:*
   ```bash
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```
   The API will start listening on [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Verify availability by visiting [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health).

### Start the Frontend Dev Server
1. Open a second terminal at the workspace root directory.
2. Run Vite:
   ```bash
   npm run dev
   ```
   The client interface will start on [http://localhost:5173/](http://localhost:5173/). 
   Vite’s HMR proxy, defined in `vite.config.js`, automatically routes any frontend `/api` requests to `http://127.0.0.1:8000`.

---

## 5. Production Deployment

### Option A: Backend Hosting via Render
Render provides an excellent platform for deploying FastAPI services:
1. Sign in to the [Render Dashboard](https://dashboard.render.com/).
2. Click **New +** and select **Web Service**.
3. Connect your Git repository.
4. Configure the Web Service build settings:
   - **Name**: `ventureboard-backend`
   - **Environment**: `Python`
   - **Region**: Select region closest to your users.
   - **Branch**: `main`
   - **Root Directory**: `backend` (leaves frontend out of backend build context)
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. In the **Environment** section, add your environment variables:
   - Key: `GROQ_API_KEY`
   - Value: `your_actual_groq_api_key`
6. Click **Create Web Service**. 
   Render will deploy the service and provide an HTTPS endpoint (e.g., `https://ventureboard-backend.onrender.com`).

### Option B: Frontend Hosting via Vercel
Vercel is optimal for hosting the React Single Page Application:
1. Sign in to the [Vercel Dashboard](https://vercel.com).
2. Click **Add New** -> **Project** and import your repository.
3. Configure the Vercel project settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `./` (workspace root directory)
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add a `vercel.json` file in the workspace root directory to proxy frontend API requests to Render:
   ```json
   {
     "rewrites": [
       {
         "source": "/api/:path*",
         "destination": "https://ventureboard-backend.onrender.com/api/:path*"
       },
       {
         "source": "/(.*)",
         "destination": "/index.html"
       }
     ]
   }
   ```
5. Click **Deploy**. Vercel will bundle the static bundle and publish it onto an HTTPS custom subdomain (e.g., `https://ventureboard-ai.vercel.app`).

---

## 6. Environment Configurations

### Cross-Origin Resource Sharing (CORS)
FastAPI has CORS middleware configured in `backend/app/main.py` enabling cross-domain requests:
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)
```
In high-security enterprise environments, replace `'*'` with the specific Vercel production URL (e.g., `['https://ventureboard-ai.vercel.app']`).

### HTTPS / SSL
- All production hosting options (Render, Vercel) provision SSL certificates automatically and enforce traffic redirecting from HTTP to HTTPS.
- In backend configurations, ensure that redirects don't lose custom headers during proxying. Vercel's proxy mappings natively support transparent header forwarding.

---

## 7. Troubleshooting Deployment Issues

### Issue 1: Connection Refused in E2E Tests or Frontend
- **Cause**: Backend server is inactive or running on a different port than expected.
- **Fix**: Verify Uvicorn logs. Ensure uvicorn binds to `127.0.0.1:8000` (or the port specified in `vite.config.js`).

### Issue 2: Groq API Error - Rate Limit Exceeded or Bad Request
- **Cause**: Invalid API key or hitting model rate limits.
- **Fix**: Check backend `.env` variables. Verify key format (`gsk_...`). Check your usage limits on the Groq Console dashboard.

### Issue 3: PDF Upload Fails with Status Code 400
- **Cause**: Document failed strict guardrails (e.g., detected as Resume/Contract/Invoice, or PDF lacks selectable text).
- **Fix**: Pitch decks must contain text-selectable fonts (not images) and have at least 40 characters. Ensure standard pitch deck terminology is present in the text (like market, business model, problem, solution, funding).

### Issue 4: SPA Navigation Fails on Page Reload
- **Cause**: Vercel/host returning a 404 since React Router paths don't match static directories on disk.
- **Fix**: Double check that `vercel.json` redirects all fallback non-static asset routes to `/index.html` to allow client-side react-router to parse the path.

---

## 8. Verified Directory Mapping

Ensure files are organized in the following locations before building:

```
ventureboard/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   └── services/
│   ├── data/
│   ├── requirements.txt
│   └── run.py
├── docs/
│   ├── 01_System_Architecture.md
│   ├── 02_System_Workflow.md
│   └── 03_Deployment_Guide.md
├── frontend/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
└── vercel.json (Optional, for Vercel deployment)
```
