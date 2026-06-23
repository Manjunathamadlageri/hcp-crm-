"""
SQLAlchemy ORM models.

HCP        -> a healthcare professional in the rep's territory
VisitNote  -> a logged interaction/note tied to an HCP
"""
import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Enum as SAEnum
from sqlalchemy.orm import relationship
import enum

from app.db.database import Base


def gen_uuid():
    return str(uuid.uuid4())


class HCPStatus(str, enum.Enum):
    due = "due"
    scheduled = "scheduled"
    overdue = "overdue"
    none = "none"


class HCPTier(str, enum.Enum):
    A = "A"
    B = "B"
    C = "C"


class HCP(Base):
    __tablename__ = "hcps"

    id = Column(String, primary_key=True, default=gen_uuid)
    name = Column(String, nullable=False)
    specialty = Column(String, nullable=False)
    institution = Column(String, nullable=False)
    tier = Column(SAEnum(HCPTier), default=HCPTier.B, nullable=False)
    status = Column(SAEnum(HCPStatus), default=HCPStatus.none, nullable=False)
    next_action = Column(String, default="")
    last_visit = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    notes = relationship(
        "VisitNote", back_populates="hcp", cascade="all, delete-orphan", order_by="desc(VisitNote.visit_date)"
    )


class VisitNote(Base):
    __tablename__ = "visit_notes"

    id = Column(String, primary_key=True, default=gen_uuid)
    hcp_id = Column(String, ForeignKey("hcps.id"), nullable=False)
    visit_date = Column(DateTime, default=datetime.utcnow)
    summary = Column(Text, nullable=False)
    created_by_agent = Column(String, nullable=True)  # which agent (if any) generated/assisted this note

    hcp = relationship("HCP", back_populates="notes")
