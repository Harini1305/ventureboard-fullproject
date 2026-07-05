# VentureBoard AI

VentureBoard AI is a full-stack GenAI web application for startup due diligence and investment intelligence. It includes:

- A React + Tailwind frontend with landing, dashboard, upload, analysis, report, and chat experiences.
- A FastAPI backend with PDF upload handling, text extraction, and an agent-style diligence pipeline.
- A modular service layer ready for LangGraph, LangChain, ChromaDB, Tavily, and Groq integration.

## Run locally

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

```bash
npm install
npm run dev
```

The frontend is configured to proxy API requests to the backend on port 8000.
