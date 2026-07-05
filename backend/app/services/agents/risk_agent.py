import json
from typing import Dict, Any, List
from pydantic import BaseModel, Field
from app.services.llm_config import get_llm

class RiskAssessmentSchema(BaseModel):
    overall_risk: str = Field(description="Overall Risk profile rating (must be exactly 'Low', 'Moderate', or 'High')")
    critical_risks: List[str] = Field(description="List of specific critical risk factors identified")
    mitigation_strategies: List[str] = Field(description="Actionable mitigation strategies for each identified risk")

def assess_risk_fallback(market: Dict[str, Any], finance: Dict[str, Any], technology: Dict[str, Any], competition: Dict[str, Any]) -> Dict[str, Any]:
    # Calculate a simple average and return risk level
    avg = (market.get('score', 50) + finance.get('score', 50) + technology.get('score', 50) + competition.get('score', 50)) / 4
    risk_level = 'High'
    if avg >= 80:
        risk_level = 'Low'
    elif avg >= 65:
        risk_level = 'Moderate'
    return {
        'overall_risk': risk_level,
        'critical_risks': ['General startup execution and market adoption risks.'],
        'mitigation_strategies': ['Establish traction milestones and clear software design blueprints.']
    }

def assess_risk(
    market: Dict[str, Any],
    finance: Dict[str, Any],
    technology: Dict[str, Any],
    competition: Dict[str, Any],
    chunks: List[Dict[str, Any]] | None = None,
    proposal: Dict[str, Any] | None = None,
    research: Dict[str, Any] | None = None
) -> Dict[str, Any]:
    if chunks is None:
        chunks = []
        
    try:
        llm = get_llm()
        structured_llm = llm.with_structured_output(RiskAssessmentSchema)
        
        proposal_context = "\n".join([c.get('content', '') for c in chunks]) if chunks else "No relevant document chunks found."
        
        if proposal is None:
            proposal = {}
        if research is None:
            research = {}
            
        startup_name = proposal.get('startup_name', 'Not Specified')
        industry = proposal.get('industry', 'Not Specified')
        problem = proposal.get('problem', 'Not Specified')
        solution = proposal.get('solution', 'Not Specified')
        business_model = proposal.get('business_model', 'Not Specified')
        revenue_model = proposal.get('revenue_model', 'Not Specified')
        funding = proposal.get('funding_required', 'Not Specified')
        target_market = proposal.get('target_market', 'Not Specified')
        prop_tech = proposal.get('technology', 'Not Specified')
        usp = proposal.get('usp', 'Not Specified')
        
        prompt = (
            "You are an expert investment risk officer specializing in early-stage venture risk profiles, mitigation architectures, and operational vulnerabilities.\n"
            f"Formulate a final, structured risk assessment for {startup_name}.\n\n"
            "=== PROPOSAL SUMMARY ===\n"
            f"- Startup Name: {startup_name}\n"
            f"- Industry/Sector: {industry}\n"
            f"- Core Problem: {problem}\n"
            f"- Proposed Solution: {solution}\n"
            f"- Business Model: {business_model}\n"
            f"- Revenue Model: {revenue_model}\n"
            f"- Target Market: {target_market}\n"
            f"- Technology Stack: {prop_tech}\n"
            f"- Unique Value Proposition (USP): {usp}\n"
            f"- Funding Required: {funding}\n\n"
            "=== RETRIEVED PITCH DECK CHUNKS ===\n"
            f"{proposal_context}\n\n"
            "=== WEB RESEARCH SUMMARY ===\n"
            f"{json.dumps(research, indent=2)}\n\n"
            "=== DOWNSTREAM AGENT FINDINGS ===\n"
            f"  * Market Analysis (Score: {market.get('score')}): {json.dumps(market, indent=2)}\n"
            f"  * Financial Analysis (Score: {finance.get('score')}): {json.dumps(finance, indent=2)}\n"
            f"  * Technology Analysis (Score: {technology.get('score')}): {json.dumps(technology, indent=2)}\n"
            f"  * Competition Analysis (Score: {competition.get('score')}): {json.dumps(competition, indent=2)}\n\n"
            "Your output must satisfy the following instructions:\n"
            "1. INVENT NOTHING AND TAILOR EVERYTHING: Avoid generic risk advice "
            "(e.g., do NOT tell them to 'monitor progress', 'hire a stronger team', 'diversify revenue', 'establish metrics', or 'validate market demand'). "
            "Every critical risk and mitigation strategy must address the specific engineering constraints, user segment density, pricing parameters, or regulatory exposures of this company.\n"
            "2. QUOTE SPECIFIC FACTS: You must quote specific risk-related facts, numbers, or technical limitations "
            "directly from the retrieved pitch deck chunks.\n"
            "3. MANDATORY MENTIONS: The company name, sector, business model, and funding requirements must be woven "
            "into the risk assessment prose. Do NOT write repetitive intro lines.\n"
            "4. ELIMINATE REPETITIVE WORDING AND PATTERNS: Do not start consecutive sentences with identical words or constructs "
            "(e.g. avoid beginning multiple sentences with 'The risk is...', 'Mitigation requires...', 'Based on...'). Use varied sentence structures. "
            "Do not include cliché transition words such as 'Additionally', 'Furthermore', 'Moreover', 'Consequently', or 'Indeed'.\n"
            "5. DOMAIN-SPECIFIC LANGUAGE: Adopt risk-oriented terminology (e.g. counterparty risk, systemic adoption failure, model drift, cash burn rate, compliance liabilities) "
            f"customized to the {industry} sector and '{business_model}' business model of {startup_name} to generate a highly professional and unique analysis.\n\n"
            "Assign an overall risk level (which must be exactly 'Low', 'Moderate', or 'High'), "
            "list the critical risks, and suggest realistic mitigation strategies."
        )
        res = structured_llm.invoke(prompt)
        return res.model_dump()
    except Exception:
        return assess_risk_fallback(market, finance, technology, competition)
