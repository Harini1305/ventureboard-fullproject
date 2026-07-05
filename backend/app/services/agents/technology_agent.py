import json
from typing import Dict, Any, List
from pydantic import BaseModel, Field
from app.services.llm_config import get_llm

class TechnologyAnalysisSchema(BaseModel):
    innovation: str = Field(description="Evaluation of technical innovation and IP defensibility")
    scalability: str = Field(description="Analysis of architecture scalability, capacity, and operational overhead")
    technical_feasibility: str = Field(description="Development feasibility, complexity, and timeline risks")
    technology_risks: List[str] = Field(description="Key technology risks (e.g. data lock-in, latency, model drift, API dependency)")
    score: int = Field(description="Technology Score, an integer between 30 and 95 based strictly on proposal technology stack and research trends")
    recommendations: List[str] = Field(description="Actionable recommendations to scale technology or secure system architectures")

def analyze_technology_fallback(proposal: Dict[str, Any]) -> Dict[str, Any]:
    score = 65 if proposal.get('technology') != 'Not Specified' else 50
    return {
        'innovation': 'Diligence pending OpenAI API setup.',
        'scalability': 'Diligence pending OpenAI API setup.',
        'technical_feasibility': 'Diligence pending OpenAI API setup.',
        'technology_risks': ['General implementation risk'],
        'score': score,
        'reasoning': 'Rule-based fallback due to API failure or configuration missing.',
        'recommendations': ['Document the technical architecture and modular observability metrics.']
    }

def analyze_technology(proposal: Dict[str, Any], research: Dict[str, Any], chunks: List[Dict[str, Any]] | None = None) -> Dict[str, Any]:
    if chunks is None:
        chunks = []
        
    try:
        llm = get_llm()
        structured_llm = llm.with_structured_output(TechnologyAnalysisSchema)
        
        proposal_context = "\n".join([c.get('content', '') for c in chunks]) if chunks else "No relevant document chunks found."
        
        startup_name = proposal.get('startup_name', 'Not Specified')
        industry = proposal.get('industry', 'Not Specified')
        problem = proposal.get('problem', 'Not Specified')
        solution = proposal.get('solution', 'Not Specified')
        business_model = proposal.get('business_model', 'Not Specified')
        revenue_model = proposal.get('revenue_model', 'Not Specified')
        funding = proposal.get('funding_required', 'Not Specified')
        target_market = proposal.get('target_market', 'Not Specified')
        technology = proposal.get('technology', 'Not Specified')
        usp = proposal.get('usp', 'Not Specified')
        
        prompt = (
            "You are an expert technical startup evaluator and chief architect evaluating codebase feasibility, innovation, and scalability.\n"
            f"Evaluate the technology stack and architecture for {startup_name}.\n\n"
            "=== PROPOSAL SUMMARY ===\n"
            f"- Startup Name: {startup_name}\n"
            f"- Industry/Sector: {industry}\n"
            f"- Core Problem: {problem}\n"
            f"- Proposed Solution: {solution}\n"
            f"- Business Model: {business_model}\n"
            f"- Revenue Model: {revenue_model}\n"
            f"- Target Market: {target_market}\n"
            f"- Technology Stack: {technology}\n"
            f"- Unique Value Proposition (USP): {usp}\n"
            f"- Funding Required: {funding}\n\n"
            "=== RETRIEVED PITCH DECK CHUNKS ===\n"
            f"{proposal_context}\n\n"
            "=== WEB RESEARCH SUMMARY ===\n"
            f"{json.dumps(research, indent=2)}\n\n"
            "Your output must satisfy the following instructions:\n"
            "1. INVENT NOTHING AND TAILOR EVERYTHING: Avoid generic technical advice "
            "(e.g., do NOT tell them to 'document the code', 'choose a scalable cloud provider', 'use microservices', 'write unit tests', or 'implement CI/CD'). "
            "Every statement must deal directly with the unique engineering stack, framework structures, databases, API architectures, or model topologies specified.\n"
            "2. QUOTE SPECIFIC FACTS: You must quote specific technological facts, libraries, system components, or parameters "
            "directly from the retrieved pitch deck chunks.\n"
            "3. MANDATORY MENTIONS: Incorporate the company name, sector, business model, and funding requirements "
            "seamlessly into the analysis text. Do NOT use boilerplate introductory sentences.\n"
            "4. ELIMINATE REPETITIVE WORDING AND PATTERNS: Do not start consecutive sentences with identical words or formats "
            "(e.g. avoid beginning multiple sentences with 'The tech...', 'This technology...', 'Based on...'). Use varied sentence structures. "
            "Do not include cliché transition words such as 'Additionally', 'Furthermore', 'Moreover', 'Consequently', or 'Indeed'.\n"
            "5. VERTICAL-SPECIFIC LANGUAGE: Use technical vocabulary and concepts (e.g. consensus engines, vector embeddings, latency metrics, synchronization) "
            f"that naturally match the specific industry/technology ({industry} / {technology}) of {startup_name} to generate a highly professional, unique analysis.\n\n"
            "Generate a structured technology analysis. Assign a score between 30 and 95 based strictly on proposal technology stack and research trends."
        )
        res = structured_llm.invoke(prompt)
        return res.model_dump()
    except Exception:
        return analyze_technology_fallback(proposal)
