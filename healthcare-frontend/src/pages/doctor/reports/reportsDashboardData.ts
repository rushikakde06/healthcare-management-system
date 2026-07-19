export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: string;
  mrn: string;
  dob: string;
}

export interface ReportTemplate {
  id: string;
  name: string;
  description: string;
  specialty: string;
  sections: string[];
}

export interface DraftReport {
  id: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  patientMRN: string;
  templateId: string;
  title: string;
  status: 'Draft' | 'AI Draft';
  dateCreated: string;
  lastModified: string;
  clinicalNotes: string; // Source notes/dictation used by AI
  sections: Record<string, string>; // Section name -> Content
}

export interface FinalizedReport {
  id: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  patientMRN: string;
  title: string;
  dateFinalized: string;
  signedBy: string;
  sections: Record<string, string>;
  signatureCode: string;
}

// Initial Mock Patients
const INITIAL_PATIENTS: Patient[] = [
  { id: 'pat_1', name: 'James Carter', age: 45, gender: 'Male', mrn: 'MRN-8392-A', dob: '1981-04-12' },
  { id: 'pat_2', name: 'Eleanor Vance', age: 29, gender: 'Female', mrn: 'MRN-2018-C', dob: '1997-09-23' },
  { id: 'pat_3', name: 'Marcus Aurelius', age: 62, gender: 'Male', mrn: 'MRN-1102-M', dob: '1964-07-04' },
  { id: 'pat_4', name: 'Sophia Chen', age: 34, gender: 'Female', mrn: 'MRN-7734-S', dob: '1992-11-30' },
];

// Initial Mock Templates
const INITIAL_TEMPLATES: ReportTemplate[] = [
  {
    id: 'temp_cardio',
    name: 'Cardiology Consultation',
    description: 'Standard clinical template for cardiology evaluations, chest pain, and cardiac follow-ups.',
    specialty: 'Cardiology',
    sections: [
      'Chief Complaint',
      'History of Present Illness',
      'Past Cardiovascular History',
      'Physical Examination (Vitals & Cardiac)',
      'Electrocardiogram (ECG) Findings',
      'Clinical Impression / Diagnosis',
      'Treatment Plan & Recommendations'
    ]
  },
  {
    id: 'temp_soap',
    name: 'General SOAP Note',
    description: 'Universal Subjective, Objective, Assessment, and Plan template for general medicine outpatient visits.',
    specialty: 'General Medicine',
    sections: [
      'Subjective Findings',
      'Objective Measurements (Physical Exam & Labs)',
      'Assessment (Diagnostic Hypothesis)',
      'Plan (Medications, Referrals, Follow-up)'
    ]
  },
  {
    id: 'temp_neuro',
    name: 'Neurological Evaluation',
    description: 'Comprehensive neurological examination report covering cranial nerves, motor, sensory, and mental status.',
    specialty: 'Neurology',
    sections: [
      'Presenting Complaint & History',
      'Mental Status & Cranial Nerves',
      'Motor System & Reflexes',
      'Sensory System & Coordination',
      'Diagnostic Impressions',
      'Neurological Management Plan'
    ]
  }
];

// Initial Mock Draft Reports
const INITIAL_DRAFTS: DraftReport[] = [
  {
    id: 'draft_1',
    patientId: 'pat_1',
    patientName: 'James Carter',
    patientAge: 45,
    patientGender: 'Male',
    patientMRN: 'MRN-8392-A',
    templateId: 'temp_cardio',
    title: 'Cardiology Consult - James Carter',
    status: 'AI Draft',
    dateCreated: '2026-06-05T14:30:00Z',
    lastModified: '2026-06-06T10:15:00Z',
    clinicalNotes: 'Pt presents with intermittent chest discomfort for 3 days. Starts after mild activity, goes away with rest. No radiation to jaw or arm. Past history of hypertension and high cholesterol. Occasional smoker. Vitals stable, ECG shows normal sinus rhythm with no acute ST-T changes.',
    sections: {
      'Chief Complaint': 'Intermittent chest discomfort for three days.',
      'History of Present Illness': 'The patient is a 45-year-old male who reports episodes of chest pressure occurring over the past 3 days, primarily precipitated by mild physical activity (e.g., climbing stairs) and resolving within 5-10 minutes of rest. The patient describes the discomfort as a dull squeezing sensation, rated 4/10. There is no radiation to the left arm, neck, or jaw. No associated diaphoresis, shortness of breath, or nausea reported.',
      'Past Cardiovascular History': 'History of essential hypertension (well-controlled on Lisinopril 10mg daily) and hyperlipidemia (on Atorvastatin 20mg daily). Family history is significant for coronary artery disease in his father (who had an MI at age 52). Active social history includes smoking 5 cigarettes daily.',
      'Physical Examination (Vitals & Cardiac)': 'Vitals: BP 132/84 mmHg, HR 72 bpm, RR 14/min, SpO2 98% on room air.\nGen: Alert, oriented, in no acute distress.\nCardiovascular: RRR, normal S1 and S2. No murmurs, rubs, or gallops. Normal carotid upstroke, no JVD. Extremities are warm, well-perfused, with no pedal edema.',
      'Electrocardiogram (ECG) Findings': 'ECG reveals normal sinus rhythm at 74 bpm. Normal axis. No evidence of acute ST-segment elevations, depressions, or T-wave inversions. Compared to previous tracing from 6 months ago, ECG is unchanged.',
      'Clinical Impression / Diagnosis': '1. Chest pain - suspect atypical angina pectoris. Given the exertional nature and significant cardiovascular risk factors (smoking, hyperlipidemia, family history), coronary artery disease must be ruled out.\n2. Essential hypertension - stable.',
      'Treatment Plan & Recommendations': '1. Schedule outpatient Exercise Stress Echocardiogram within the next 7-10 days.\n2. Prescribe Nitroglycerin 0.4mg sublingual tablets PRN for chest discomfort; patient instructed on usage and warning signs to visit the Emergency Department.\n3. Reinforce smoking cessation counseling and lipid control.\n4. Return to clinic immediately if pain becomes worsening, radiates, or is associated with dyspnea.'
    }
  },
  {
    id: 'draft_2',
    patientId: 'pat_2',
    patientName: 'Eleanor Vance',
    patientAge: 29,
    patientGender: 'Female',
    patientMRN: 'MRN-2018-C',
    templateId: 'temp_soap',
    title: 'SOAP Note - Eleanor Vance (Follow-up)',
    status: 'Draft',
    dateCreated: '2026-06-06T09:00:00Z',
    lastModified: '2026-06-06T09:30:00Z',
    clinicalNotes: 'Routine follow-up for chronic asthma. Patient reports good compliance with Symbicort. Minimal rescue inhaler use (less than once per week). No nighttime awakenings. Triggered occasionally by cold air.',
    sections: {
      'Subjective Findings': 'Patient here for routine asthma evaluation. Reports excellent control on budesonide/formoterol (Symbicort) 160/4.5 mcg, 2 puffs BID. Uses Albuterol rescue inhaler less than once a week, mostly during exercise or in cold weather. Denies nocturnal cough, wheezing, or visits to urgent care.',
      'Objective Measurements (Physical Exam & Labs)': 'BP 118/76 mmHg, HR 68 bpm, SpO2 99% on room air. Lungs are clear to auscultation bilaterally, with good air entry and no wheezes, rales, or rhonchi. Peak flow today is 420 L/min (approx. 95% of personal best).',
      'Assessment (Diagnostic Hypothesis)': 'Mild persistent asthma, currently well-controlled on maintenance combination ICS-LABA therapy.',
      'Plan (Medications, Referrals, Follow-up)': '1. Continue Symbicort 160/4.5 mcg, 2 puffs BID.\n2. Continue Albuterol HFA 90 mcg, 1-2 puffs q4-6h PRN for wheezing/exercise pre-treatment.\n3. Re-emphasized asthma action plan.\n4. Follow up in 6 months or sooner if symptoms flare.'
    }
  }
];

// Initial Mock Finalized Reports
const INITIAL_FINALIZED: FinalizedReport[] = [
  {
    id: 'final_1',
    patientId: 'pat_3',
    patientName: 'Marcus Aurelius',
    patientAge: 62,
    patientGender: 'Male',
    patientMRN: 'MRN-1102-M',
    title: 'Neurological Consultation - Marcus Aurelius',
    dateFinalized: '2026-06-02T16:45:00Z',
    signedBy: 'Dr. Muhammad Irfan',
    signatureCode: 'SIG-MI-77839-20260602',
    sections: {
      'Presenting Complaint & History': '62-year-old male presenting with mild, progressive, resting tremor in the right hand noticed over the last 4 months. Tremor worsens during stress and improves with purposeful movement. Patient also reports minor stiffness in the right shoulder when walking.',
      'Mental Status & Cranial Nerves': 'Mental Status: Normal cognitive function, alert and oriented x3. Speech is fluent, normal volume.\nCranial Nerves: CN II-XII intact. Extraocular movements normal, no nystagmus. Facial symmetry intact.',
      'Motor System & Reflexes': 'Tone: Increased resistance to passive movement (mild cogwheel rigidity) in the right wrist and elbow. Normal tone in left upper extremity and bilateral lower extremities.\nStrength: 5/5 power in all major muscle groups bilaterally.\nReflexes: 2+ symmetric throughout. Plantar reflexes downgoing.',
      'Sensory System & Coordination': 'Sensory: Intact to light touch, pinprick, and vibration bilaterally.\nCoordination: Mild resting tremor of the right hand, which attenuates with action. No dysmetria on finger-to-nose testing. Gait shows reduced right arm swing with slightly slow turn, but normal base and no propulsion/retropulsion.',
      'Diagnostic Impressions': 'Early-stage idiopathic Parkinson\'s disease, asymmetric onset (right-sided involvement).',
      'Neurological Management Plan': '1. Discussed diagnosis, prognosis, and treatment options with patient.\n2. Initiate Rasagiline (Azilect) 1mg PO daily for symptomatic management.\n3. Encourage daily physical activity, balance exercises, and referral to physical therapy for gait preservation.\n4. Schedule follow-up in 3 months to monitor response and evaluate need for dopaminergic therapy.'
    }
  }
];

// Helper to load/save state from local storage so edits stick during demo
const getStorageItem = <T>(key: string, defaultVal: T): T => {
  const item = localStorage.getItem(`pss_reports_${key}`);
  if (!item) return defaultVal;
  try {
    return JSON.parse(item);
  } catch (e) {
    return defaultVal;
  }
};

const setStorageItem = <T>(key: string, val: T): void => {
  localStorage.setItem(`pss_reports_${key}`, JSON.stringify(val));
};

// State wrappers
export const getPatients = (): Patient[] => {
  return getStorageItem<Patient[]>('patients', INITIAL_PATIENTS);
};

export const getTemplates = (): ReportTemplate[] => {
  return getStorageItem<ReportTemplate[]>('templates', INITIAL_TEMPLATES);
};

export const getTemplateById = (id: string): ReportTemplate | undefined => {
  return getTemplates().find(t => t.id === id);
};

export const saveTemplate = (template: ReportTemplate): void => {
  const templates = getTemplates();
  const index = templates.findIndex(t => t.id === template.id);
  if (index >= 0) {
    templates[index] = template;
  } else {
    templates.push(template);
  }
  setStorageItem('templates', templates);
};

export const deleteTemplate = (id: string): void => {
  const templates = getTemplates().filter(t => t.id !== id);
  setStorageItem('templates', templates);
};

export const getDrafts = (): DraftReport[] => {
  return getStorageItem<DraftReport[]>('drafts', INITIAL_DRAFTS);
};

export const getDraftById = (id: string): DraftReport | undefined => {
  return getDrafts().find(d => d.id === id);
};

export const saveDraft = (draft: DraftReport): void => {
  const drafts = getDrafts();
  const index = drafts.findIndex(d => d.id === draft.id);
  if (index >= 0) {
    drafts[index] = draft;
  } else {
    drafts.push(draft);
  }
  setStorageItem('drafts', drafts);
};

export const deleteDraft = (id: string): void => {
  const drafts = getDrafts().filter(d => d.id !== id);
  setStorageItem('drafts', drafts);
};

export const getFinalizedReports = (): FinalizedReport[] => {
  return getStorageItem<FinalizedReport[]>('finalized', INITIAL_FINALIZED);
};

export const getFinalizedReportById = (id: string): FinalizedReport | undefined => {
  return getFinalizedReports().find(r => r.id === id);
};

export const finalizeReport = (draftId: string, updatedSections?: Record<string, string>): FinalizedReport => {
  const drafts = getDrafts();
  const draft = drafts.find(d => d.id === draftId);
  if (!draft) {
    throw new Error('Draft not found');
  }

  // Generate finalized report
  const finalReport: FinalizedReport = {
    id: `final_${Date.now()}`,
    patientId: draft.patientId,
    patientName: draft.patientName,
    patientAge: draft.patientAge,
    patientGender: draft.patientGender,
    patientMRN: draft.patientMRN,
    title: draft.title.replace('Cardiology Consult -', 'Cardiology Report -').replace('SOAP Note -', 'Clinical Report -'),
    dateFinalized: new Date().toISOString(),
    signedBy: 'Dr. Muhammad Irfan',
    signatureCode: `SIG-MI-${Math.floor(10000 + Math.random() * 90000)}-${new Date().toISOString().slice(0,10).replace(/-/g,'')}`,
    sections: updatedSections || draft.sections
  };

  // Add to finalized list
  const finalized = getFinalizedReports();
  finalized.push(finalReport);
  setStorageItem('finalized', finalized);

  // Remove from drafts
  deleteDraft(draftId);

  return finalReport;
};
