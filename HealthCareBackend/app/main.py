import os
from datetime import datetime, timedelta, timezone
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.database import Base
from app.core.database import engine
from app.core.config import settings

from app.api.auth import router as auth_router
from app.api.admin import router as admin_router
from app.api.patient import router as patient_router
from app.api.consultation import router as consultation_router
from app.api.consultation_workflow import router as consultation_workflow_router
from app.api.transcript import router as transcript_router
from app.api.notification import router as notification_router
from app.api.prescription import router as prescription_router

from app.api.patient_report import router as report_router

from app.api.ai_report import router as ai_report_router
from app.api.report_template import router as report_template_router
from app.api.voice_meeting import router as voice_meeting_router
from app.api.doctor_profile import router as doctor_profile_router
from app.api.template_builder import router as template_builder_router
from app.api.report_dictation import router as report_dictation_router





from app.models.user import User
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.models.consultation import Consultation
from app.core.security import hash_password
from app.models.transcript import Transcript
from app.models.notification import Notification

from app.models.patient_report import PatientReport  # ← ADD
import logging
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)
logger = logging.getLogger(__name__)

from app.models.ai_report import AIReport, ReportImage
from app.models.report_template import ReportTemplate
from app.models.doctor_profile import DoctorProfile
from app.models.builder_template import BuilderTemplate
from app.models.report_draft import ReportDraft
from app.models.report_draft_image import ReportDraftImage
from app.models.consultation_summary import ConsultationSummary






# ─────────────────────────────────────────
# AUTO CREATE FOLDERS
# ─────────────────────────────────────────
def create_required_folders():
    folders = [
        settings.JIBRI_RECORDINGS_PATH,
    ]
    for folder in folders:
        if not os.path.exists(folder):
            os.makedirs(folder, exist_ok=True)
            logger.info("[STARTUP] Required folder created")
        else:
            logger.info("[STARTUP] Required folder exists")



# DB tables
Base.metadata.create_all(bind=engine)

# Folders
create_required_folders()


def seed_demo_data():
    from sqlalchemy.orm import Session

    with Session(bind=engine) as db:
        existing_admin = db.query(User).filter(User.email == "admin@demo.local").first()
        if not existing_admin:
            admin = User(
                name="Admin Demo",
                email="admin@demo.local",
                password=hash_password("Admin@123"),
                role="ADMIN",
                is_active=True,
            )
            db.add(admin)
            db.commit()
            db.refresh(admin)

        demo_doctors = [
            ("Dr. Ananya Sharma", "ananya@demo.local", "Cardiology", "DL12345", 12, "Mumbai", "Cardiologist"),
            ("Dr. Rahul Verma", "rahul@demo.local", "Neurology", "DL12346", 8, "Delhi", "Neurologist"),
            ("Dr. Priya Nair", "priya@demo.local", "Orthopedics", "DL12347", 10, "Bengaluru", "Orthopedic"),
            ("Dr. Arjun Rao", "arjun@demo.local", "Dermatology", "DL12348", 6, "Hyderabad", "Dermatologist"),
            ("Dr. Meera Patel", "meera@demo.local", "Pediatrics", "DL12349", 14, "Pune", "Pediatrician"),
        ]

        doctor_users = []
        for name, email, specialization, license, experience, city, role in demo_doctors:
            user = db.query(User).filter(User.email == email).first()
            if not user:
                user = User(
                    name=name,
                    email=email,
                    password=hash_password("Doctor@123"),
                    role="DOCTOR",
                    is_active=True,
                )
                db.add(user)
                db.commit()
                db.refresh(user)

            doctor = db.query(Doctor).filter(Doctor.user_id == user.id).first()
            if not doctor:
                db.add(
                    Doctor(
                        user_id=user.id,
                        specialization=specialization,
                        license_number=license,
                        experience=experience,
                        city=city,
                        role=role,
                        is_available=True,
                        available_days="Monday,Tuesday,Wednesday,Thursday,Friday",
                        available_from="09:00 AM",
                        available_to="05:00 PM",
                    )
                )
                db.commit()

            doctor_users.append(user)

        demo_patients = [
            ("Asha Singh", "asha@demo.local", "9999999001", "Female", "ABHA1001"),
            ("Karan Mehta", "karan@demo.local", "9999999002", "Male", "ABHA1002"),
            ("Neha Joshi", "neha@demo.local", "9999999003", "Female", "ABHA1003"),
            ("Rohan Das", "rohan@demo.local", "9999999004", "Male", "ABHA1004"),
            ("Pooja Iyer", "pooja@demo.local", "9999999005", "Female", "ABHA1005"),
            ("Sanjay Kumar", "sanjay@demo.local", "9999999006", "Male", "ABHA1006"),
            ("Divya Rao", "divya@demo.local", "9999999007", "Female", "ABHA1007"),
            ("Vikram Bhat", "vikram@demo.local", "9999999008", "Male", "ABHA1008"),
            ("Mansi Shah", "mansi@demo.local", "9999999009", "Female", "ABHA1009"),
            ("Nikhil Sharma", "nikhil@demo.local", "9999999010", "Male", "ABHA1010"),
        ]

        patient_users = []
        for name, email, phone, gender, abha in demo_patients:
            user = db.query(User).filter(User.email == email).first()
            if not user:
                user = User(
                    name=name,
                    email=email,
                    password=hash_password("Patient@123"),
                    role="PATIENT",
                    is_active=True,
                )
                db.add(user)
                db.commit()
                db.refresh(user)

            patient = db.query(Patient).filter(Patient.user_id == user.id).first()
            if not patient:
                db.add(
                    Patient(
                        user_id=user.id,
                        phone=phone,
                        gender=gender,
                        abha_number=abha,
                        consultation_role="telehealth",
                    )
                )
                db.commit()

            patient_users.append(user)

        template_dir = os.path.join("app", "static", "demo_templates")
        os.makedirs(template_dir, exist_ok=True)

        for index, doctor_user in enumerate(doctor_users):
            doctor_profile = db.query(DoctorProfile).filter(DoctorProfile.user_id == doctor_user.id).first()
            if not doctor_profile:
                db.add(
                    DoctorProfile(
                        user_id=doctor_user.id,
                        clinic_name=f"{doctor_user.name.replace('Dr. ', '')} Care",
                        clinic_address=f"{['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Pune'][index % 5]}, India",
                        accreditation="MBBS, MD",
                        credentials="MD, FACS",
                        designation="Senior Consultant",
                        phone=f"99999{1000 + index}",
                        website=f"https://clinic{index + 1}.demo.local",
                        email=f"clinic{index + 1}@demo.local",
                        brand_color=["#2563eb", "#dc2626", "#16a34a", "#7c3aed", "#ea580c"][index % 5],
                    )
                )
                db.commit()

            # Each doctor gets one consultation per status so every list view and
            # filter has data. Past statuses get past dates, upcoming get future.
            demo_consultations = [
                ("completed", -7, "video"),
                ("completed", -3, "in_person"),
                ("confirmed", 1, "video"),
                ("pending", 3, "in_person"),
                ("cancelled", 5, "video"),
            ]

            for offset, (status, day_delta, consult_type) in enumerate(demo_consultations):
                patient_user = patient_users[(index * 2 + offset) % len(patient_users)]
                consultation = db.query(Consultation).filter(
                    Consultation.doctor_id == doctor_user.id,
                    Consultation.patient_id == patient_user.id,
                    Consultation.status == status,
                ).first()
                if not consultation:
                    scheduled_at = datetime.now(timezone.utc) + timedelta(days=day_delta, hours=offset)
                    consultation = Consultation(
                        patient_id=patient_user.id,
                        doctor_id=doctor_user.id,
                        scheduled_at=scheduled_at,
                        status=status,
                        consultation_type=consult_type,
                        jitsi_room_id=f"demo-{doctor_user.id}-{patient_user.id}-{offset}",
                        notes=f"Demo consultation for {patient_user.name} with {doctor_user.name}",
                    )
                    db.add(consultation)
                    db.commit()
                    db.refresh(consultation)

                report = db.query(PatientReport).filter(PatientReport.consultation_id == consultation.id).first()
                if not report:
                    db.add(
                        PatientReport(
                            consultation_id=consultation.id,
                            patient_id_ref=str(patient_user.id),
                            age="34",
                            gender=patient_user.name.split()[-1] if False else ("Female" if "a" in patient_user.name.lower() else "Male"),
                            registration_no=f"REG{1000 + consultation.id}",
                            study="TELEHEALTH CONSULT",
                            examined_by=doctor_user.name,
                            hospital_id="DEMO-HOSP-01",
                            indication="Routine follow-up and symptom review",
                            scope="Upper GI assessment",
                            sedation="Nil",
                            extent_exam="Complete",
                            dre="No abnormality noted",
                            terminal_ileum="Normal mucosa",
                            cecum="Normal",
                            ic_valve="Normal",
                            ascending_colon="Normal",
                            transverse_colon="Normal",
                            descending_colon="Normal",
                            sigmoid_colon="Normal",
                            rectum="Normal",
                            limitations="No limitations",
                            impression="Stable condition with follow-up advised",
                            created_by=doctor_user.id,
                        )
                    )
                    db.commit()

                template_name = f"{doctor_user.name.replace('Dr. ', '')} Template {offset + 1}"
                template_type = "follow_up" if offset == 0 else "discharge"
                existing_template = db.query(ReportTemplate).filter(
                    ReportTemplate.name == template_name,
                    ReportTemplate.created_by == doctor_user.id,
                ).first()
                if not existing_template:
                    template_path = os.path.join(template_dir, f"{doctor_user.id}_{offset + 1}.html")
                    with open(template_path, "w", encoding="utf-8") as handle:
                        handle.write(
                            f"<h1>{template_name}</h1><p>Demo template for {doctor_user.name}</p>"
                        )
                    db.add(
                        ReportTemplate(
                            name=template_name,
                            template_type=template_type,
                            file_path=template_path,
                            description=f"Demo {template_type} template for {doctor_user.name}",
                            is_active=True,
                            created_by=doctor_user.id,
                        )
                    )
                    db.commit()


seed_demo_data()


def seed_clinical_content():
    from sqlalchemy.orm import Session
    from app.core.demo_content import seed_clinical_demo_content

    with Session(bind=engine) as db:
        seed_clinical_demo_content(db)


seed_clinical_content()


app = FastAPI(
    title="Telehealth Backend",
    swagger_ui_parameters={"persistAuthorization": True}
)

# ─────────────────────────────────────────
# CORS POLICY
# ─────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:7046",
        "http://localhost:7046",
        "http://localhost:7046",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(patient_router)
app.include_router(consultation_router)
app.include_router(consultation_workflow_router)
app.include_router(transcript_router)
app.include_router(notification_router)
app.include_router(prescription_router)

app.include_router(report_router)  # ← ADD

app.include_router(ai_report_router)
app.include_router(report_template_router)
app.include_router(voice_meeting_router)
app.include_router(doctor_profile_router)
app.include_router(template_builder_router)
app.include_router(report_dictation_router)

@app.get("/")
def health():
    return {
        "message": "Telehealth API running"
    }


# Static folder mount karo
os.makedirs("app/static/doctors", exist_ok=True)
app.mount("/static", StaticFiles(directory="app/static"), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=9412, reload=True)