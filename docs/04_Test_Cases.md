# VentureBoard AI – Test Case Reference Documentation

This document serves as the comprehensive reference for all existing automated tests in the VentureBoard AI codebase. It outlines the testing architecture, summarizes execution results, and catalogues each test case by its functional area.

---

## 1. Testing Strategy Summary

VentureBoard AI employs a dual-layered testing strategy designed to provide both fast feedback during development and robust validation of the fully integrated agentic workflows:

1. **Unit & Component Testing (`backend/tests/test_backend.py`)**
   - **Mocking Strategy**: External network dependencies are stubbed or mocked. LLM calls are patched using custom `MockLLM` and `MockStructuredLLM` classes that dynamically generate conformant Pydantic outputs matching the expected schema constraints. Search APIs (`duckduckgo-search` and `requests`) are patched to return deterministic mock search packs.
   - **Coverage**: Validates agent schemas, internal agent module outputs, LangGraph pipeline completion, stateless API routes, document uploads/guardrails, and simple vector store concurrent thread safety.
   - **Benefit**: Executes extremely fast (under 3 seconds) and runs without external API key requirements.

2. **Integration & End-to-End (E2E) Testing (`backend/tests/test_e2e.py`)**
   - **Execution Paradigm**: Executes assertions against a live, running instance of the FastAPI backend. It utilizes the actual Groq API key and live DuckDuckGo searches to run the complete agent chain.
   - **Functional Verification**: Compares the evaluation of two distinct startup pitch deck PDFs:
     1. `pitch_mediscan_ai.pdf` (Healthcare/Medical Imaging SaaS)
     2. `pitch_wanderstay_travel.pdf` (Travel/Hospitality Platform)
   - **Assurance**: Verifies that the multi-agent system produces domain-specific, non-identical outputs for different inputs. It also validates that PDF downloads compile properly, and that conversational chat contexts are isolated between startup reports.

---

## 2. Testing Summary

The following metrics represent the latest execution results for the test suite:

- **Total Test Cases**: 43
- **Passed**: 43
- **Failed**: 0
- **Overall Pass Rate**: 100%
- **Execution Time**:
  - **Unit Tests**: 2.54 seconds
  - **E2E Tests**: 190.22 seconds (3 minutes and 10 seconds)
  - **Total Suite**: ~192.76 seconds
- **Key Coverage Areas**:
  - AI Agent structured outputs and coordination
  - LangGraph orchestration
  - PDF Generation and document flowables
  - SimpleVectorStore concurrent threading
  - Follow-up conversational Chat context
  - Scenario simulation engine (stateless simulation logic)
  - Document input security validation (guardrails)
  - API endpoints health and error handling

---

## 3. Test Cases Catalogue

All 43 implemented test cases are categorized below into their respective modules and functional areas.

### AI Agent Tests

These tests validate individual agent modules, their structured outputs, and schema formats.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-001** | `app.services.agents.proposal_summary_agent` | `test_proposal_summary_agent_returns_expected_structure` | Runs proposal summarization on mock raw text. | Output dict contains expected keys: `startup_name`, `industry`, and `problem`. | PASSED |
| **TC-002** | `app.services.agents.research_agent` | `test_research_agent_returns_research_pack` | Runs market research agent with mocked external search requests. | Returns a dictionary containing non-empty `industry_overview` and a list of `market_trends`. | PASSED |
| **TC-003** | `app.services.agents.*` | `test_agent_modules_return_valid_shapes` | Sequentially executes all individual agent modules (market, finance, technology, competition, risk, committee) using mocked data. | Output structures validate with correct types (e.g. integer scores, positive investment score). | PASSED |

### Backend Unit Tests

These tests validate the foundational backend logic and LangGraph execution flows.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-004** | `app.services.langgraph_orchestrator` | `test_langgraph_orchestrator_completes_pipeline` | Runs the full multi-agent orchestrator workflow with mock inputs. | Completes successfully and returns a report containing keys for `proposal_summary` and `investment_committee`. | PASSED |

### RAG Tests

These tests validate document indexing and vector database thread safety.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-005** | `app.services.vector_store` | `test_vector_store_handles_concurrent_writes` | Simulates 12 concurrent document additions across 8 threads into the vector store. | Document data is written thread-safely; all 12 documents are stored and searchable. | PASSED |

### API Tests

These tests validate HTTP request routing, response formats, and state management.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-006** | `app.main` | `test_api_health_and_analysis_endpoints` | Requests GET `/api/health`, uploads a valid mock PDF to `/api/analyze`, and requests `/api/report`. | `/api/health` returns status code 200, `/api/analyze` yields `ok: true`, `/api/report` returns analysis output. | PASSED |
| **TC-007** | `app.main` | `test_report_pdf_endpoint_returns_400_when_no_report` | Clears server-side report state and queries GET `/api/report/pdf`. | Returns HTTP 400 Bad Request with a detail message containing "No diligence report". | PASSED |

### Validation Tests

These tests verify backend guardrails designed to prevent parsing of unsupported document uploads.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-008** | `app.main` | `test_document_validation_rejects_resumes_and_contracts` | Uploads CV/resume text or legal contracts in PDF format to `/api/analyze`. | Triggers guardrails and returns HTTP 400 Bad Request indicating the document type is invalid. | PASSED |

### PDF Generation Tests

These tests check the layout, size, and structure of generated ReportLab PDF documents.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-009** | `app.main` | `test_pdf_report_contains_real_flowable_data` | Uploads a valid pitch deck PDF, then retrieves PDF download from `/api/report/pdf`. | Returns HTTP 200, content-type `application/pdf`, and file size is greater than 1000 bytes. | PASSED |
| **TC-010** | `app.main` | `test_post_report_pdf_endpoint_returns_valid_pdf` | POSTs a valid report JSON directly to `/api/report/pdf` (stateless generation), and also tests with an empty body. | Returns a valid PDF binary (>1000 bytes) with JSON payload, and HTTP 400 with empty body. | PASSED |

### Scenario Simulator Tests

These tests evaluate the stateless "what-if" modeling endpoint.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-011** | `app.main` | `test_simulation_endpoint` | Mocks report state, then requests POST `/api/simulate` under scenario adjustments. | Returns HTTP 200 with simulation results; history is updated while the baseline report is untouched. | PASSED |

### End-to-End Tests

These tests check the live system behavior under realistic inputs. They verify that the multi-agent system produces domain-specific, non-identical outputs for different inputs.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-012** | `backend.tests.test_e2e` | `TestProposalSummaryChanges::test_startup_name_differs` | Compares the `startup_name` in the reports generated for the two pitch decks. | The startup names are distinct ("MediScan AI" vs. "WanderStay"). | PASSED |
| **TC-013** | `backend.tests.test_e2e` | `TestProposalSummaryChanges::test_industry_differs` | Compares the identified `industry` in the reports generated for the two pitch decks. | The industry categories are distinct. | PASSED |
| **TC-014** | `backend.tests.test_e2e` | `TestProposalSummaryChanges::test_problem_differs` | Compares the identified `problem` in the reports generated for the two pitch decks. | The identified problem summaries are distinct. | PASSED |
| **TC-015** | `backend.tests.test_e2e` | `TestProposalSummaryChanges::test_solution_differs` | Compares the identified `solution` in the reports generated for the two pitch decks. | The solution descriptions are distinct. | PASSED |
| **TC-016** | `backend.tests.test_e2e` | `TestProposalSummaryChanges::test_business_model_differs` | Compares the identified `business_model` in the reports generated for the two pitch decks. | The business models described are distinct. | PASSED |
| **TC-017** | `backend.tests.test_e2e` | `TestProposalSummaryChanges::test_funding_required_differs` | Compares the `funding_required` in the reports generated for the two pitch decks. | The funding amounts requested are distinct. | PASSED |
| **TC-018** | `backend.tests.test_e2e` | `TestResearchChanges::test_industry_overview_differs` | Compares the `industry_overview` research section for the two pitch decks. | The industry overviews contain distinct domain content. | PASSED |
| **TC-019** | `backend.tests.test_e2e` | `TestResearchChanges::test_market_size_differs` | Compares the `market_size` research section for the two pitch decks. | The market sizes described are distinct. | PASSED |
| **TC-020** | `backend.tests.test_e2e` | `TestResearchChanges::test_market_trends_differ` | Compares the `market_trends` research list for the two pitch decks. | The market trends listed are distinct. | PASSED |
| **TC-021** | `backend.tests.test_e2e` | `TestMarketAnalysisChanges::test_market_opportunity_differs` | Compares the qualitatively assessed `market_opportunity` for both pitch decks. | The market opportunities are distinct. | PASSED |
| **TC-022** | `backend.tests.test_e2e` | `TestMarketAnalysisChanges::test_market_score_in_range` | Verifies that the quantitative market score for both pitch decks falls in range. | Market scores lie within the valid range of [30, 95]. | PASSED |
| **TC-023** | `backend.tests.test_e2e` | `TestFinanceAnalysisChanges::test_funding_analysis_differs` | Compares the financial `funding_analysis` commentary for both pitch decks. | The funding analysis text is distinct. | PASSED |
| **TC-024** | `backend.tests.test_e2e` | `TestFinanceAnalysisChanges::test_finance_score_differs` | Compares the quantitative finance analysis scores for both pitch decks. | The finance scores are distinct. | PASSED |
| **TC-025** | `backend.tests.test_e2e` | `TestTechnologyAnalysisChanges::test_innovation_differs` | Compares the technological `innovation` commentary for both pitch decks. | The innovation summaries are distinct. | PASSED |
| **TC-026** | `backend.tests.test_e2e` | `TestTechnologyAnalysisChanges::test_technology_score_differs` | Compares the quantitative technology analysis scores for both pitch decks. | The technology scores are distinct. | PASSED |
| **TC-027** | `backend.tests.test_e2e` | `TestCompetitionChanges::test_competitive_advantage_differs` | Compares the `competitive_advantage` commentary for both pitch decks. | The competitive advantages described are distinct. | PASSED |
| **TC-028** | `backend.tests.test_e2e` | `TestCompetitionChanges::test_direct_competitors_differ` | Compares the lists of `direct_competitors` identified for both pitch decks. | The direct competitor lists are distinct. | PASSED |
| **TC-029** | `backend.tests.test_e2e` | `TestCompetitionChanges::test_competition_score_in_range` | Verifies that the quantitative competition score for both pitch decks falls in range. | Competition scores lie within the valid range of [30, 95]. | PASSED |
| **TC-030** | `backend.tests.test_e2e` | `TestRiskChanges::test_overall_risk_key_present` | Checks for the presence of the `overall_risk` key in the risk assessments. | Both risk assessment reports contain the `overall_risk` key. | PASSED |
| **TC-031** | `backend.tests.test_e2e` | `TestRiskChanges::test_critical_risks_differ` | Compares the lists of `critical_risks` identified for both pitch decks. | The critical risks lists are distinct. | PASSED |
| **TC-032** | `backend.tests.test_e2e` | `TestSWOTChanges::test_strengths_differ` | Compares the SWOT strengths in the investment committee reports. | The SWOT strengths lists are distinct. | PASSED |
| **TC-033** | `backend.tests.test_e2e` | `TestSWOTChanges::test_weaknesses_differ` | Compares the SWOT weaknesses in the investment committee reports. | The SWOT weaknesses lists are distinct. | PASSED |
| **TC-034** | `backend.tests.test_e2e` | `TestInvestmentRecommendationChanges::test_recommendation_present` | Verifies the recommendation for both pitch decks. | Recommendation is present and is either "Proceed", "Proceed with caution", or "Defer". | PASSED |
| **TC-035** | `backend.tests.test_e2e` | `TestInvestmentRecommendationChanges::test_executive_summary_differs` | Compares the investment committee's `executive_summary` for both pitch decks. | The executive summary text is distinct. | PASSED |
| **TC-036** | `backend.tests.test_e2e` | `TestInvestmentScoreChanges::test_investment_score_differs` | Compares the overall `investment_score` for both pitch decks. | The investment scores are distinct. | PASSED |
| **TC-037** | `backend.tests.test_e2e` | `TestInvestmentScoreChanges::test_scores_in_valid_range` | Verifies that the investment score for both pitch decks falls in range. | Investment scores lie within the valid range of [0, 100]. | PASSED |

### PDF Generation Tests (E2E Integration)

These tests check the live generation of PDF output from reports.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-038** | `backend.tests.test_e2e` | `TestPDFDownload::test_pdf_downloads_for_proposal_1` | Downloads the report PDF for Proposal 1 and inspects page count/text. | Returns a valid PDF binary (>2000 bytes) containing "MediScan" or "INVESTMENT". | PASSED |
| **TC-039** | `backend.tests.test_e2e` | `TestPDFDownload::test_pdf_downloads_for_proposal_2` | Downloads the report PDF for Proposal 2 and inspects page count/text. | Returns a valid PDF binary (>2000 bytes) containing "WanderStay" or "INVESTMENT". | PASSED |
| **TC-040** | `backend.tests.test_e2e` | `TestPDFDownload::test_pdfs_contain_different_content` | Compares raw byte buffers of the generated PDFs for both proposals. | PDF byte contents differ, verifying proposal-specific PDF generation. | PASSED |

### Chat Tests (E2E Integration)

These tests verify follow-up dialogs and chat thread context separation.

| Test ID | Module | Test Name | Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-041** | `backend.tests.test_e2e` | `TestFollowUpChat::test_chat_answers_about_proposal_1` | Submits a chat query regarding Proposal 1's investment recommendation. | Returns a coherent, non-empty text response longer than 10 characters. | PASSED |
| **TC-042** | `backend.tests.test_e2e` | `TestFollowUpChat::test_chat_answers_about_proposal_2` | Submits a chat query regarding Proposal 2's technology stack. | Returns a coherent, non-empty text response longer than 10 characters. | PASSED |
| **TC-043** | `backend.tests.test_e2e` | `TestFollowUpChat::test_chat_context_is_proposal_specific` | Submits the query "What is the startup name?" under different proposal states. | Chat replies are different, indicating proper context isolation. | PASSED |
