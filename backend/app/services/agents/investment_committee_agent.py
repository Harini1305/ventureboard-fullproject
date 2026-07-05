import json
from typing import Dict, Any, List
from pydantic import BaseModel, Field
from app.services.llm_config import get_llm

class SWOTSchema(BaseModel):
    strengths: List[str] = Field(description="Key internal strengths of the startup (minimum 2)")
    weaknesses: List[str] = Field(description="Key internal weaknesses of the startup (minimum 2)")
    opportunities: List[str] = Field(description="External market opportunities to leverage (minimum 2)")
    threats: List[str] = Field(description="External market threats or competitive challenges (minimum 2)")

class InvestmentCommitteeSchema(BaseModel):
    executive_summary: str = Field(description="Executive diligence summary synthesizing all findings")
    investment_recommendation: str = Field(description="Final recommendation rating (must be 'Proceed', 'Proceed with caution', or 'Defer')")
    confidence_score: int = Field(description="Diligence confidence rating as an integer from 0 to 100 based on completeness of information")
    investment_score: int = Field(description="Investment score as an integer from 0 to 100 based on average agent scores")
    swot_analysis: SWOTSchema = Field(description="SWOT Analysis matrix")
    action_plan: List[str] = Field(description="Action plan list outlining next steps for the diligence/investment process")

def draft_committee_fallback(
    proposal: Dict[str, Any],
    market: Dict[str, Any],
    finance: Dict[str, Any],
    technology: Dict[str, Any],
    competition: Dict[str, Any],
    risk: Dict[str, Any]
) -> Dict[str, Any]:
    # Calculate a simple average and return decision
    m_score = market.get('score', 50)
    f_score = finance.get('score', 50)
    t_score = technology.get('score', 50)
    c_score = competition.get('score', 50)
    
    investment_score = int(round((m_score + f_score + t_score + c_score) / 4))
    
    # completeness
    valid = sum(1 for v in proposal.values() if v and v != 'Not Specified')
    confidence_score = int(round(40 + (valid / len(proposal)) * 50)) if proposal else 50
    
    if investment_score >= 80:
        recommendation = 'Proceed'
    elif investment_score >= 65:
        recommendation = 'Proceed with caution'
    else:
        recommendation = 'Defer'

    return {
        'executive_summary': f"Diligence completed for {proposal.get('startup_name', 'the startup')} with an investment score of {investment_score}/100.",
        'investment_recommendation': recommendation,
        'confidence_score': confidence_score,
        'investment_score': investment_score,
        'swot_analysis': {
            'strengths': ['Core technology stack', 'Identified market opportunity'],
            'weaknesses': ['Early stage execution risks', 'Runway constraints'],
            'opportunities': ['Scaling within target customer segments', 'Evolving technological capabilities'],
            'threats': ['Competitive startup landscape', 'Regulatory compliance standards']
        },
        'action_plan': ['Formulate traction indicators', 'Conduct audit of technical architecture']
    }

def draft_committee(
    proposal: Dict[str, Any],
    research: Dict[str, Any],
    market: Dict[str, Any],
    finance: Dict[str, Any],
    technology: Dict[str, Any],
    competition: Dict[str, Any],
    risk: Dict[str, Any],
    chunks: List[Dict[str, Any]] | None = None
) -> Dict[str, Any]:
    if chunks is None:
        chunks = []
        
    try:
        llm = get_llm()
        structured_llm = llm.with_structured_output(InvestmentCommitteeSchema)
        
        proposal_context = "\n".join([c.get('content', '') for c in chunks]) if chunks else "No relevant document chunks found."
        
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
            "You are the expert Investment Committee Chair leading a professional venture fund diligence review.\n"
            f"Synthesize the final structured investment memorandum and SWOT for {startup_name}.\n\n"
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
            "=== DOWNSTREAM AGENT REPORTS ===\n"
            f"  * Market: {json.dumps(market, indent=2)}\n"
            f"  * Finance: {json.dumps(finance, indent=2)}\n"
            f"  * Technology: {json.dumps(technology, indent=2)}\n"
            f"  * Competition: {json.dumps(competition, indent=2)}\n"
            f"  * Risk: {json.dumps(risk, indent=2)}\n\n"
            "Your output must satisfy the following instructions:\n"
            "1. INVENT NOTHING AND TAILOR EVERYTHING: Avoid generic startup/VC advice "
            "(e.g., do NOT tell them to 'validate product-market fit', 'strengthen executive team', 'conduct pilot tests', or 'refine the strategy'). "
            "Every point in the SWOT analysis, executive summary, and action plan must deal specifically with the unique tech, segment metrics, or financial realities of this startup.\n"
            "2. QUOTE SPECIFIC FACTS: You must quote specific proposal-level facts (e.g. specific technology stack names, pricing models, target numbers, USP) directly from the retrieved pitch deck chunks.\n"
            "3. MANDATORY MENTIONS: Incorporate the company name, sector, business model, and funding requirements "
            "seamlessly into the executive summary text. Do NOT use standard boilerplate introductions.\n"
            "4. ELIMINATE REPETITIVE WORDING AND PATTERNS: Do not start consecutive sentences with identical words or constructs "
            "(e.g. avoid beginning multiple sentences with 'The committee...', 'This startup...', 'Based on...'). Use varied sentence structures. "
            "Do not include cliché transition words such as 'Additionally', 'Furthermore', 'Moreover', 'Consequently', or 'Indeed'.\n"
            "5. NO PLATFORM REFERENCES: Never reference the platform name 'VentureBoard AI' in the generated report text.\n"
            "6. DOMAIN-SPECIFIC VOCABULARY: Leverage professional investment and vertical terminology "
            f"customized to the {industry} industry and '{business_model}' business model of {startup_name} to generate a highly professional and unique analysis.\n\n"
            "Generate a final structured diligence report including the executive summary, final decision "
            "('Proceed', 'Proceed with caution', or 'Defer'), investment score (0-100), confidence score (0-100), "
            "SWOT analysis, and action plan."
        )
        res = structured_llm.invoke(prompt)
        # Convert nested SWOT object to standard dict
        output = res.model_dump()
        return output
    except Exception:
        return draft_committee_fallback(proposal, market, finance, technology, competition, risk)
