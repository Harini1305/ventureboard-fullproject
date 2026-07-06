# VentureBoard AI – Error Handling Reference Documentation

This document describes the error handling, validation checks, exception-traversal wrappers, and recovery mechanisms implemented in the VentureBoard AI backend.

---

## 1. Error Handling Paradigm

The VentureBoard AI backend is designed with a resilient error management system to ensure that:
1. **Input Guardrails** prevent incorrect file uploads (resumes, contracts, unreadable PDFs) before wasting LLM token resources.
2. **Session Isolation** is preserved during crashes.
3. **Execution Observability** records exact step-level agent failure logs in the audit trail.
4. **LLM Exceptions** (rate limits, network issues, key expiration) are caught and reported with helpful messages instead of raw tracebacks.
5. **System Locks and Resources** (temporary files, database JSON writes) are cleaned up or retried safely.

---

## 2. Implemented Error Handling Directory

---

### 1. Invalid PDF
- **Cause**: User attempts to upload a file that does not have a `.pdf` file extension, or the PDF file structure is corrupted.
- **Detection**: 
  - FastAPI router verifies `file.filename.lower().endswith('.pdf')` at the beginning of `POST /api/analyze`.
  - PyMuPDF wrapper tries to open the file via `fitz.open(tmp_path)`.
- **Recovery**: Cleans up and deletes any temporary files written.
- **User Message**: 
  - `"Please upload a valid PDF file."` (if file extension is incorrect).
  - `"Uploaded PDF is corrupted. Please upload a valid, readable PDF."` (if PyMuPDF throws an opening exception).
- **Backend Handling**: Raises a FastAPI `HTTPException(status_code=400, detail=...)` and appends a `"Failed"` log to the `Proposal Upload` session audit trail.

---

### 2. Blank PDF
- **Cause**: The uploaded PDF is empty, containing 0 pages or zero bytes of binary data.
- **Detection**: 
  - Router checks `len(content) == 0` on the read file bytes.
  - Checks if `doc.page_count == 0` after opening the document.
- **Recovery**: Deletes the temporary file from the disk.
- **User Message**: `"Uploaded PDF is empty (0 pages). Please upload a valid startup pitch deck."`
- **Backend Handling**: Raises an `HTTPException(status_code=400, detail=...)` and adds a `"Failed"` record to the `Proposal Upload` audit logs.

---

### 3. Unreadable PDF
- **Cause**: The PDF is image-only (scanned pages without OCR layers) and contains no selectable text characters.
- **Detection**: 
  - Router joins text extracted from all pages and checks if `len(cleaned_text) < 40` characters.
  - `_validate_proposal_text` runs an additional length checker.
- **Recovery**: Cleans up and deletes the temporary file from the disk.
- **User Message**: `"Uploaded document appears to be an Image-only PDF. Please upload a text-readable startup pitch deck."`
- **Backend Handling**: Raises an `HTTPException(status_code=400, detail=...)` and logs the failure under `Proposal Upload` in the session's audit trail.

---

### 4. Resume Detection (and Other Document Filters)
- **Cause**: The user uploads non-startup related files (e.g., CVs/resumes, invoices, legal contracts, certificates, assignments, research papers, or medical reports).
- **Detection**: `_validate_proposal_text(text)` processes the extracted text through keyword-based count check algorithms:
  - **Resume/CV**: Compares `resume_score` vs `business_score`. Raises error if resume keywords are dominant.
  - **Research Paper**: Checks for terms like abstract, literature review, bibliography, doi. Rejects if >= 4 terms match.
  - **Assignment**: Checks for terms like homework, class code, student id. Rejects if >= 2 terms match.
  - **Invoice**: Checks for invoice number, amount due, total due, billing subtotal. Rejects if >= 3 terms match.
  - **Certificate**: Checks for certification, hereby certifies, completed the course. Rejects if >= 2 terms match.
  - **Legal Contract**: Checks for governing law, terms of service, NDA, lease agreement. Rejects if >= 2 terms match.
  - **Medical Report**: Checks for patient name, diagnosis, symptoms, physician. Rejects if >= 3 terms match.
  - **Startup Context Filter**: Rejects the document if none of the allowed terms (`pitch`, `deck`, `startup`, `investor`, `funding`, etc.) are present.
- **Recovery**: Immediately aborts processing and deletes the temporary file.
- **User Message**: 
  - `"Uploaded document appears to be a Resume or CV. Please upload a startup pitch deck or business plan."`
  - `"Uploaded document appears to be a Legal Contract or Agreement. Please upload a startup pitch deck or business plan."`
  - *(or corresponding messages matching the rejected document category)*
- **Backend Handling**: Raises an `HTTPException(status_code=400, detail=...)`.

---

### 5. API Failures (LLM Key / Invalid Credentials)
- **Cause**: The `GROQ_API_KEY` environment variable is missing, empty, or has been revoked.
- **Detection**: 
  - `get_llm()` checks `os.environ.get("GROQ_API_KEY")`. If missing, raises a `ValueError`.
  - `SafeChatGroq` and `SafeStructuredRunnable` wrap LLM `invoke()` calls in a `try...except` block, traversing the causal chain (`__cause__`) to check if the exception is an instance of `groq.AuthenticationError`.
- **Recovery**: Relies on downstream client handlers to report the credentials error to the administration level.
- **User Message**: `"Groq API Error: The provided GROQ_API_KEY is invalid. Please check your .env file. Details: <error_details>"`
- **Backend Handling**: Intercepts the low-level API error and raises a formatted `ValueError`.

---

### 6. Groq Rate Limits
- **Cause**: The client request frequency exceeds the configured tokens-per-minute (TPM) or requests-per-minute (RPM) limits of the Groq API key.
- **Detection**: The `SafeChatGroq` / `SafeStructuredRunnable` wrapper catches exception chains containing `groq.RateLimitError`.
- **Recovery**: Execution is halted. The active agent node fails and records the audit log status.
- **User Message**: `"Groq API Error: Rate limit exceeded. Please try again later. Details: <error_details>"`
- **Backend Handling**: Raises a structured `RuntimeError` which FastAPI handles and reports back as a server-side runtime error.

---

### 7. Vector Store Failures
- **Cause**: Database file read errors (corrupted JSON formatting, missing directory access) or concurrent file locks (file access collision on disk).
- **Detection**:
  - `_read_documents()` handles `json.JSONDecodeError`, `OSError`, and `ValueError` inside a `try...except` block.
  - `_write_documents()` wraps file replacement in a `try...except PermissionError` retry loop.
- **Recovery**:
  - On read failures, the database defaults to returning an empty array `[]`, ensuring the application doesn't crash.
  - On write locks (Windows `PermissionError`), the database retries the write operation up to 10 times, sleeping `0.1s` between attempts.
- **User Message**: None (abstracted away; the database fails gracefully).
- **Backend Handling**: Retries locks internally, log errors silently where appropriate, and raises a final `PermissionError` only if 10 consecutive write attempts fail.

---

### 8. Report PDF Generation Errors
- **Cause**: ReportLab fails to compile the flowables (e.g. layout font sizes are invalid, page story constraints are violated, or empty report structures are processed).
- **Detection**: 
  - `generate_pdf_response(report, background_tasks)` wraps the document building process `make_pdf(pdf_path, report)` inside a `try...except` block.
  - `GET /api/report/pdf` checks if the server-side report dictionary is empty before calling the generator.
- **Recovery**: Deletes any partially written temporary PDF file from the disk.
- **User Message**: 
  - `"No diligence report has been generated yet. Please analyze a pitch deck first."` (if report state is empty).
  - `"PDF generation failed: <error_details>"` (on compilation crash).
- **Backend Handling**: Adds a `"Failed"` audit trail log under `PDF Generation` with the measured execution duration and raises an `HTTPException(status_code=500, detail=...)`.

---

### 9. Network Errors
- **Cause**: Network disconnection or request timeout while communicating with the remote Groq API endpoints.
- **Detection**: The exception wrappers inside `llm_config.py` catch `groq.APIConnectionError` or `groq.APITimeoutError` in the causal chain.
- **Recovery**: Aborts the active agent node transaction and logs execution duration.
- **User Message**: `"Groq API Error: Network/connection error occurred while contacting Groq API. Please check your network connection. Details: <error_details>"`
- **Backend Handling**: Raises a python `ConnectionError` with details of the network status.

---

### 10. Unexpected Exceptions
- **Cause**: Unforeseen runtime crashes (e.g., out-of-memory errors, system utility failures, file descriptor issues).
- **Detection**: Router endpoints wrap operational code inside general `try...except Exception as exc` blocks.
- **Recovery**: Resolves dangling resources (unlinks temporary file objects) and preserves state.
- **User Message**: Matches the raised exception's string representation (e.g. HTTP 500 details).
- **Backend Handling**: Logs the crash state as `"Failed"` in the session's audit trail, prints standard server stack traces to console standard output, and raises a FastAPI `HTTPException(status_code=500, detail=str(exc))`.
