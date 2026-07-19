"""
Clinical demo content.

Fills the modules that base seeding leaves empty: report templates, today's
schedule, notifications, and completed consultations that already carry a
transcript, clinical summary and prescription.

The clinical text here is written, not model-generated — seeding must not depend
on an AI provider being reachable at boot, and must not cost a request per
container start. Live AI generation happens through the consultation workflow.
"""

import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models.builder_template import BuilderTemplate
from app.models.consultation import Consultation
from app.models.consultation_summary import ConsultationSummary
from app.models.notification import Notification
from app.models.prescription import Prescription
from app.models.transcript import Transcript
from app.models.user import User

logger = logging.getLogger(__name__)


# ── Report templates (global — doctor_id NULL means visible to everyone) ─────
REPORT_TEMPLATES = [
    (
        "general_consultation",
        "General Consultation Report",
        ["Chief Complaint", "History of Present Illness", "Examination Findings",
         "Diagnosis", "Treatment Plan", "Follow-up Advice"],
    ),
    (
        "follow_up",
        "Follow-Up Visit Report",
        ["Reason for Follow-up", "Progress Since Last Visit", "Current Medications",
         "Examination Findings", "Revised Plan", "Next Review"],
    ),
    (
        "diabetes_review",
        "Diabetes Review Report",
        ["Glycaemic Control", "HbA1c and Blood Sugar Trends", "Diet and Exercise",
         "Complication Screening", "Medication Adjustment", "Follow-up Plan"],
    ),
    (
        "cardiology_assessment",
        "Cardiology Assessment Report",
        ["Presenting Symptoms", "Cardiac Risk Factors", "Vitals and ECG Findings",
         "Clinical Impression", "Medication Plan", "Investigations Advised"],
    ),
    (
        "telehealth_consultation",
        "Telehealth Consultation Report",
        ["Mode of Consultation", "Reported Symptoms", "Virtual Assessment",
         "Provisional Diagnosis", "Advice Given", "Escalation Criteria"],
    ),
]


def _sections(titles: list[str]) -> list[dict]:
    return [
        {"id": f"s{i}", "title": title, "order": i, "required": i <= 3}
        for i, title in enumerate(titles, start=1)
    ]


# ── Visit reasons, shown as the appointment note in list views ──────────────
VISIT_REASONS = [
    "Chest tightness and breathlessness on exertion",
    "Fever with body ache for 3 days",
    "Routine blood pressure review",
    "Lower back pain radiating to right leg",
    "Three month diabetes review",
    "Persistent dry cough at night",
    "Follow-up for thyroid medication",
    "Recurrent migraine headaches",
    "Skin rash with itching",
    "Post-operative wound review",
    "Joint pain and morning stiffness",
    "Acidity and abdominal discomfort",
    "Annual health check-up",
    "Dizziness on standing",
    "Review of lipid profile reports",
    "Child vaccination consultation",
    "Sleep disturbance and fatigue",
    "Ankle sprain assessment",
]


# ── Completed consultation content, keyed by rotation index ─────────────────
CLINICAL_CASES = [
    {
        "transcript": [
            ("doctor", "Good morning. What brings you in today?"),
            ("patient", "I have had a fever and body ache for three days, with a dry cough at night."),
            ("doctor", "Have you measured your temperature?"),
            ("patient", "It went up to 101 degrees Fahrenheit yesterday. My throat is also sore."),
            ("doctor", "Any breathing difficulty or chest pain?"),
            ("patient", "No breathing problem, just weakness and poor appetite."),
            ("doctor", "Your throat is mildly inflamed and temperature is 100.4 Fahrenheit. Chest is clear."),
            ("doctor", "This is a viral upper respiratory tract infection. Antibiotics are not needed."),
            ("doctor", "Take Paracetamol 650 mg three times daily after food for 5 days, and Cetirizine 10 mg at night."),
            ("doctor", "Rest for 3 days, drink warm fluids, and review after 5 days if fever persists."),
        ],
        "summary": {
            "chief_complaint": "Fever, body ache and dry cough for 3 days.",
            "history": "Fever peaking at 101 F, sore throat, generalised weakness and reduced appetite. No breathing difficulty or chest pain reported.",
            "observations": "Temperature 100.4 F, mildly inflamed pharynx, chest clear on auscultation.",
            "diagnosis": "Viral upper respiratory tract infection.",
            "recommendations": "Symptomatic management with Paracetamol and Cetirizine. Antibiotics not indicated. Advised rest for 3 days and adequate warm fluid intake.",
            "follow_up": "Review after 5 days if fever persists or breathing becomes difficult.",
            "doctor_notes": "Patient counselled that antibiotics are not required for viral illness.",
            "summary": "Patient presented with a 3-day history of fever, body ache and dry cough. Examination showed mild pharyngitis with a clear chest. Diagnosed as a viral upper respiratory tract infection and managed symptomatically.",
        },
        "prescription": {
            "diagnosis": "Viral upper respiratory tract infection",
            "medicines": [
                {"name": "Paracetamol", "dose": "650mg", "route": "Oral", "duration": "5 days", "instructions": "Three times daily after food"},
                {"name": "Cetirizine", "dose": "10mg", "route": "Oral", "duration": "5 days", "instructions": "Once at night"},
            ],
            "investigations": ["Complete Blood Count", "Dengue NS1"],
            "notes": "Rest for 3 days. Increase warm fluid intake. Return if breathlessness develops.",
        },
    },
    {
        "transcript": [
            ("doctor", "You are here for your blood pressure review. How have you been feeling?"),
            ("patient", "I get headaches in the morning and feel dizzy when I stand up quickly."),
            ("doctor", "Are you taking Amlodipine regularly?"),
            ("patient", "Yes, 5 mg daily. But I often eat outside food with a lot of salt."),
            ("doctor", "Your blood pressure today is 152 over 96, pulse 82. Weight has gone up by 3 kilograms."),
            ("doctor", "This is inadequately controlled hypertension, likely worsened by high salt intake."),
            ("doctor", "I am increasing Amlodipine to 10 mg daily and adding Telmisartan 40 mg in the morning."),
            ("doctor", "Please get a lipid profile, serum creatinine and an ECG done."),
            ("patient", "How much salt should I take?"),
            ("doctor", "Keep it under 5 grams a day, avoid pickles and processed food, and walk 30 minutes daily. Review in 4 weeks."),
        ],
        "summary": {
            "chief_complaint": "Routine hypertension review with morning headaches and postural dizziness.",
            "history": "On Amlodipine 5 mg daily. Reports frequent high-salt outside food. Weight gain of 3 kg since last visit.",
            "observations": "Blood pressure 152/96, pulse 82, weight increased by 3 kg.",
            "diagnosis": "Inadequately controlled essential hypertension.",
            "recommendations": "Amlodipine increased to 10 mg daily with Telmisartan 40 mg added in the morning. Dietary salt restricted to under 5 g per day, processed food avoided, 30 minutes of daily walking advised.",
            "follow_up": "Review in 4 weeks with investigation reports.",
            "doctor_notes": "Salt reduction emphasised as the primary lifestyle intervention.",
            "summary": "Patient attended for hypertension review reporting morning headaches and postural dizziness. Blood pressure was elevated at 152/96 despite Amlodipine. Therapy was escalated and dietary counselling provided.",
        },
        "prescription": {
            "diagnosis": "Inadequately controlled essential hypertension",
            "medicines": [
                {"name": "Amlodipine", "dose": "10mg", "route": "Oral", "duration": "30 days", "instructions": "Once daily in the morning"},
                {"name": "Telmisartan", "dose": "40mg", "route": "Oral", "duration": "30 days", "instructions": "Once daily in the morning"},
            ],
            "investigations": ["Lipid Profile", "Serum Creatinine", "ECG"],
            "notes": "Restrict salt to under 5 g per day. Walk 30 minutes daily. Monitor BP twice weekly.",
        },
    },
    {
        "transcript": [
            ("doctor", "What seems to be the problem today?"),
            ("patient", "I have severe lower back pain since a week. It started after lifting a heavy suitcase."),
            ("doctor", "Does the pain travel down your leg?"),
            ("patient", "Yes, it goes down my right leg up to the calf. Sitting for long makes it worse."),
            ("doctor", "Any numbness, tingling or weakness in the leg?"),
            ("patient", "Some tingling in the right foot. No weakness."),
            ("doctor", "Straight leg raise is positive at 40 degrees on the right. No motor deficit."),
            ("doctor", "This is acute lumbar radiculopathy, most likely from a disc protrusion at L4-L5."),
            ("doctor", "Take Aceclofenac 100 mg twice daily after food for 7 days, and Pregabalin 75 mg at night."),
            ("doctor", "Get an MRI of the lumbar spine. Avoid lifting weights and start physiotherapy after 5 days."),
        ],
        "summary": {
            "chief_complaint": "Severe lower back pain for one week radiating to the right leg.",
            "history": "Onset after lifting a heavy suitcase. Pain radiates to the right calf, aggravated by prolonged sitting. Tingling in the right foot without weakness.",
            "observations": "Straight leg raise positive at 40 degrees on the right. No motor deficit detected.",
            "diagnosis": "Acute lumbar radiculopathy, likely L4-L5 disc protrusion.",
            "recommendations": "Aceclofenac 100 mg twice daily after food and Pregabalin 75 mg at night. Avoid weight lifting and prolonged sitting. Physiotherapy to begin after 5 days.",
            "follow_up": "Review after MRI report is available.",
            "doctor_notes": "Red flag symptoms explained; advised immediate review if leg weakness or bladder symptoms develop.",
            "summary": "Patient presented with a one-week history of lower back pain radiating to the right leg following heavy lifting. Examination confirmed nerve root irritation. Managed with analgesia, activity modification and imaging.",
        },
        "prescription": {
            "diagnosis": "Acute lumbar radiculopathy (L4-L5 disc protrusion)",
            "medicines": [
                {"name": "Aceclofenac", "dose": "100mg", "route": "Oral", "duration": "7 days", "instructions": "Twice daily after food"},
                {"name": "Pregabalin", "dose": "75mg", "route": "Oral", "duration": "14 days", "instructions": "Once at night"},
            ],
            "investigations": ["MRI Lumbar Spine"],
            "notes": "Avoid lifting weights. Begin physiotherapy after 5 days. Report immediately if leg weakness develops.",
        },
    },
    {
        "transcript": [
            ("doctor", "You mentioned recurring headaches. Tell me more about them."),
            ("patient", "They come two or three times a month, always on one side, with nausea."),
            ("doctor", "Does light or sound make it worse?"),
            ("patient", "Yes, I have to lie down in a dark room. It lasts almost a full day."),
            ("doctor", "Do you notice any warning signs before the headache starts?"),
            ("patient", "Sometimes I see zigzag lines for about twenty minutes before it begins."),
            ("doctor", "Blood pressure is 118 over 76. Neurological examination is normal, no focal deficit."),
            ("doctor", "This is migraine with aura. The visual disturbance you describe is a classic aura."),
            ("doctor", "For acute attacks take Sumatriptan 50 mg at onset. For prevention, Propranolol 20 mg twice daily."),
            ("doctor", "Maintain a headache diary, keep regular sleep hours, and avoid skipping meals. Review in 6 weeks."),
        ],
        "summary": {
            "chief_complaint": "Recurrent one-sided headaches with nausea, 2 to 3 episodes per month.",
            "history": "Headaches are unilateral, associated with nausea, photophobia and phonophobia, lasting up to a day. Preceded by visual zigzag lines lasting around 20 minutes.",
            "observations": "Blood pressure 118/76. Neurological examination normal with no focal deficit.",
            "diagnosis": "Migraine with aura.",
            "recommendations": "Sumatriptan 50 mg at headache onset for acute relief and Propranolol 20 mg twice daily for prophylaxis. Advised headache diary, regular sleep schedule and avoiding missed meals.",
            "follow_up": "Review in 6 weeks with the headache diary.",
            "doctor_notes": "Trigger identification discussed; patient advised to record sleep and meal timing alongside attacks.",
            "summary": "Patient reported recurrent unilateral headaches with visual aura, nausea and light sensitivity. Examination was normal. Diagnosed as migraine with aura and started on acute plus preventive therapy.",
        },
        "prescription": {
            "diagnosis": "Migraine with aura",
            "medicines": [
                {"name": "Sumatriptan", "dose": "50mg", "route": "Oral", "duration": "As needed", "instructions": "At onset of headache, maximum 2 doses in 24 hours"},
                {"name": "Propranolol", "dose": "20mg", "route": "Oral", "duration": "42 days", "instructions": "Twice daily"},
            ],
            "investigations": [],
            "notes": "Maintain a headache diary. Keep regular sleep hours. Avoid skipping meals.",
        },
    },
    {
        "transcript": [
            ("doctor", "What has been troubling you?"),
            ("patient", "I have burning in my upper stomach, especially at night and when I lie down."),
            ("doctor", "How long has this been going on, and does anything relieve it?"),
            ("patient", "About three weeks. Antacids help for a short while, then it comes back."),
            ("doctor", "Any vomiting, black stools, or difficulty swallowing?"),
            ("patient", "No vomiting or black stools. But I do get a sour taste in my mouth."),
            ("doctor", "Abdomen is soft with mild epigastric tenderness. No guarding or organ enlargement."),
            ("doctor", "This is gastro-oesophageal reflux disease with associated gastritis."),
            ("doctor", "Take Pantoprazole 40 mg before breakfast for 4 weeks, and Sucralfate suspension 10 ml at bedtime."),
            ("doctor", "Avoid spicy and fried food, do not lie down within 2 hours of eating, and raise the head end of your bed. Review in 4 weeks."),
        ],
        "summary": {
            "chief_complaint": "Burning epigastric pain for 3 weeks, worse at night and on lying down.",
            "history": "Partial and short-lived relief with antacids. Associated sour regurgitation. No vomiting, melaena or dysphagia reported.",
            "observations": "Abdomen soft with mild epigastric tenderness. No guarding or organomegaly.",
            "diagnosis": "Gastro-oesophageal reflux disease with gastritis.",
            "recommendations": "Pantoprazole 40 mg before breakfast for 4 weeks with Sucralfate suspension 10 ml at bedtime. Advised avoiding spicy and fried food, no recumbency within 2 hours of meals, and head-end elevation of the bed.",
            "follow_up": "Review in 4 weeks; earlier if black stools or difficulty swallowing develop.",
            "doctor_notes": "Alarm symptoms explained to the patient in detail.",
            "summary": "Patient presented with three weeks of nocturnal burning epigastric pain and sour regurgitation. Examination showed mild epigastric tenderness. Diagnosed as reflux disease with gastritis and managed medically with lifestyle advice.",
        },
        "prescription": {
            "diagnosis": "Gastro-oesophageal reflux disease with gastritis",
            "medicines": [
                {"name": "Pantoprazole", "dose": "40mg", "route": "Oral", "duration": "28 days", "instructions": "Once daily before breakfast"},
                {"name": "Sucralfate Suspension", "dose": "10ml", "route": "Oral", "duration": "14 days", "instructions": "At bedtime"},
            ],
            "investigations": ["H. pylori Stool Antigen"],
            "notes": "Avoid spicy and fried food. Do not lie down within 2 hours of eating. Elevate head end of bed.",
        },
    },
]


def seed_clinical_demo_content(db: Session) -> None:
    """Idempotent. Safe to run on every startup."""

    # ── 1. Global report templates ──────────────────────────────────────────
    for study_key, study_title, section_titles in REPORT_TEMPLATES:
        exists = db.query(BuilderTemplate).filter(
            BuilderTemplate.study_key == study_key,
            BuilderTemplate.doctor_id.is_(None),
        ).first()
        if not exists:
            db.add(
                BuilderTemplate(
                    doctor_id=None,
                    study_key=study_key,
                    study_title=study_title,
                    sections_schema=_sections(section_titles),
                    is_active=True,
                )
            )
    db.commit()

    doctor_users = db.query(User).filter(User.role == "DOCTOR").order_by(User.id).all()
    patient_users = db.query(User).filter(User.role == "PATIENT").order_by(User.id).all()
    if not doctor_users or not patient_users:
        return

    # ── 2. Appointment book: past history, today, and upcoming ──────────────
    now = datetime.now(timezone.utc)

    # (day_offset, hour, minute, status, type) — deterministic so reseeding is idempotent.
    today_slots = [
        (0, 9, 30, "confirmed", "video"),
        (0, 11, 0, "confirmed", "in_person"),
        (0, 12, 30, "pending", "video"),
        (0, 15, 0, "completed", "in_person"),
        (0, 16, 30, "confirmed", "video"),
    ]

    past_slots = [
        (-1, 10, 0, "completed", "video"),
        (-2, 14, 30, "completed", "in_person"),
        (-3, 9, 0, "completed", "video"),
        (-4, 16, 0, "cancelled", "video"),
        (-6, 11, 30, "completed", "in_person"),
        (-8, 15, 30, "completed", "video"),
        (-10, 10, 30, "completed", "in_person"),
        (-13, 12, 0, "cancelled", "in_person"),
        (-15, 9, 30, "completed", "video"),
        (-18, 14, 0, "completed", "in_person"),
        (-21, 16, 30, "completed", "video"),
    ]

    upcoming_slots = [
        (1, 9, 0, "confirmed", "video"),
        (1, 14, 0, "pending", "in_person"),
        (2, 10, 30, "confirmed", "in_person"),
        (3, 11, 30, "pending", "video"),
        (4, 15, 0, "confirmed", "video"),
        (6, 9, 30, "confirmed", "in_person"),
        (8, 13, 0, "pending", "video"),
        (11, 16, 0, "confirmed", "video"),
        (14, 10, 0, "confirmed", "in_person"),
    ]

    all_slots = today_slots + past_slots + upcoming_slots

    for d_index, doctor_user in enumerate(doctor_users):
        for s_index, (day_offset, hour, minute, status, ctype) in enumerate(all_slots):
            slot_at = (now + timedelta(days=day_offset)).replace(
                hour=hour, minute=minute, second=0, microsecond=0
            )
            patient_user = patient_users[(d_index * 7 + s_index) % len(patient_users)]
            reason = VISIT_REASONS[(d_index * 5 + s_index) % len(VISIT_REASONS)]

            exists = db.query(Consultation).filter(
                Consultation.doctor_id == doctor_user.id,
                Consultation.scheduled_at == slot_at,
            ).first()
            if not exists:
                db.add(
                    Consultation(
                        patient_id=patient_user.id,
                        doctor_id=doctor_user.id,
                        scheduled_at=slot_at,
                        status=status,
                        consultation_type=ctype,
                        jitsi_room_id=f"room-{doctor_user.id}-{s_index}",
                        notes=reason,
                    )
                )
    db.commit()

    # ── 3. Clinical content for every consultation that took place ──────────
    # Cancelled visits are excluded — those never happened, so a transcript
    # would be incoherent. Everything else carries a transcript, summary and
    # prescription so a report can be generated from any patient in the demo.
    documented = (
        db.query(Consultation)
        .filter(Consultation.status != "cancelled")
        .order_by(Consultation.id)
        .all()
    )

    for index, consultation in enumerate(documented):
        case = CLINICAL_CASES[index % len(CLINICAL_CASES)]

        has_transcript = db.query(Transcript).filter(
            Transcript.consultation_id == consultation.id
        ).first()
        if not has_transcript:
            for speaker, text in case["transcript"]:
                db.add(
                    Transcript(
                        consultation_id=consultation.id,
                        speaker=speaker,
                        text=text,
                    )
                )

        has_summary = db.query(ConsultationSummary).filter(
            ConsultationSummary.consultation_id == consultation.id
        ).first()
        if not has_summary:
            db.add(
                ConsultationSummary(
                    consultation_id=consultation.id,
                    confidence_score="0.92",
                    source="ai",
                    **case["summary"],
                )
            )

        has_prescription = db.query(Prescription).filter(
            Prescription.consultation_id == consultation.id
        ).first()
        if not has_prescription:
            p = case["prescription"]
            db.add(
                Prescription(
                    consultation_id=consultation.id,
                    doctor_id=consultation.doctor_id,
                    patient_id=consultation.patient_id,
                    diagnosis=p["diagnosis"],
                    medicines=p["medicines"],
                    investigations=p["investigations"],
                    notes=p["notes"],
                    is_ai_draft=True,
                )
            )
    db.commit()

    # ── 4. Notifications ────────────────────────────────────────────────────
    # Per doctor, so every doctor's bell has something in it.
    upcoming = []
    for doctor_user in doctor_users:
        upcoming.extend(
            db.query(Consultation)
            .filter(
                Consultation.doctor_id == doctor_user.id,
                Consultation.status.in_(["confirmed", "pending"]),
            )
            .order_by(Consultation.scheduled_at)
            .limit(4)
            .all()
        )

    for consultation in upcoming:
        exists = db.query(Notification).filter(
            Notification.consultation_id == consultation.id,
            Notification.doctor_id == consultation.doctor_id,
        ).first()
        if exists:
            continue

        patient = db.query(User).filter(User.id == consultation.patient_id).first()
        patient_name = patient.name if patient else "a patient"

        if consultation.status == "pending":
            message = f"New appointment request from {patient_name} awaiting your approval."
            ntype = "appointment_request"
        else:
            message = f"Upcoming consultation with {patient_name}."
            ntype = "appointment_reminder"

        db.add(
            Notification(
                doctor_id=consultation.doctor_id,
                patient_id=consultation.patient_id,
                consultation_id=consultation.id,
                type=ntype,
                message=message,
                scheduled_at=consultation.scheduled_at,
                is_read=False,
            )
        )
    db.commit()

    logger.info("[STARTUP] Clinical demo content seeded")
