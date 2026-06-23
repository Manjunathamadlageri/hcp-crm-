"""
Agent chat endpoint — bridges the frontend to the LangGraph multi-agent system.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.hcp import HCP
from app.schemas.schemas import AgentChatRequest, AgentChatResponse
from app.agents.graph import run_agent, HCPContext

router = APIRouter(prefix="/api/agent", tags=["agent"])


@router.post("/chat", response_model=AgentChatResponse)
def chat(payload: AgentChatRequest, db: Session = Depends(get_db)):
    hcp_context: HCPContext = None

    if payload.hcp_id:
        hcp = db.query(HCP).filter(HCP.id == payload.hcp_id).first()
        if not hcp:
            raise HTTPException(status_code=404, detail="HCP not found")
        notes_text = " | ".join(
            f"[{n.visit_date.strftime('%Y-%m-%d')}] {n.summary}" for n in hcp.notes
        )
        hcp_context = {
            "name": hcp.name,
            "specialty": hcp.specialty,
            "institution": hcp.institution,
            "tier": hcp.tier.value if hasattr(hcp.tier, "value") else hcp.tier,
            "status": hcp.status.value if hasattr(hcp.status, "value") else hcp.status,
            "next_action": hcp.next_action,
            "last_visit": hcp.last_visit.strftime("%Y-%m-%d") if hcp.last_visit else "No visits logged",
            "notes": notes_text,
        }

    try:
        result = run_agent(payload.message, hcp_context)
    except RuntimeError as e:
        # Raised by get_llm() when GROQ_API_KEY is missing
        raise HTTPException(status_code=503, detail=str(e))

    return AgentChatResponse(
        reply=result["reply"],
        agent_used=result["agent_used"],
        thread_id=payload.thread_id or "default",
    )
