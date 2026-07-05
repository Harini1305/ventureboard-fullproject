from typing import Dict, Any
from app.services.langgraph_orchestrator import run_agents


def run_diligence_pipeline(text: str, filename: str, vector_store=None) -> Dict[str, Any]:
    if not text or not text.strip():
        raise ValueError('The document text is empty.')

    orchestrated = run_agents(text, vector_store=vector_store)
    return {
        'document_name': filename,
        'proposal_summary': orchestrated['proposal_summary'],
        'research_summary': orchestrated['research_summary'],
        'market_analysis': orchestrated['market_analysis'],
        'finance_analysis': orchestrated['finance_analysis'],
        'technology_analysis': orchestrated['technology_analysis'],
        'competition_analysis': orchestrated['competition_analysis'],
        'risk_assessment': orchestrated['risk_assessment'],
        'investment_committee': orchestrated['investment_committee'],
        'executive_summary': orchestrated['investment_committee']['executive_summary'],
        'investment_recommendation': orchestrated['investment_committee']['investment_recommendation'],
        'investment_score': orchestrated['investment_committee']['investment_score'],
        'confidence_score': orchestrated['investment_committee']['confidence_score'],
        'vector_matches': orchestrated.get('vector_matches', []),
    }
