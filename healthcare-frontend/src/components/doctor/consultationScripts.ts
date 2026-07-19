/**
 * Scripted consultations for the demo meeting room.
 *
 * `atMs` is the offset at which a turn appears, spread across the 35-second
 * meeting. The text is deliberately clinical and specific — it is fed verbatim
 * to the real AI pipeline, so vague dialogue would produce a vague report.
 */

export interface ScriptTurn {
  speaker: 'doctor' | 'patient';
  text: string;
  atMs: number;
}

export interface ConsultationScript {
  title: string;
  specialty: string;
  turns: ScriptTurn[];
}

export const CONSULTATION_SCRIPTS: ConsultationScript[] = [
  {
    title: 'Cardiology Consultation',
    specialty: 'Cardiology',
    turns: [
      { speaker: 'doctor', atMs: 600, text: 'Good morning. What brings you in today?' },
      { speaker: 'patient', atMs: 3200, text: 'Good morning doctor. I have been having chest tightness and shortness of breath for about four days, especially when I climb stairs.' },
      { speaker: 'doctor', atMs: 7000, text: 'I see. Does the tightness radiate to your arm or jaw at all?' },
      { speaker: 'patient', atMs: 10200, text: 'Sometimes it goes to my left shoulder. And I feel very tired even after resting.' },
      { speaker: 'doctor', atMs: 13500, text: 'Any history of high blood pressure or diabetes in your family?' },
      { speaker: 'patient', atMs: 16400, text: 'My father had high blood pressure. I was told my cholesterol was borderline last year.' },
      { speaker: 'doctor', atMs: 19800, text: 'Let me check your vitals. Your blood pressure is 148 over 92, pulse is 88, and oxygen saturation is 97 percent.' },
      { speaker: 'doctor', atMs: 23500, text: 'This looks like stable angina with underlying hypertension. I want to rule out coronary artery disease.' },
      { speaker: 'doctor', atMs: 26800, text: 'I am starting you on Aspirin 75 mg once daily after breakfast, Atorvastatin 20 mg at night, and Amlodipine 5 mg in the morning.' },
      { speaker: 'doctor', atMs: 30000, text: 'Please get an ECG, a lipid profile, and a treadmill stress test done this week.' },
      { speaker: 'patient', atMs: 32200, text: 'Should I avoid any activity until then?' },
      { speaker: 'doctor', atMs: 33800, text: 'Avoid heavy exertion, reduce salt intake, and come back in 7 days with the reports, or immediately if the chest pain lasts more than 15 minutes.' },
    ],
  },
  {
    title: 'General Consultation',
    specialty: 'General Medicine',
    turns: [
      { speaker: 'doctor', atMs: 600, text: 'Hello, please tell me what has been troubling you.' },
      { speaker: 'patient', atMs: 3000, text: 'Doctor, I have had a fever and body ache since three days, and a dry cough that gets worse at night.' },
      { speaker: 'doctor', atMs: 6800, text: 'Have you measured your temperature at home?' },
      { speaker: 'patient', atMs: 9500, text: 'Yes, it went up to 101 degrees Fahrenheit yesterday evening. I also have a sore throat.' },
      { speaker: 'doctor', atMs: 13000, text: 'Any breathing difficulty, chest pain, or loss of smell?' },
      { speaker: 'patient', atMs: 15800, text: 'No breathing problem. Just weakness and no appetite. I have not taken any medicine except paracetamol once.' },
      { speaker: 'doctor', atMs: 19500, text: 'Your throat is mildly inflamed and your temperature is 100.4 Fahrenheit right now. Chest is clear on auscultation.' },
      { speaker: 'doctor', atMs: 23200, text: 'This is a viral upper respiratory tract infection. There is no sign of bacterial involvement, so antibiotics are not needed.' },
      { speaker: 'doctor', atMs: 26800, text: 'Take Paracetamol 650 mg three times a day after food for 5 days, and Cetirizine 10 mg at night for the cough.' },
      { speaker: 'doctor', atMs: 30000, text: 'Get a complete blood count and a dengue NS1 test done if the fever continues beyond 48 hours.' },
      { speaker: 'patient', atMs: 32300, text: 'How much rest should I take?' },
      { speaker: 'doctor', atMs: 33900, text: 'Rest for 3 days, drink plenty of warm fluids, and review after 5 days if the fever persists or breathing becomes difficult.' },
    ],
  },
  {
    title: 'Diabetes Follow-Up',
    specialty: 'Endocrinology',
    turns: [
      { speaker: 'doctor', atMs: 600, text: 'Good afternoon. This is your three month diabetes review. How have you been managing?' },
      { speaker: 'patient', atMs: 3400, text: 'Mostly fine doctor, but my sugar readings have been higher in the mornings, around 160 to 175.' },
      { speaker: 'doctor', atMs: 7200, text: 'Are you taking Metformin regularly, and at what dose?' },
      { speaker: 'patient', atMs: 10000, text: 'Yes, 500 mg twice daily. But I have been skipping my evening walk because of knee pain.' },
      { speaker: 'doctor', atMs: 13600, text: 'Have you had any episodes of dizziness, excessive thirst, or frequent urination?' },
      { speaker: 'patient', atMs: 16500, text: 'Some increased thirst in the last few weeks. And my feet feel slightly numb at night.' },
      { speaker: 'doctor', atMs: 20000, text: 'Your HbA1c has come back at 8.2 percent, up from 7.4 percent last quarter. Blood pressure is 138 over 86.' },
      { speaker: 'doctor', atMs: 23600, text: 'This is uncontrolled type 2 diabetes with early signs of peripheral neuropathy. We need to step up treatment.' },
      { speaker: 'doctor', atMs: 27000, text: 'I am increasing Metformin to 1000 mg twice daily and adding Glimepiride 1 mg before breakfast. Also Methylcobalamin 1500 mcg daily for the numbness.' },
      { speaker: 'doctor', atMs: 30200, text: 'Please get a fasting blood sugar, HbA1c, and a kidney function test in 6 weeks.' },
      { speaker: 'patient', atMs: 32400, text: 'What about my diet?' },
      { speaker: 'doctor', atMs: 33900, text: 'Cut down refined carbohydrates and sugary drinks, walk 30 minutes daily as tolerated, and review in 6 weeks with your reports.' },
    ],
  },
];
