"""
Pydantic schemas — request/response contracts between the API and the frontend.
"""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict


class VisitNoteBase(BaseModel):
    summary: str


class VisitNoteCreate(VisitNoteBase):
    pass


class VisitNoteOut(VisitNoteBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    visit_date: datetime
    created_by_agent: Optional[str] = None


class HCPBase(BaseModel):
    name: str
    specialty: str
    institution: str
    tier: str = "B"
    status: str = "none"
    next_action: str = ""


class HCPCreate(HCPBase):
    pass


class HCPUpdate(BaseModel):
    name: Optional[str] = None
    specialty: Optional[str] = None
    institution: Optional[str] = None
    tier: Optional[str] = None
    status: Optional[str] = None
    next_action: Optional[str] = None


class HCPOut(HCPBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    last_visit: Optional[datetime] = None
    created_at: datetime
    notes: List[VisitNoteOut] = []


class HCPSummary(BaseModel):
    """Lightweight HCP representation used in list views."""
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    specialty: str
    institution: str
    tier: str
    status: str
    next_action: str
    last_visit: Optional[datetime] = None


class AgentChatRequest(BaseModel):
    message: str
    hcp_id: Optional[str] = None
    thread_id: Optional[str] = "default"


class AgentChatResponse(BaseModel):
    reply: str
    agent_used: str
    thread_id: str
