"""
Seeds the database with sample HCPs and visit notes for local development.

Run:
    python -m app.seed
"""
from datetime import datetime
from app.db.database import SessionLocal, Base, engine
from app.models.hcp import HCP, VisitNote, HCPTier, HCPStatus

Base.metadata.create_all(bind=engine)

SEED_DATA = [
    {
        "name": "Dr. Anita Rao",
        "specialty": "Cardiology",
        "institution": "St. Crescent Medical Center",
        "tier": HCPTier.A,
        "status": HCPStatus.due,
        "next_action": "Follow up on Cardiozyl trial data",
        "last_visit": datetime(2026, 6, 12),
        "notes": [
            (datetime(2026, 6, 12), "Discussed Cardiozyl Phase III results. Requested peer-reviewed reprints."),
            (datetime(2026, 5, 2), "Initial meeting. Receptive to new anticoagulant line."),
        ],
    },
    {
        "name": "Dr. Marcus Webb",
        "specialty": "Endocrinology",
        "institution": "Linden Hills Clinic",
        "tier": HCPTier.A,
        "status": HCPStatus.scheduled,
        "next_action": "Schedule lunch-and-learn for diabetes care team",
        "last_visit": datetime(2026, 6, 18),
        "notes": [
            (datetime(2026, 6, 18), "Open to group session with his 4-person care team. Prefers Tuesdays."),
            (datetime(2026, 4, 20), "Flagged concerns about insurance coverage for GlucoBalance."),
        ],
    },
    {
        "name": "Dr. Priya Nathan",
        "specialty": "Oncology",
        "institution": "Riverside Cancer Institute",
        "tier": HCPTier.B,
        "status": HCPStatus.due,
        "next_action": "Send updated dosing guidelines",
        "last_visit": datetime(2026, 5, 28),
        "notes": [
            (datetime(2026, 5, 28), "Asked detailed questions on dosing for elderly patients. Needs follow-up material."),
        ],
    },
    {
        "name": "Dr. Samuel Okafor",
        "specialty": "General Practice",
        "institution": "Brightwell Family Health",
        "tier": HCPTier.C,
        "status": HCPStatus.overdue,
        "next_action": "Re-engage — no contact in 6+ weeks",
        "last_visit": datetime(2026, 4, 30),
        "notes": [
            (datetime(2026, 4, 30), "Brief intro call. Limited interest, revisit in Q3."),
        ],
    },
    {
        "name": "Dr. Helena Cruz",
        "specialty": "Cardiology",
        "institution": "St. Crescent Medical Center",
        "tier": HCPTier.B,
        "status": HCPStatus.scheduled,
        "next_action": "Confirm attendance at regional symposium",
        "last_visit": datetime(2026, 6, 15),
        "notes": [
            (datetime(2026, 6, 15), "Very engaged on Cardiozyl. Co-presenting at August symposium."),
        ],
    },
]


def seed():
    db = SessionLocal()
    try:
        existing = db.query(HCP).count()
        if existing > 0:
            print(f"Database already has {existing} HCPs. Skipping seed.")
            return

        for entry in SEED_DATA:
            hcp = HCP(
                name=entry["name"],
                specialty=entry["specialty"],
                institution=entry["institution"],
                tier=entry["tier"],
                status=entry["status"],
                next_action=entry["next_action"],
                last_visit=entry["last_visit"],
            )
            db.add(hcp)
            db.flush()  # get hcp.id before adding notes

            for note_date, summary in entry["notes"]:
                db.add(VisitNote(hcp_id=hcp.id, visit_date=note_date, summary=summary))

        db.commit()
        print(f"Seeded {len(SEED_DATA)} HCPs.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
