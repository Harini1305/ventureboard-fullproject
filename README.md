# VentureBoard AI - Autonomous Startup Due Diligence Platform

VentureBoard AI is a state-of-the-art GenAI-powered full-stack platform designed to automate startup due diligence and investment intelligence. It processes startup pitch decks, extracts text context, performs real-time market research, and runs an orchestrated multi-agent network to evaluate startup viability across key metrics including financials, technology stack, market conditions, and risk profiles.

---

## Project Overview

VentureBoard AI automates the tedious and time-consuming process of startup due diligence. By combining advanced Retrieval-Augmented Generation (RAG) with a coordinated multi-agent workflow, the platform generates comprehensive intelligence reports and allows investors to conduct follow-up conversational QA about any analyzed startup.

## Problem Statement

Early-stage venture capital and angel investment require screening hundreds of pitch decks. Manual due diligence is time-consuming, prone to cognitive bias, and requires cross-referencing complex financials, competitive analysis, and industry trends. Inefficient processes lead to missed investment opportunities and incomplete risk evaluations.

## Objectives

- **Automated Ingestion:** Seamlessly parse and extract text from pitch deck PDFs.
- **Structured Diligence Pipeline:** Evaluate startups across multiple critical verticals (Market, Tech, Finance, Competitors, and Risks) using specialized LLM-driven agents.
- **RAG-Enabled Analysis:** Retrieve relevant document contexts and match them with real-time web research to ground agent outputs and eliminate hallucination.
- **Conversational Intelligence:** Provide a session-isolated interactive chat experience for follow-up questions.
- **Professional Reporting:** Export a formatted, publication-quality PDF investment report containing the complete analysis.

---

## Architecture & Workflow

VentureBoard AI uses a decoupled client-server architecture:

```mermaid
graph TD
    Client[React + Tailwind Frontend] -->|PDF Upload / API Requests| API[FastAPI Backend]
    API -->|Orchestrated Chain| LangGraph[Orchestrator]
    LangGraph -->|RAG Retrieval| Chroma[Local JSON Vector Store / ChromaDB]
    LangGraph -->|Web Search| Search[Tavily / DuckDuckGo Search API]
    LangGraph -->|Analysis & Score| LLM[OpenAI GPT-4o-mini]
    API -->|Generate PDF Report| ReportLab[ReportLab PDF Engine]
```

### Analytical Workflow

1. **Upload & Parse:** The user uploads a pitch deck (PDF format). The backend extracts text using PyMuPDF and validates document type constraints (rejects resumes, legal agreements, and general assignments).
2. **Session Reset:** Any existing local session variables and memory databases are cleared, and a new session ID is generated.
3. **RAG Indexing:** Pitch deck text is split into chunks and indexed in a local JSON document store mimicking a ChromaDB vector database.
4. **Agent Pipelines:** LangGraph orchestrates specialized agents sequentially.
5. **PDF Compilation:** Once Diligence runs are complete, report details are formatted and compiled using ReportLab into a professional multi-page PDF.
6. **Chat QA:** Users query the startup context, pulling both report data and retrieved vector memory directly into the chat prompt.

---

## Technology Stack

### Backend
- **Core Framework:** FastAPI
- **Web Server:** Uvicorn
- **PDF Extraction:** PyMuPDF (`fitz`)
- **PDF Generation:** ReportLab
- **LLM Integration:** LangChain & LangChain OpenAI (GPT-4o-mini)
- **Web Search Tools:** Tavily API & DuckDuckGo Search (`duckduckgo-search`)
- **State Management:** Custom Starlette `State` Subclass (`SessionState`) for session-isolated dictionaries.

### Frontend
- **Framework:** React.js (Vite)
- **Styling:** TailwindCSS
- **API Client:** Axios
- **Routing:** React Router DOM

---

## Multi-Agent & LangGraph Workflow

The analytical core of VentureBoard AI is a multi-agent system orchestrated through a sequential pipeline:

| Agent Name | Description | Output Fields / Objectives |
| :--- | :--- | :--- |
| **Proposal Summary Agent** | Summarizes the pitch deck pitch, problem, solution, and core details. | `startup_name`, `industry`, `problem`, `solution`, `usp`, `business_model`, `revenue_model`, `technology`, `target_market`, `funding_required` |
| **Research Agent** | Conducts web research on market trends, regulations, and competitor environments. | `industry_overview`, `market_size`, `market_trends`, `technology_trends`, `regulations` |
| **Market Agent** | Assesses total addressable market scale, customer segment, and growth potential. | `market_opportunity`, `customer_demand`, `growth_potential`, `market_risks`, `score`, `recommendations` |
| **Finance Agent** | Evaluates unit economics, monetization streams, runway, and financial risks. | `funding_analysis`, `revenue_analysis`, `financial_sustainability`, `roi`, `financial_risks`, `score`, `recommendations` |
| **Technology Agent** | Audits the development stack, scalability, and technical vulnerabilities. | `tech_stack_evaluation`, `scalability_potential`, `security_risks`, `innovation`, `score`, `recommendations` |
| **Competition Agent** | Maps out competitor landscape, USPs, and defense moats. | `direct_competitors`, `indirect_competitors`, `competitive_advantage`, `moat_strength`, `score`, `recommendations` |
| **Risk Agent** | Consolidates vertical risks and calculates overall risk exposure. | `critical_risks`, `mitigation_strategies`, `overall_risk` |
| **Investment Committee** | Synthesizes a final SWOT matrix, recommendation, and investment score. | `executive_summary`, `swot_analysis`, `investment_recommendation`, `investment_score`, `confidence_score` |

### LangGraph Architecture
Nodes run sequentially in a compiled pipeline graph:
`proposal_summary` ➔ `research` ➔ `market` ➔ `finance` ➔ `technology` ➔ `competition` ➔ `risk` ➔ `committee`.
The state is carried from node to node, allowing subsequent agents to build upon the findings of previous agents.

### RAG with ChromaDB
VentureBoard AI uses a local JSON vector database proxy mimicking ChromaDB to store and retrieve proposal chunks:
- Input texts are chunked by sentence boundaries.
- Document retrieval uses scoring-based string matching against queries to find the top 3 relevant chunks.
- When chatting, the prompt extracts relevant retrieved memory from the vector database to ground answer generation.

---

## Project Structure

```
├── backend
│   ├── app
│   │   ├── __init__.py
│   │   ├── main.py                    # FastAPI app initialization, middleware & endpoints
│   │   └── services
│   │       ├── __init__.py
│   │       ├── ai_pipeline.py          # Diligence pipeline execution wrapper
│   │       ├── langgraph_orchestrator.py# Sequential agent graph orchestrator
│   │       ├── llm_config.py           # LangChain OpenAI instantiation
│   │       ├── vector_store.py         # Local JSON-based vector store matching ChromaDB API
│   │       └── agents                  # Individual LLM-driven agents
│   │           ├── competition_agent.py
│   │           ├── finance_agent.py
│   │           ├── investment_committee_agent.py
│   │           ├── market_agent.py
│   │           ├── proposal_summary_agent.py
│   │           ├── research_agent.py
│   │           └── risk_agent.py
│   │           └── technology_agent.py
│   ├── data                           # Directory storing local vector database JSON files
│   ├── tests                          # Unit and End-to-End (E2E) tests
│   │   ├── conftest.py
│   │   ├── create_test_pdfs.py
│   │   ├── test_backend.py            # Unit tests using FastAPI TestClient
│   │   └── test_e2e.py                # Full pipeline E2E integration tests
│   ├── requirements.txt               # Backend dependencies
│   └── run.py                         # Startup script for Uvicorn server
│
├── frontend
│   ├── src
│   │   ├── components                 # UI Components
│   │   ├── lib
│   │   │   └── api.js                 # Axios instance and API calls
│   │   ├── pages                      # UI Pages (Landing, Dashboard, Upload, Analysis, Chat, Report)
│   │   ├── styles.css                 # Base stylesheet
│   │   ├── App.jsx                    # Routing configuration
│   │   └── main.jsx                   # Entrypoint
│   ├── index.html
│   ├── package.json                   # Frontend configuration & dependencies
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── vite.config.js                 # Vite config (proxies /api to port 8000)
```

---

## Installation & Setup

### Prerequisites
- Python 3.10+
- Node.js 18+
- OpenAI API Key

### Backend Setup
1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS/Linux:
   source .venv/bin/activate
   ```
3. Install the dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Set up the environment variables (see below).
5. Start the FastAPI development server:
   ```bash
   python run.py
   ```

### Frontend Setup
1. Navigate to the root project directory:
   ```bash
   cd ..
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Start the Vite frontend development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to `http://localhost:5173/`.

---

## Environment Variables

Create a `.env` file inside the `backend` directory:

```env
OPENAI_API_KEY=your_openai_api_key_here
TAVILY_API_KEY=your_tavily_api_key_here_optional
```

- `OPENAI_API_KEY`: Required. Used by the OpenAI models to power the diligence agents and chat assistant.
- `TAVILY_API_KEY`: Optional. Used to improve web research coverage. Fallbacks automatically to DuckDuckGo search if missing.

---

## Screenshots Section

*Upload or generate visual walkthroughs here once UI screenshots are ready. The app currently features a dark-themed sleek dashboard, pipeline monitoring animations, detailed scoring grids, SWOT cards, a PDF exporter, and a conversational chat panel.*

---

## Future Scope

- **Real Database Vector Store:** Migrate the local JSON vector store implementation to a production-grade instance of ChromaDB or Pinecone.
- **Multimodal Ingestion:** Support parsing screenshots of financial tables, spreadsheets, or images.
- **Collaborative Workspaces:** Multi-user annotation and custom scoring grids for investment teams.
- **Advanced Agent Architectures:** Introduce branching and looping mechanisms in LangGraph (e.g. self-correction loops).

## License

This project is licensed under the MIT License.
