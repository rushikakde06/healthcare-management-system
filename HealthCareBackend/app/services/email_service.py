import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from app.core.config import settings

logger = logging.getLogger(__name__)


def send_doctor_welcome_email(
    doctor_email: str,
    doctor_name: str,
    password: str
) -> bool:
    try:
        subject = f"Welcome to {settings.MAIL_FROM_NAME} — Your Login Credentials"

        html_body = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: Arial, sans-serif; background: #f4f6f9; margin: 0; padding: 0; }}
                .container {{ max-width: 600px; margin: 30px auto; background: white;
                              border-radius: 10px; overflow: hidden;
                              box-shadow: 0 2px 10px rgba(0,0,0,0.1); }}
                .header {{ background: #1a5276; padding: 30px; text-align: center; }}
                .header h1 {{ color: white; margin: 0; font-size: 28px; }}
                .header p {{ color: #aed6f1; margin: 5px 0 0; font-size: 14px; }}
                .body {{ padding: 30px; }}
                .credentials {{ background: #eaf0fb; border-left: 4px solid #1a5276;
                                border-radius: 6px; padding: 20px; margin: 20px 0; }}
                .credentials p {{ margin: 8px 0; font-size: 15px; color: #2c3e50; }}
                .credentials b {{ color: #1a5276; }}
                .password {{ font-size: 20px; font-weight: bold;
                             color: #1a5276; letter-spacing: 2px; }}
                .warning {{ background: #fef9e7; border: 1px solid #f39c12;
                            border-radius: 6px; padding: 12px 16px; margin: 20px 0;
                            font-size: 13px; color: #7d6608; }}
                .footer {{ background: #f4f6f9; padding: 20px; text-align: center;
                           font-size: 12px; color: #95a5a6; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>{settings.MAIL_FROM_NAME}</h1>
                    <p>Telemedicine Platform</p>
                </div>
                <div class="body">
                    <p style="font-size: 18px; color: #2c3e50;">Dear {doctor_name},</p>
                    <p>Welcome to <b>{settings.MAIL_FROM_NAME}</b>!
                    Your doctor account has been created successfully.</p>

                    <div class="credentials">
                        <p>📧 <b>Email:</b> {doctor_email}</p>
                        <p>🔑 <b>Password:</b>
                            <span class="password">{password}</span>
                        </p>
                    </div>

                    <div class="warning">
                        ⚠️ <b>Important:</b> Please change your password
                        after your first login for security.
                    </div>
                </div>
                <div class="footer">
                    <p>© 2026 {settings.MAIL_FROM_NAME} | All rights reserved</p>
                    <p>This is an automated email — please do not reply.</p>
                </div>
            </div>
        </body>
        </html>
        """

        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{settings.MAIL_FROM_NAME} <{settings.MAIL_FROM}>"
        msg["To"] = doctor_email
        msg.attach(MIMEText(html_body, "html"))

        # ← PORT 587 + STARTTLS
        with smtplib.SMTP("smtp.gmail.com", 587) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
            server.sendmail(settings.MAIL_FROM, doctor_email, msg.as_string())

        logger.info(f"[EMAIL] Welcome email sent → {doctor_email}")
        return True

    except smtplib.SMTPAuthenticationError as e:
        logger.error(f"[EMAIL] Auth failed — check Gmail App Password: {type(e).__name__}")
        return False
    except smtplib.SMTPException as e:
        logger.error(f"[EMAIL] SMTP error: {type(e).__name__}")
        return False
    except Exception as e:
        logger.error(f"[EMAIL] Failed → {doctor_email}: {type(e).__name__}")
        return False


def send_consultation_approved_email(
    patient_email: str,
    patient_name: str,
    doctor_name: str,
    scheduled_at: str,
    meeting_link: str = None,
    consultation_type: str = "video",
    notes: str = None
) -> bool:
    """
    Send consultation approval email to the patient.
    - video     → shows Doctor, Date/Time, Notes, Meeting Link, Join button
    - in_person → shows Doctor, Date/Time, Notes only (no meeting section)
    """
    try:
        subject = f"Consultation Approved — {settings.MAIL_FROM_NAME}"

        # ── Build conditional sections ────────────────────────────────────────
        notes_section = f"<p>📝 <b>Notes:</b> {notes}</p>" if notes else ""

        if consultation_type == "video" and meeting_link:
            meeting_section = f"""
                        <p>🔗 <b>Meeting Link:</b>
                            <a href="{meeting_link}">{meeting_link}</a>
                        </p>"""
            join_button = f"""
                    <center>
                        <a href="{meeting_link}" class="meeting-btn">
                            🎥 Join Meeting
                        </a>
                    </center>"""
            reminder = """
                    <div class="warning">
                        ⚠️ <b>Reminder:</b> Please join the meeting
                        5 minutes before your scheduled time.
                        Keep your meeting link safe and do not share it.
                    </div>"""
        else:
            meeting_section = ""
            join_button = ""
            reminder = """
                    <div class="info-box">
                        🏥 <b>Please visit the clinic</b> at your scheduled time.
                        Carry any relevant medical records or prescriptions.
                    </div>"""

        html_body = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: Arial, sans-serif; background: #f4f6f9;
                        margin: 0; padding: 0; }}
                .container {{ max-width: 600px; margin: 30px auto;
                              background: white; border-radius: 10px;
                              overflow: hidden;
                              box-shadow: 0 2px 10px rgba(0,0,0,0.1); }}
                .header {{ background: #1a5276; padding: 30px; text-align: center; }}
                .header h1 {{ color: white; margin: 0; font-size: 28px; }}
                .header p {{ color: #aed6f1; margin: 5px 0 0; font-size: 14px; }}
                .body {{ padding: 30px; }}
                .greeting {{ font-size: 18px; color: #2c3e50; margin-bottom: 15px; }}
                .approved-badge {{
                    background: #d5f5e3; border: 1px solid #27ae60;
                    border-radius: 6px; padding: 10px 16px;
                    color: #1e8449; font-weight: bold;
                    font-size: 15px; margin-bottom: 20px; display: inline-block;
                }}
                .details {{ background: #eaf0fb; border-left: 4px solid #1a5276;
                            border-radius: 6px; padding: 20px; margin: 20px 0; }}
                .details p {{ margin: 10px 0; font-size: 15px; color: #2c3e50; }}
                .details b {{ color: #1a5276; }}
                .meeting-btn {{
                    display: inline-block; background: #28a745;
                    color: #ffffff !important; padding: 14px 35px;
                    border-radius: 8px; text-decoration: none;
                    font-size: 16px; font-weight: bold; margin: 20px 0;
                }}
                .warning {{ background: #fef9e7; border: 1px solid #f39c12;
                            border-radius: 6px; padding: 12px 16px;
                            margin: 20px 0; font-size: 13px; color: #7d6608; }}
                .info-box {{ background: #eaf4fb; border: 1px solid #2e86c1;
                             border-radius: 6px; padding: 12px 16px;
                             margin: 20px 0; font-size: 13px; color: #1a5276; }}
                .footer {{ background: #f4f6f9; padding: 20px;
                           text-align: center; font-size: 12px; color: #95a5a6; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>{settings.MAIL_FROM_NAME}</h1>
                    <p>Telemedicine Platform</p>
                </div>
                <div class="body">
                    <p class="greeting">Dear {patient_name},</p>
                    <div class="approved-badge">✅ Your consultation has been approved!</div>
                    <p>Great news! Your consultation request has been approved.
                    Here are your appointment details:</p>
                    <div class="details">
                        <p>👨‍⚕️ <b>Doctor:</b> {doctor_name}</p>
                        <p>📅 <b>Date &amp; Time:</b> {scheduled_at}</p>
                        {notes_section}
                        {meeting_section}
                    </div>
                    {join_button}
                    {reminder}
                    <p style="color: #7f8c8d; font-size: 13px;">
                        If you need to reschedule, please contact us through the app.
                    </p>
                </div>
                <div class="footer">
                    <p>© 2026 {settings.MAIL_FROM_NAME} | All rights reserved</p>
                    <p>This is an automated email — please do not reply.</p>
                </div>
            </div>
        </body>
        </html>
        """

        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"]    = f"{settings.MAIL_FROM_NAME} <{settings.MAIL_FROM}>"
        msg["To"]      = patient_email

        msg.attach(MIMEText(html_body, "html"))

        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
            server.sendmail(
                settings.MAIL_FROM,
                patient_email,
                msg.as_string()
            )

        logger.info(f"[EMAIL] Approval email sent → {patient_email}")
        return True

    except Exception as e:
        logger.error(f"[EMAIL] Approval email failed → {patient_email}: {type(e).__name__}")
        return False