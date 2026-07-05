import json
from typing import Dict, Any, List
from pydantic import BaseModel, Field
from app.services.llm_config import get_llm

class MarketAnalysisSchema(BaseModel):
    market_opportunity: str = Field(description="Market opportunity details and positioning")
    customer_demand: str = Field(description="Customer demand analysis based on target segment pain points")
    growth_potential: str = Field(description="Estimated growth potential and scaling indicators")
    market_risks: List[str] = Field(description="List of specific market risks (e.g. low adoption, segment density)")
    score: int = Field(description="Market Score, an integer between 30 and 95 based strictly on proposal strength and research results")
    reasoning: str = Field(description="Explanation of the assigned score")
    recommendations: List[str] = Field(description="Actionable recommendations to address market gaps")

def analyze_market_fallback(proposal: Dict[str, Any]) -> Dict[str, Any]:
    score = 65 if proposal.get('target_market') != 'Not Specified' else 50
    return {
        'market_opportunity': 'Diligence pending OpenAI API setup.',
        'customer_demand': 'Diligence pending OpenAI API setup.',
        'growth_potential': 'Diligence pending OpenAI API setup.',
        'market_risks': ['General market risk'],
        'score': score,
        'reasoning': 'Rule-based fallback due to API failure or configuration missing.',
        'recommendations': ['Validate the target market and customer profile.']
    }

def analyze_market(proposal: Dict[str, Any], research: Dict[str, Any], chunks: List[Dict[str, Any]] | None = None) -> Dict[str, Any]:
    if chunks is None:
        chunks = []
        
    try:
        llm = get_llm()
        structured_llm = llm.with_structured_output(MarketAnalysisSchema)
        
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
            "You are an expert venture capital analyst specializing in market dynamics and customer segmentation.\n"
            f"Conduct a highly customized, rigorous market diligence report for the startup {startup_name}.\n\n"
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
            "1. INVENT NOTHING AND TAILOR EVERYTHING: Avoid generic startup advice and standard VC recommendations "
            "(e.g., do NOT tell them to 'validate customer pain points', 'build an MVP', 'do user interviews', or 'launch marketing campaigns'). "
            "Every sentence must relate directly to the domain-specific nuances, technical parameters, and target segments of this startup.\n"
            "2. QUOTE SPECIFIC FACTS: You must quote at least one or two exact facts, customer statistics, or metrics "
            "directly from the retrieved pitch deck chunks.\n"
            "3. MANDATORY MENTIONS: You must naturally weave the startup's name, industry, business model, and funding requirements "
            "into the analysis. Do NOT use a formulaic introduction. Integrate these details seamlessly into your evaluative writing.\n"
            "4. ELIMINATE REPETITIVE WORDING AND PATTERNS: Do not start consecutive sentences with the same words (e.g., 'The startup...', "
            "'The market...', 'According to...'). Vary your sentence length, grammatical structures, and starts. "
            "Avoid generic transition words like 'Additionally', 'Furthermore', 'Moreover', 'In terms of', or 'On the other hand'.\n"
            "5. VERTICAL-SPECIFIC LANGUAGE: Adopt vocabulary and terminology that fits the specific industry/technology "
            f"({industry} / {technology}) of {startup_name} to generate a highly professional and unique analysis.\n\n"
            "Generate a structured market analysis. Assign a score between 30 and 95 based strictly on proposal strength and research results."
        )
        res = structured_llm.invoke(prompt)
        return res.model_dump()
    except Exception:
        return analyze_market_fallback(proposal)
