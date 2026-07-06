# VentureBoard AI – System Architecture Documentation

This document describes the high-level system architecture, design decisions, frontend and backend subcomponents, AI orchestration patterns, and data flows of the VentureBoard AI platform.

---

## 1. Project Overview

VentureBoard AI is an advanced, autonomous investment diligence copilot designed for venture capital analysts and startup evaluators. The system ingests startup pitch decks and business plans in PDF format, performs semantic extraction of the business components, conducts real-time web-grounded industry research, runs a multi-agent evaluation workflow, estimates risk profiles, calculates weighted investment recommendations, and generates high-fidelity diligence report PDFs. Additionally, it offers interactive follow-up chat isolation and stateless financial/operational simulation tools.

---

## 2. Technology Stack

The platform is designed around a modern, decoupled client-server architecture:

### Frontend
- **Framework**: React.js (v18) built with Vite for optimized hot-module replacement and rapid bundling.
- **Routing**: React Router DOM (v6) for seamless single-page application (SPA) routing.
- **Styling**: Tailored Tailwind CSS and standard Vanilla CSS for a premium, responsive glassmorphism dark-mode theme.
- **HTTP Client**: Axios configured with timeout limits and base URL proxying to isolate backend endpoints.
- **Visualization**: Chart.js (`chart.js/auto` integration) for responsive diligence score breakdowns.

### Backend
- **Framework**: FastAPI (Python 3.11) delivering high-performance, asynchronous REST API execution.
- **Server**: Uvicorn ASGI server.
- **PDF Extraction**: PyMuPDF (`fitz`) for low-level document text parsing and structural validation.
- **AI Agent Orchestration**: LangChain core modules and a custom sequential StateGraph execution engine modeling LangGraph concepts.
- **LLM Reasoning**: Groq API powered by the `llama-3.1-8b-instant` model for low-latency reasoning.
- **PDF Compiler**: ReportLab Platypus engine for compiling custom layouts, tables, and page headers/footers.

### Local Database / Vector Store
- **ChromaDB / SimpleVectorStore**: A custom thread-safe, local file-based database mimicking vector collection behaviors. It stores text chunks in JSON format inside the local `data/` directory, implementing automatic lock concurrency, data isolation between distinct startups, and term-frequency scoring algorithms to ground responses without resource-intensive database deployments.

---

## 3. High-Level Architecture Diagram

The diagram below highlights the structural communication between the React frontend, FastAPI endpoints, the LangGraph orchestrator, local vector store, and external APIs:

```mermaid
graph TD
    subgraph Client [Frontend React Application]
        UploadPage["Upload Page"]
        DashboardPage["Dashboard Page"]
        ChatPage["Chat Page"]
        ReportPage["Report Page"]
    end

    subgraph API [FastAPI Backend Service]
        Routes["API Routes Controller"]
        SessionState["Session State Manager"]
        PDFEngine["ReportLab PDF Engine"]
        SimEngine["Scenario Simulator"]
    end

    subgraph LangGraph [LangGraph Agent Pipeline]
        GraphBuilder["Orchestration Engine"]
        SummaryAgent["Proposal Summary Agent"]
        ResearchAgent["Research Agent"]
        MarketAgent["Market Agent"]
        FinanceAgent["Finance Agent"]
        TechAgent["Technology Agent"]
        CompAgent["Competition Agent"]
        RiskAgent["Risk Agent"]
        CommitteeAgent["Investment Committee Agent"]
    end

    subgraph Storage [Local Database & API]
        VectorStore["SimpleVectorStore JSON DB"]
        GroqAPI["Groq Chat API"]
        SearchAPI["DuckDuckGo Search API"]
    end

    %% Client and Backend Connection
    UploadPage -->|POST /api/analyze| Routes
    DashboardPage -->|GET /api/report & GET /api/observability| Routes
    DashboardPage -->|POST /api/simulate| Routes
    ChatPage -->|POST /api/chat| Routes
    ReportPage -->|GET or POST /api/report/pdf| Routes

    %% Backend Router Routing
    Routes --> SessionState
    Routes -->|Initialize| GraphBuilder
    Routes -->|Stateless Query| SimEngine
    Routes -->|PDF Stream| PDFEngine

    %% Graph Execution and State Flow
    GraphBuilder -->|sequential execution| SummaryAgent
    SummaryAgent --> ResearchAgent
    ResearchAgent --> MarketAgent
    MarketAgent --> FinanceAgent
    FinanceAgent --> TechAgent
    TechAgent --> CompAgent
    CompAgent --> RiskAgent
    RiskAgent --> CommitteeAgent

    %% Storage & API integration
    ResearchAgent -->|DDG Query| SearchAPI
    MarketAgent & FinanceAgent & TechAgent & CompAgent & RiskAgent & CommitteeAgent -->|Query RAG Chunks| VectorStore
    SummaryAgent & ResearchAgent & MarketAgent & FinanceAgent & TechAgent & CompAgent & RiskAgent & CommitteeAgent -->|JSON Reasoning| GroqAPI
    SimEngine -->|Structured Simulation| GroqAPI
    Routes -->|Vector Search & Add Chunks| VectorStore
```

---

## 4. Component Diagram

The component diagram details the module boundaries and structural packaging of each layer:

```mermaid
graph LR
    subgraph FrontendComponents [Frontend Module Components]
        App["App Router"] --> pages["Pages Views"]
        pages --> components["Reusable UI Components"]
        pages --> libApi["Axios API client"]
    end
    
    subgraph BackendModules [Backend Core Modules]
        MainFastAPI["FastAPI Main App"]
        MainFastAPI --> RoutesModule["Endpoints Controllers"]
        MainFastAPI --> StateModule["Session State isolation"]
        MainFastAPI --> PDFModule["ReportLab PDF builder"]
    end
    
    subgraph PipelineModules [LangGraph & Agent Modules]
        PipelineCore["Pipeline Orchestrator"]
        PipelineCore --> AgentNodes["Agent Reasoning Nodes"]
    end

    subgraph StorageModules [Storage & External Services]
        ChromaMock["ChromaDB Local JSON Store"]
        LangChainGroq["SafeChatGroq Client wrapper"]
    end

    libApi -.->|JSON REST API| RoutesModule
    RoutesModule -->|Triggers Pipeline| PipelineCore
    AgentNodes -->|Retrieves Local Chunks| ChromaMock
    AgentNodes -->|Executes Schema Inference| LangChainGroq
```

---

## 5. Component Breakdown

### Frontend Architecture
The React application follows a single-page view structure:
- **Routes**:
  - `LandingPage`: The introduction portal introducing VentureBoard AI's capabilities.
  - `UploadPage`: File drag-and-drop zone handling startup PDF pitch deck uploads.
  - `AnalysisPage`: Intermediary screen showing step-by-step progress bars and logs as each backend agent processes the data.
  - `DashboardPage`: The main analytics dashboard. Displays overall score cards, interactive Chart.js graphs, agent sub-score lists, scenario simulation inputs, and platform observability metrics (response times, query metrics).
  - `ReportPage`: Structured summary view of the report, offering a downloadable ReportLab PDF option.
  - `ChatPage`: A dedicated terminal-style chat interface for querying the startup proposal.
- **Reusable Elements**:
  - `Card`: Standardized container matching dark-mode glassmorphism styling.
  - `ChartCard`: Wrapper integrating `chart.js` for modular, responsive bar, line, or pie displays.
  - `LoadingSpinner` / `ErrorBanner`: Handles loading transitions and server-side validation error displays.

### Backend Architecture
Built with FastAPI, the backend handles API routing and session state management:
- **Session State isolation (`SessionState`)**: Custom subclass of Starlette's `State` managing multi-session isolation. It uses an in-memory dictionary keyed by `session_id` (timestamp based) to isolate active reports, chat histories, active vector store collections, simulations, and execution audit trails. This prevents race conditions or crossover state when multiple clients connect.
- **REST Endpoints**:
  - `GET /api/health`: Basic server readiness check.
  - `POST /api/analyze`: Parses, validates, and initiates the multi-agent pipeline on an uploaded PDF.
  - `GET /api/report`: Retrieves the current active analysis report.
  - `POST /api/report/pdf`: Stateless POST endpoint generating a ReportLab PDF stream from provided client-side report JSON.
  - `GET /api/report/pdf`: Generates and streams a ReportLab PDF matching the server's current active report.
  - `POST /api/chat`: Grounded, session-isolated chat assistant endpoint.
  - `POST /api/simulate`: Runs a stateless business scenario simulation.
  - `GET /api/audit-trail` & `GET /api/observability`: Exposes pipeline performance logs, agent execution latency, and vector database stats.

### LangGraph Orchestration
The multi-agent workflow is orchestrated sequentially:
- **StateGraph Core**: Coordinates a shared `AgentState` object across nodes.
- **Sequential Execution**:
  1. `Proposal Summary Node`: Extracts key metadata from raw text.
  2. `Research Node`: Collects external market facts and regulatory trends.
  3. `Market Node`: Reviews customer segments and size, grounded with RAG chunks.
  4. `Finance Node`: Reviews pricing models, runway, and projections.
  5. `Technology Node`: Assesses core technical stack, innovation, and scalability.
  6. `Competition Node`: Maps the competitive landscape and defensive moats.
  7. `Risk Node`: Analyzes critical threats and devises mitigation strategies.
  8. `Investment Committee Node`: Aggregates downstream scores, generates a SWOT matrix, issues a rating, and outlines next-step action plans.
- **Performance Logging**: Tracks the start and end time of each node to populate the audit trail.

### ChromaDB Integration & RAG Pipeline
The system utilizes a custom, lightweight, file-based vector storage system:
- **Structure**: Extended via `SimpleVectorStore` which inherits from `ChromaDB`. It reads and writes database records to local files named `data/ventureboard_{session_id}.json`.
- **Thread Safety**: Uses Python `threading.RLock` to enforce thread-safe reads and writes during concurrent executions.
- **Data Cleanup**: Automatically sweeps and deletes old temp database JSON files to manage disk footprint.
- **Retrieval Mechanism (RAG)**:
  - During analysis, the raw proposal text is split into sentence chunks and indexed.
  - Downstream agents query the database using keyword matching (e.g. "finance revenue metrics") to pull the 3 most relevant context sentences (semantic grounding).
  - During chat sessions, the assistant queries the vector store using the user's message to fetch grounding context.
- **Startup Isolation**: Rejects document insertion if the incoming startup metadata doesn't match the existing startup record in the collection.

### Groq LLM Integration
- **Client wrapper (`SafeChatGroq`)**: An extension of LangChain's `ChatGroq` class. Includes exception traversal to detect API status codes (e.g., rate limits, invalid API keys, timeout errors) and raise user-friendly error details.
- **Structured Output**: Utilizes `.with_structured_output(...)` to force the LLM to output structured JSON conforming to Pydantic models, eliminating parsing errors for complex objects like the SWOT matrix or simulation details.

### AI Agent Architecture
Each agent acts as an isolated expert executing a distinct analysis domain:
- **Proposal Summary Agent**: Extracts metadata from raw text.
- **Research Agent**: Collects external insights via search APIs.
- **Analysis Agents (Market, Finance, Technology, Competition)**: Synthesize the proposal facts, research data, and relevant RAG document chunks to compute a domain score (0 to 100) and issue qualitative feedback.
- **Risk Agent**: Reviews sub-scores and retrieved chunks to assign an overall risk level (Low, Moderate, High, Critical) and write mitigation plans.
- **Investment Committee Agent**: Synthesizes all data, computes the overall weighted investment score, creates a proposal-specific SWOT matrix, and outputs next steps.

### Scenario Simulator
- **Role**: Allows users to input hypothetical adjustments (e.g., increasing funding to $5M) and view updated ratings.
- **Stateless Execution**: The controller clones the baseline report, appends the scenario inputs, and invokes the Groq LLM with a specialized Pydantic schema (`SimulationResultSchema`). The baseline server state remains unmodified, and the simulation results are appended to a historical timeline.

### Follow-up Chat
- **Role**: Allows conversation grounded in the pitch deck.
- **Prompt Grounding**: Constructs a system prompt consolidating the analysis report, retrieved vector store chunks matching the query, and the last 10 turns of conversational history.
- **Isolation Safeguard**: Compares client session IDs. If they do not match, it prompts the user to refresh, preventing cross-proposal leaks.

### Report Generation
- **ReportLab platypus construction**: Programmatically builds a document story containing page breaks, table grids, customized paragraph fonts, list items, and spacing.
- **Double-pass page numbering (`NumberedCanvas`)**: Extends `canvas.Canvas` to store page metadata during rendering, then writes a header/footer stating "Page X of Y" and a timestamp across all pages on the second pass.

---

## 6. Folder Structure

The structural hierarchy of the workspace is outlined below:

```
ventureboard/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                     # FastAPI entrypoint, PDF generation, REST endpoints
│   │   └── services/
│   │       ├── __init__.py
│   │       ├── ai_pipeline.py          # Enters the agent diligence workflow
│   │       ├── langgraph_orchestrator.py # States graph builder and execution nodes
│   │       ├── llm_config.py           # LLM client configuration, wrappers, and formats
│   │       ├── scenario_simulator.py   # Stateless assumptions simulator
│   │       ├── vector_store.py         # Thread-safe local database implementation
│   │       └── agents/                 # Pydantic schemas and prompts per agent
│   │           ├── competition_agent.py
│   │           ├── finance_agent.py
│   │           ├── investment_committee_agent.py
│   │           ├── market_agent.py
│   │           ├── proposal_summary_agent.py
│   │           ├── research_agent.py
│   │           ├── risk_agent.py
│   │           └── technology_agent.py
│   ├── data/                           # Session vector database storage directory
│   ├── tests/                          # Automated pytest suites
│   │   ├── fixtures/                   # Sample pitch deck PDF files
│   │   ├── conftest.py
│   │   ├── create_test_pdfs.py
│   │   ├── test_backend.py
│   │   └── test_e2e.py
│   ├── .env                            # Groq API configuration variables
│   ├── requirements.txt                # Python backend dependencies
│   └── run.py                          # Local ASGI server start script
├── docs/                               # System documentation
│   ├── 01_System_Architecture.md       # Architectural system documentation
│   └── 04_Test_Cases.md                # Automated tests cases catalog
├── frontend/
│   ├── src/
│   │   ├── App.jsx                     # Route bindings (Landing, Dashboard, Chat, etc.)
│   │   ├── main.jsx
│   │   ├── styles.css                  # Custom styling utilities
│   │   ├── components/                 # Reusable React layout cards and spinners
│   │   │   ├── Card.jsx
│   │   │   ├── ChartCard.jsx
│   │   │   ├── ErrorBanner.jsx
│   │   │   └── LoadingSpinner.jsx
│   │   ├── lib/
│   │   │   └── api.js                  # Axios client setup (endpoints routes)
│   │   └── pages/                      # Application Page views
│   │       ├── AnalysisPage.jsx
│   │       ├── ChatPage.jsx
│   │       ├── DashboardPage.jsx
│   │       ├── LandingPage.jsx
│   │       ├── ReportPage.jsx
│   │       └── UploadPage.jsx
│   ├── package.json                    # Node dependencies configuration
│   ├── vite.config.js                  # Vite compiler configurations
│   ├── tailwind.config.js              # Tailwind styling setup
│   └── postcss.config.js               # CSS parsing config
└── README.md                           # Startup instruction manual
```

---

## 7. Data Flow Trace

Below is the execution flow of a startup proposal through the platform:

```
[User Uploads PDF]
       │
       ▼
1. FastAPI Router (app.main:analyze)
   ├── Temporarily saves PDF file
   ├── FitZ parses raw text contents
   ├── Runs guardrails validating document type (rejects resumes, invoices, etc.)
   └── Discards previous sessions, initializing a session-isolated VectorStore
       │
       ▼
2. AI Pipeline Entry (app.services.ai_pipeline:run_diligence_pipeline)
   ├── Sentence-splits raw text
   └── Registers sentence chunks into SimpleVectorStore
       │
       ▼
3. Orchestration StateGraph (app.services.langgraph_orchestrator:invoke)
   ├── Node 1: Proposal Summary Agent -> extracts target metadata
   ├── Node 2: Research Agent -> queries DuckDuckGo for industry trends
   ├── Nodes 3-7: domain analysis -> queries VectorStore for context, runs Groq
   └── Node 8: Investment Committee -> aggregates findings, rates, outputs SWOT
       │
       ▼
4. Response Assembly & Storage
   ├── Pipeline adds final report chunks back to VectorStore
   ├── Audit logs record execution metrics
   └── Endpoint returns report JSON and session id to React Client
       │
       ▼
5. React Dashboard Rendering
   ├── Displays summaries, SWOT matrices, metrics, and logs
   └── Renders interactive sub-score graphs with Chart.js
       │
       ▼
[Interactive Post-Analysis Features]
   ├── Stateless Simulation -> POST /api/simulate -> evaluates metric impacts via Groq
   ├── Contextual QA Chat -> POST /api/chat -> queries vector store for grounded replies
   └── PDF Compilation -> GET /api/report/pdf -> builds and streams a ReportLab PDF
```
