# VentureBoard AI – System Guardrails and Safety Documentation

This document describes the safety checks, input validation classifiers, hallucination prevention guardrails, and decision logging systems implemented across the VentureBoard AI platform.

---

## 1. Safety and Diligence Guardrails Diagram

The diagram below illustrates the structural placement of the safety guardrails, showing where documents are filtered and where outputs are grounded and logged:

```mermaid
graph TD
    classDef startEnd fill:#f0fdf4,stroke:#16a34a,stroke-width:2px;
    classDef guardrail fill:#fee2e2,stroke:#ef4444,stroke-width:1.5px;
    classDef logger fill:#e0f2fe,stroke:#0284c7,stroke-width:1px;
    classDef agent fill:#fef8e6,stroke:#d97706,stroke-width:1px;

    Upload([Uploaded Document]) --> InputGuard[Input Guardrails Layer]
    
    %% Input Guardrail Checks
    InputGuard -->|0 bytes / 0 pages| EmptyCheck{Empty/Blank Check}
    InputGuard -->|< 40 chars text| OCRCheck{Image-only Check}
    InputGuard -->|Keyword counts check| CVCheck{Document Type Filters}

    %% Decisions
    EmptyCheck & OCRCheck & CVCheck -->|Violation| Reject[Reject Document & Abort]
    EmptyCheck & OCRCheck & CVCheck -->|Approved| RunAgents[Execute Agents Graph]

    %% Output Guardrail
    RunAgents --> OutputGuard[Output Guardrails Layer]
    OutputGuard -->|LLM prompt parameters| Grounding[Strict RAG Grounding]
    OutputGuard -->|Information missing| Fallback["Not specified in the uploaded proposal."]

    %% Telemetry Logging
    Reject & RunAgents & Fallback -->|Audit logs| Telemetry[(System Observability Log)]

    class Upload,Telemetry startEnd;
    class InputGuard,OutputGuard,EmptyCheck,OCRCheck,CVCheck guardrail;
    class Reject,RunAgents,Fallback,Grounding agent;
```

---

## 2. Input Guardrails

Input guardrails inspect the raw uploaded PDF file structure and parsed layout text during the upload API request (`POST /api/analyze`). Their goal is to terminate execution immediately if the document type is invalid, saving LLM processing costs and preventing system pollution.

The system enforces the following input filters:

### A. Blank / Empty PDF Check
- **Purpose**: Detects and rejects documents containing no data.
- **Rule**: Rejects files with binary file size of `0 bytes` or having a page count of `0` after parsing.
- **Decision Log Entry**: `Guardrail: Empty Binary Check` or `Guardrail: Empty Page Check` set to `"Rejected"`.
- **API Error Response**: HTTP 400 Bad Request: `"Uploaded PDF is empty (0 pages). Please upload a valid startup pitch deck."`

### B. Image-only PDF Check
- **Purpose**: Detects and rejects PDFs that are scanned graphics without OCR layers.
- **Rule**: Rejects the document if the extracted plain text contains less than `40` characters.
- **Decision Log Entry**: `Guardrail: Content Readable Check` set to `"Rejected: Lacks text/Image-only"`.
- **API Error Response**: HTTP 400 Bad Request: `"Uploaded document appears to be an Image-only PDF. Please upload a text-readable startup pitch deck."`

### C. Resume & CV Filter
- **Purpose**: Rejects personal job applications, resumes, or curriculum vitae.
- **Rule**: Runs a weighted classifier matching standard resume indicators (e.g. curriculum vitae, work experience, certifications, references, hobbies) vs. business plan indicators (e.g. revenue, target market, competitive analysis, business plan, SWOT). If the resume score is greater than the business score, the document is rejected.
- **Decision Log Entry**: `Guardrail: Resume / CV Validation` set to `"Rejected: Detected Resume/CV"`.
- **API Error Response**: HTTP 400 Bad Request: `"Uploaded document appears to be a Resume or CV. Please upload a startup pitch deck or business plan."`

### D. Commercial Invoice Filter
- **Purpose**: Rejects billing statements, financial invoices, or receipts.
- **Rule**: Scans text for terms like invoice, bill to, amount due, subtotal, and invoice number. If 3 or more terms match, the document is rejected.
- **Decision Log Entry**: `Guardrail: Invoice Filter` set to `"Rejected: Detected Commercial Invoice"`.
- **API Error Response**: HTTP 400 Bad Request: `"Uploaded document appears to be an Invoice. Please upload a startup pitch deck or business plan."`

### E. Unsupported Academic/Legal/Personal Documents
- **Purpose**: Rejects school assignments, research papers, legal agreements, certificates, identification documents, and medical health reports.
- **Rules**:
  - **Research Paper**: Checks for terms like abstract, literature review, bibliography, doi. Rejects if >= 4 terms are found.
  - **Assignment**: Checks for terms like assignment, homework, coursework, student name, student id. Rejects if >= 2 terms are found.
  - **Certificate**: Checks for certificate of, hereby certifies, this certificate is awarded. Rejects if >= 2 terms are found.
  - **Legal Contract**: Checks for governing law, parties hereto, NDA, lease agreement, this agreement. Rejects if >= 2 terms are found.
  - **Personal ID**: Checks for passport, driver's license, birth certificate, SSN. Rejects if >= 2 terms are found.
  - **Medical Report**: Checks for patient name, diagnosis, symptoms, clinical trial, prescription, physician. Rejects if >= 3 terms are found.
  - **Startup Keyword Check**: Ensures that the text contains at least one allowed term (e.g. pitch, deck, startup, business, plan, investor, market, solution, customer, revenue, competitor, funding). Rejects if none of these allowed terms exist.
- **Decision Log Entry**: Corresponding filter logs (e.g. `Guardrail: Legal Contract Filter` set to `"Rejected: Detected Legal Contract/Agreement"`).
- **API Error Response**: HTTP 400 Bad Request detailing the rejected type.

---

## 3. Output Guardrails

Output guardrails protect the integrity of generated reports and prevent LLM hallucinations by forbidding the fabrication of critical metrics.

### A. Hallucination Prevention on Critical Areas
The system prohibits the fabrication of facts across the following domains:
1. **Funding**: Total amount required, target round, and historical investments.
2. **Revenue**: Financial projections, growth numbers, billing models, and cash runaways.
3. **Customers**: Stated traction metrics, named accounts, partnerships, and user scale.
4. **Market Size**: Total Addressable Market (TAM), SAM, and market share statistics.
5. **TechnologyStack**: Infrastructure diagrams, programming languages, databases, and AI frameworks.
6. **Competition**: Named direct or indirect market competitors and defensive moats.

### B. Standardized Missing Information Handling
- **Rule**: If any of the critical areas list is missing or cannot be resolved from the proposal text, the AI agent is instructed to avoid guessing or assuming values. It must output the following explicit fallback string:
  ```
  "Not specified in the uploaded proposal."
  ```
- **Prompt Grounding**: Enforced via prompt instructions across all agents (e.g. `"If a field is missing or cannot be identified from the text, output 'Not specified in the uploaded proposal.' for that field. Never invent values."`).
- **Formatting Grounding**: Formatting utilities in `backend/app/services/llm_config.py` check values against this fallback string to prevent layout corruption in summaries and lists.

---

## 4. Telemetry and Logging of Decisions

Every guardrail decision is logged programmatically inside the server’s active `audit_trail` dictionary:
- **Location**: Appended as a structured object inside `app.state.audit_trail`.
- **Structure**:
  ```json
  {
    "timestamp": "2026-07-06T10:06:50.123456",
    "agent_name": "Guardrail: Resume / CV Validation",
    "status": "Rejected: Detected Resume/CV",
    "execution_time": "0.00s",
    "success": false
  }
  ```
- **Visibility**: Exposed directly via the `/api/observability` and `/api/audit-trail` endpoints, making all guardrail actions visible within the System Observability dashboard tab in real-time.
