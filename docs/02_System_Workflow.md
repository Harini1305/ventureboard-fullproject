# VentureBoard AI – System Workflow Documentation

This document describes the step-by-step execution workflow of VentureBoard AI. It charts the journey of a pitch deck from user upload to the generation of the final PDF report, and explains subsequent interactive workflows (simulations, follow-up chats).

---

## 1. High-Level Workflow Diagram

The flowchart below maps the sequence of execution stages and shows where data is validated, stored, researched, and processed by the AI agents:

```mermaid
graph TD
    classDef startEnd fill:#e0f2fe,stroke:#0284c7,stroke-width:2px;
    classDef process fill:#f1f5f9,stroke:#64748b,stroke-width:1px;
    classDef database fill:#f0fdf4,stroke:#16a34a,stroke-width:1px;
    classDef agent fill:#fef8e6,stroke:#d97706,stroke-width:1.5px;

    Start([User Selects PDF File]) --> Upload[Stage 1: User Upload]
    Upload --> Validation[Stage 2: Validation]
    Validation -->|Pass| Parsing[Stage 3: PDF Parsing]
    Validation -->|Fail| FailEnd([Error Response 400])
    Parsing --> Chunking[Stage 4: Chunking]
    Chunking --> Indexing[Stage 5: Indexing Representation]
    Indexing --> DBStore[(Stage 6: ChromaDB/SimpleVectorStore JSON DB)]

    %% Agent Flow
    DBStore -->|Init State| SummaryAgent[Stage 7: Proposal Summary Agent]
    SummaryAgent --> ResearchAgent[Stage 8: Research Agent]
    ResearchAgent --> MarketAgent[Stage 9: Market Agent]
    MarketAgent --> FinanceAgent[Stage 10: Finance Agent]
    FinanceAgent --> TechAgent[Stage 11: Technology Agent]
    TechAgent --> CompAgent[Stage 12: Competition Agent]
    CompAgent --> RiskAgent[Stage 13: Risk Agent]
    RiskAgent --> CommitteeAgent[Stage 14: Investment Committee Agent]
    
    %% Output
    CommitteeAgent --> ExecReport[Stage 15: Executive Report Assembly]
    ExecReport --> StateStore[Isolated Session State]

    %% Interactions
    StateStore -->|Stateless Adjustments| SimEngine[Stage 16: Scenario Simulator]
    StateStore -->|Dialogue Queries| ChatEngine[Stage 17: Follow-up Chat]
    StateStore -->|Compile Document| PDFDownload[Stage 18: PDF Download]

    class Start,FailEnd startEnd;
    class Upload,Validation,Parsing,Chunking,Indexing,ExecReport,SimEngine,ChatEngine,PDFDownload process;
    class DBStore,StateStore database;
    class SummaryAgent,ResearchAgent,MarketAgent,FinanceAgent,TechAgent,CompAgent,RiskAgent,CommitteeAgent agent;
```

---

## 2. Stage-by-Stage Workflow Details

---

### Stage 1: User Upload
- **Purpose**: Ingests the raw startup pitch deck or business plan PDF from the user's browser.
- **Input**: `UploadFile` (multipart/form-data containing the raw binary PDF file).
- **Output**: Temporary file reference saved to local server temp folder.
- **Dependencies**: 
  - FastAPI `UploadFile` class.
  - Python `tempfile` library.
  - Axios POST request client.

---

### Stage 2: Validation
- **Purpose**: Safeguards the pipeline by rejecting files that do not conform to startup pitch decks (e.g., CVs, legal contracts, certificates, invoices, medical reports, or empty/corrupted PDFs).
- **Input**: Parsed plain text string extracted from the PDF.
- **Output**: None (raises an `HTTPException 400` on failure, or passes execution to Stage 3 on success).
- **Dependencies**:
  - `_validate_proposal_text` (internal validation checker in `backend/app/main.py`).
  - Text classification indicators (predefined keyword lists for CVs, invoices, contracts, papers, etc.).

---

### Stage 3: PDF Parsing
- **Purpose**: Extracts raw text characters and layout strings from the uploaded PDF document pages.
- **Input**: Path to the temporary PDF file.
- **Output**: Cleaned raw string containing all readable text extracted from the document.
- **Dependencies**:
  - PyMuPDF (`fitz.open`).
  - Python string cleaners.

---

### Stage 4: Chunking
- **Purpose**: Splits the long continuous text extracted from the pitch deck into smaller, sentence-level boundaries to enable precise semantic matching and text retrieval.
- **Input**: Cleaned PDF text string.
- **Output**: `List[str]` of parsed sentence chunks.
- **Dependencies**:
  - Regular expression engine (`re.split` matching sentence terminators: `.`, `!`, `?` followed by spaces).

---

### Stage 5: Indexing Representation
- **Purpose**: Packages the text chunks with structural metadata (source name, type tags, session hashes) preparing them for the local database.
- **Input**: `List[str]` of sentence chunks.
- **Output**: `List[Dict[str, Any]]` where each dict contains content strings and metadata (e.g., `{'source': 'proposal_chunk', 'content': chunk, 'metadata': {'type': 'proposal'}}`).
- **Dependencies**:
  - LangGraph Orchestrator initialization code.

---

### Stage 6: ChromaDB (Vector Store)
- **Purpose**: Stores the indexed document chunks locally in a thread-safe file structure, isolating database sessions between separate startup evaluations.
- **Input**: `List[Dict[str, Any]]` formatted chunks.
- **Output**: Serialized database JSON file written to `backend/data/ventureboard_{session_id}.json`.
- **Dependencies**:
  - `SimpleVectorStore` / `ChromaDB` service classes (`backend/app/services/vector_store.py`).
  - Python `threading.RLock` concurrency lock.
  - JSON serialization engine (`json.dump`).

---

### Stage 7: Proposal Summary Agent
- **Purpose**: Synthesizes the raw pitch deck text to extract the fundamental startup details (name, industry, core problem, solution, pricing/revenue models, tech stack, funding required, and market).
- **Input**: Plain proposal text.
- **Output**: Structured JSON dict matching the summary schema.
- **Dependencies**:
  - `summarize_proposal` (`backend/app/services/agents/proposal_summary_agent.py`).
  - Safe Groq API client (`get_llm`).
  - LangChain Pydantic structured output parser.

---

### Stage 8: Research Agent
- **Purpose**: Conducts real-time, external search queries based on the startup's summary to extract sector statistics, technology shifts, and regulatory constraints.
- **Input**: Proposal summary dictionary.
- **Output**: Research summary pack (overview, market size, market trends, tech trends, regulatory factors).
- **Dependencies**:
  - `research_market` (`backend/app/services/agents/research_agent.py`).
  - DuckDuckGo Search API (`duckduckgo-search`).
  - Groq API for query formulation and content summarization.

---

### Stage 9: Market Agent
- **Purpose**: Assesses target market scale, addressable customer segments, and sector growth potential.
- **Input**: Proposal summary, Research summary, and 3 retrieved RAG chunks from the Vector Store matching "market audience segment scale size".
- **Output**: Market score (0 to 100) and qualitative evaluation (opportunities, demand, risks, recommendations, reasoning).
- **Dependencies**:
  - `analyze_market` (`backend/app/services/agents/market_agent.py`).
  - Local RAG database search (`SimpleVectorStore.search`).
  - Structured output LLM client.

---

### Stage 10: Finance Agent
- **Purpose**: Evaluates capital efficiency, revenue stability, pricing structures, and financial sustainability.
- **Input**: Proposal summary, Research summary, and 3 retrieved RAG chunks from the Vector Store matching "finance revenue cost funding price expense runway metrics".
- **Output**: Finance score (0 to 100) and qualitative analysis (funding adequacy, unit economics, ROI projections, financial risks, recommendations).
- **Dependencies**:
  - `analyze_finance` (`backend/app/services/agents/finance_agent.py`).
  - Local RAG database search.
  - Structured output LLM client.

---

### Stage 11: Technology Agent
- **Purpose**: Evaluates technical stack modernization, engineering feasibility, unique IP, and structural scaling bottlenecks.
- **Input**: Proposal summary, Research summary, and 3 retrieved RAG chunks from the Vector Store matching "technology stack platform software AI framework code database".
- **Output**: Technology score (0 to 100) and qualitative feedback (technical innovation, feasibility, infrastructure scalability, technical risks, recommendations).
- **Dependencies**:
  - `analyze_technology` (`backend/app/services/agents/technology_agent.py`).
  - Local RAG database search.
  - Structured output LLM client.

---

### Stage 12: Competition Agent
- **Purpose**: Maps direct and indirect competitors, highlighting defensibility and structural barriers to entry (moat).
- **Input**: Proposal summary, Research summary, and 3 retrieved RAG chunks from the Vector Store matching "competition competitor USP moat advantage landscape defense alternative".
- **Output**: Competition score (0 to 100) and qualitative mapping (competitive advantage, differentiation, direct/indirect competitors, recommendations).
- **Dependencies**:
  - `analyze_competition` (`backend/app/services/agents/competition_agent.py`).
  - Local RAG database search.
  - Structured output LLM client.

---

### Stage 13: Risk Agent
- **Purpose**: Aggregates structural risks (market, financial, tech, competitive) to issue a risk classification rating and design mitigation procedures.
- **Input**: Individual scores from the Market, Finance, Technology, and Competition agents, and 3 retrieved RAG chunks matching "risk challenge threat vulnerability failure limitation".
- **Output**: Overall risk rating ('Low', 'Moderate', 'High', 'Critical') and structured risk details (critical risks, mitigation strategies).
- **Dependencies**:
  - `assess_risk` (`backend/app/services/agents/risk_agent.py`).
  - Local RAG database search.
  - Structured output LLM client.

---

### Stage 14: Investment Committee
- **Purpose**: Serves as the ultimate coordinator node, weighting individual agent assessments, compiling SWOT lists, and issuing a final investment score and decision.
- **Input**: All preceding agent outputs, and 3 retrieved RAG chunks matching "investment decision score SWOT strengths recommendations action".
- **Output**: Structured committee report (investment recommendation, investment score, confidence score, executive summary, SWOT matrix, rationale details, action plan).
- **Dependencies**:
  - `draft_committee` (`backend/app/services/agents/investment_committee_agent.py`).
  - Local RAG database search.
  - Structured output LLM client.

---

### Stage 15: Executive Report Assembly
- **Purpose**: Assembles all analysis segments, search metrics, vector database indexes, and audit logs into a unified JSON report structure, saving it in the isolated session state database.
- **Input**: Structured final state from the LangGraph execution.
- **Output**: Consolidated report JSON response sent back to the React client.
- **Dependencies**:
  - `run_diligence_pipeline` (`backend/app/services/ai_pipeline.py`).
  - FastAPI session state controller.

---

### Stage 16: Scenario Simulator
- **Purpose**: Evaluates how hypothetical operations changes (e.g., CAC reductions or changing funding targets) would impact the diligence rating and risk profile.
- **Input**: Selected scenario type, scenario value details, and the active baseline report.
- **Output**: Stateless simulation results containing updated scores, key benefits, and new risks (without modifying the baseline report state).
- **Dependencies**:
  - `run_scenario_simulation` (`backend/app/services/scenario_simulator.py`).
  - Groq API structured output client.

---

### Stage 17: Follow-up Chat
- **Purpose**: Enables interactive Q&A grounded specifically in the startup's pitch deck.
- **Input**: User's text message, conversation history, session ID, and the active report.
- **Output**: Coherent text reply grounded in the document context.
- **Dependencies**:
  - FastAPI `/api/chat` route controller.
  - Session verification ID checks.
  - Local RAG database matching (`SimpleVectorStore.search`).
  - ChatGroq API client.

---

### Stage 18: PDF Download
- **Purpose**: Formats the multi-agent report findings into a professional, double-pass compiled PDF document for print or export.
- **Input**: Active report JSON data structure.
- **Output**: Compiled PDF binary file stream downloaded by the client.
- **Dependencies**:
  - FastAPI `/api/report/pdf` endpoints.
  - ReportLab Platypus layout builder.
  - `NumberedCanvas` double-pass canvas class.
