import json
from typing import Dict, Any, List
from pydantic import BaseModel, Field
from app.services.llm_config import get_llm

class CompetitionAnalysisSchema(BaseModel):
    direct_competitors: List[str] = Field(description="List of direct startup or enterprise competitors")
    indirect_competitors: List[str] = Field(description="List of indirect competitors, legacy tools, or workarounds")
    competitive_advantage: str = Field(description="Analysis of the startup's defensive competitive advantage or moat")
    differentiation: str = Field(description="Details on how the product/service differentiates itself from competitors")
    score: int = Field(description="Competition Score, an integer between 30 and 95 based strictly on USP and competitor landscape")
    recommendations: List[str] = Field(description="Actionable recommendations to build a defensive market positioning")

def analyze_competition_fallback(proposal: Dict[str, Any]) -> Dict[str, Any]:
    score = 65 if proposal.get('usp') != 'Not Specified' else 50
    return {
        'direct_competitors': ['Incumbent players in this segment'],
        'indirect_competitors': ['Manual workflows and spreadsheet models'],
        'competitive_advantage': 'Diligence pending OpenAI API setup.',
        'differentiation': 'Diligence pending OpenAI API setup.',
        'score': score,
        'reasoning': 'Rule-based fallback due to API failure or configuration missing.',
        'recommendations': ['Formulate a clear USP describing why the solution is 10x faster or cheaper.']
    }

def analyze_competition(proposal: Dict[str, Any], research: Dict[str, Any], chunks: List[Dict[str, Any]] | None = None) -> Dict[str, Any]:
    if chunks is None:
        chunks = []
        
    try:
        llm = get_llm()
        structured_llm = llm.with_structured_output(CompetitionAnalysisSchema)
        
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
            "You are an expert competitive market strategist specializing in defensive moats, USP differentiation, and barrier-to-entry mechanics.\n"
            f"Analyze the competitive landscape and defensive positioning for {startup_name}.\n\n"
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
            "1. INVENT NOTHING AND TAILOR EVERYTHING: Avoid generic competitive advice "
            "(e.g., do NOT tell them to 'focus on marketing', 'provide better support', 'build a brand', or 'move faster'). "
            "Every statement must address the concrete differentiators, customer acquisition channels, or tech-driven moats relative to specific named incumbents and indirect workarounds.\n"
            "2. QUOTE SPECIFIC FACTS: You must quote specific competitive facts, unique features, or competitor names "
            "directly from the retrieved pitch deck chunks.\n"
            "3. MANDATORY MENTIONS: Natural integration of the company name, sector, business model, and funding requirements "
            "into the analysis prose is required. Do NOT use formulaic introductory sentences.\n"
            "4. ELIMINATE REPETITIVE WORDING AND PATTERNS: Do not start consecutive sentences with identical words or constructs "
            "(e.g. avoid beginning multiple sentences with 'The competitor...', 'Moats are...', 'Based on...'). Use varied sentence structures. "
            "Do not include cliché transition words such as 'Additionally', 'Furthermore', 'Moreover', 'Consequently', or 'Indeed'.\n"
            "5. DOMAIN-SPECIFIC VOCABULARY: Leverage specific competitive dynamics terms (e.g. high switching costs, network effects, distribution channels, feature parity) "
            f"customized to the {industry} and '{business_model}' model of {startup_name} to generate a highly professional and unique analysis.\n\n"
            "Generate a structured competition analysis. Assign a score between 30 and 95 based strictly on USP and competitor landscape."
        )
        res = structured_llm.invoke(prompt)
        return res.model_dump()
    except Exception:
        return analyze_competition_fallback(proposal)
