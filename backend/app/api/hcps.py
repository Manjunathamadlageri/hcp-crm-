"""
REST endpoints for HCPs and their visit notes.
"""
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.db.database import get_db
from app.models.hcp import HCP, VisitNote
from app.schemas.schemas import HCPOut, HCPCreate, HCPUpdate, HCPSummary, VisitNoteCreate, VisitNoteOut

router = APIRouter(prefix="/api/hcps", tags=["hcps"])


@router.get("", response_model=List[HCPSummary])
def list_hcps(db: Session = Depends(get_db)):
    return db.query(HCP).order_by(HCP.name).all()


@router.get("/{hcp_id}", response_model=HCPOut)
def get_hcp(hcp_id: str, db: Session = Depends(get_db)):
    hcp = db.query(HCP).filter(HCP.id == hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")
    return hcp


@router.post("", response_model=HCPOut, status_code=201)
def create_hcp(payload: HCPCreate, db: Session = Depends(get_db)):
    hcp = HCP(**payload.model_dump())
    db.add(hcp)
    db.commit()
    db.refresh(hcp)
    return hcp


@router.patch("/{hcp_id}", response_model=HCPOut)
def update_hcp(hcp_id: str, payload: HCPUpdate, db: Session = Depends(get_db)):
    hcp = db.query(HCP).filter(HCP.id == hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(hcp, field, value)
    db.commit()
    db.refresh(hcp)
    return hcp


@router.delete("/{hcp_id}", status_code=204)
def delete_hcp(hcp_id: str, db: Session = Depends(get_db)):
    hcp = db.query(HCP).filter(HCP.id == hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")
    db.delete(hcp)
    db.commit()
    return None


@router.post("/{hcp_id}/notes", response_model=VisitNoteOut, status_code=201)
def add_note(hcp_id: str, payload: VisitNoteCreate, db: Session = Depends(get_db)):
    hcp = db.query(HCP).filter(HCP.id == hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")
    note = VisitNote(hcp_id=hcp_id, summary=payload.summary, visit_date=datetime.utcnow())
    db.add(note)
    hcp.last_visit = note.visit_date
    db.commit()
    db.refresh(note)
    return note
