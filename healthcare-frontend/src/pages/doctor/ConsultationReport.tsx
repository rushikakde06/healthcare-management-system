import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Printer, Save, Sparkles, Pencil, Check, Loader2,
  Stethoscope, Activity, FileText, Pill, CalendarClock, MessageSquareText,
} from 'lucide-react';
import apiClient from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface Medicine {
  name?: string;
  dose?: string;
  route?: string;
  duration?: string;
  instructions?: string;
}

interface ReportPayload {
  consultation: { id: number; status: string; consultation_type: string; scheduled_at: string | null };
  patient: { name?: string; gender?: string; phone?: string; abha_number?: string; email?: string };
  doctor: { name?: string; specialization?: string; license_number?: string };
  summary: Record<string, string | null> | null;
  prescription: {
    diagnosis?: string;
    medicines?: Medicine[];
    investigations?: string[];
    notes?: string;
    is_ai_draft?: boolean;
  } | null;
  transcript: { speaker: string; text: string }[];
}

/** Editable narrative sections, in the order they appear on the report. */
const SECTIONS: { key: string; title: string; icon: typeof FileText }[] = [
  { key: 'chief_complaint', title: 'Chief Complaint', icon: MessageSquareText },
  { key: 'history', title: 'Medical History', icon: FileText },
  { key: 'observations', title: 'Observations', icon: Activity },
  { key: 'diagnosis', title: 'Diagnosis', icon: Stethoscope },
  { key: 'recommendations', title: 'Recommendations', icon: Check },
  { key: 'follow_up', title: 'Follow-up', icon: CalendarClock },
  { key: 'doctor_notes', title: "Doctor's Notes", icon: Pencil },
];

const formatDate = (value: string | null) => {
  if (!value) return '—';
  const d = new Date(value.replace(/\s+IST$/i, ''));
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const ConsultationReport = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [report, setReport] = useState<ReportPayload | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get<ReportPayload>(`/consultations/${id}/report`);
      setReport(data);
      setFields(
        SECTIONS.reduce<Record<string, string>>((acc, s) => {
          acc[s.key] = (data.summary?.[s.key] as string) ?? '';
          return acc;
        }, {}),
      );
      setError(null);
    } catch (err) {
      setError(
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
          'Could not load this consultation report.',
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.put(`/consultations/${id}/summary`, fields);
      toast({ title: 'Report saved', description: 'Your edits have been recorded.' });
      setEditing(false);
      void load();
    } catch {
      toast({
        title: 'Save failed',
        description: 'Could not save your changes. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const isAiGenerated = report?.summary?.source === 'ai';
  const medicines = useMemo(() => report?.prescription?.medicines ?? [], [report]);

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading consultation report…
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-6 text-center">
        <div>
          <p className="text-lg font-semibold text-foreground">Report unavailable</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <Button variant="outline" className="mt-5" onClick={() => navigate(-1)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Go back
          </Button>
        </div>
      </div>
    );
  }

  const { patient, doctor, consultation, prescription } = report;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:py-8">
      {/* ── Toolbar (hidden when printing) ──────────────────────────── */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="gap-1.5">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {editing ? (
            <>
              <Button variant="outline" size="sm" onClick={() => { setEditing(false); void load(); }}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving} className="gap-1.5">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save changes
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => setEditing(true)} className="gap-1.5">
                <Pencil className="h-4 w-4" />
                Edit report
              </Button>
              <Button size="sm" onClick={() => window.print()} className="gap-1.5">
                <Printer className="h-4 w-4" />
                Print / Export
              </Button>
            </>
          )}
        </div>
      </div>

      {/* ── The report sheet ────────────────────────────────────────── */}
      <article className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none">
        {/* Letterhead */}
        <header className="border-b border-border bg-gradient-to-br from-primary/[0.07] to-transparent px-6 py-6 sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-primary-foreground">
                <Activity className="h-6 w-6" />
              </span>
              <div>
                <p className="text-lg font-semibold tracking-tight text-foreground">Health Portal</p>
                <p className="text-xs text-muted-foreground">Consultation Report</p>
              </div>
            </div>

            <div className="text-right text-xs text-muted-foreground">
              <p>
                Report ID: <span className="font-medium text-foreground">HP-{String(consultation.id).padStart(5, '0')}</span>
              </p>
              <p className="mt-0.5">Date: {formatDate(consultation.scheduled_at)}</p>
              <p className="mt-0.5 capitalize">
                {consultation.consultation_type === 'in_person' ? 'In-person visit' : 'Video consultation'}
              </p>
            </div>
          </div>

          {isAiGenerated && (
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary ring-1 ring-inset ring-primary/20 print:hidden">
              <Sparkles className="h-3.5 w-3.5" />
              AI generated · pending doctor review
            </div>
          )}
          {report.summary?.source === 'edited' && (
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <Check className="h-3.5 w-3.5" />
              Reviewed and edited by {doctor.name ?? 'the doctor'}
            </div>
          )}
        </header>

        {/* Patient / doctor details */}
        <section className="grid gap-px border-b border-border bg-border sm:grid-cols-2">
          <DetailBlock
            title="Patient Details"
            rows={[
              ['Name', patient.name],
              ['Gender', patient.gender],
              ['Phone', patient.phone],
              ['ABHA Number', patient.abha_number],
            ]}
          />
          <DetailBlock
            title="Consulting Doctor"
            rows={[
              ['Name', doctor.name],
              ['Specialization', doctor.specialization],
              ['License No.', doctor.license_number],
              ['Status', consultation.status],
            ]}
          />
        </section>

        {/* Narrative sections */}
        <div className="divide-y divide-border">
          {SECTIONS.map(({ key, title, icon: Icon }) => {
            const value = fields[key];
            if (!editing && !value) return null;

            return (
              <section key={key} className="px-6 py-5 sm:px-8">
                <h3 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <Icon className="h-3.5 w-3.5" />
                  {title}
                </h3>
                {editing ? (
                  <textarea
                    value={value}
                    onChange={(e) => setFields((f) => ({ ...f, [key]: e.target.value }))}
                    rows={key === 'recommendations' || key === 'history' ? 4 : 2}
                    placeholder={`Add ${title.toLowerCase()}…`}
                    className="w-full resize-y rounded-lg border border-input bg-background p-3 text-sm leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                ) : (
                  <p className="text-sm leading-relaxed text-foreground">{value}</p>
                )}
              </section>
            );
          })}

          {/* Prescription */}
          {(medicines.length > 0 || prescription?.investigations?.length) && (
            <section className="px-6 py-5 sm:px-8">
              <h3 className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Pill className="h-3.5 w-3.5" />
                Prescription
              </h3>

              {medicines.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                        <th className="pb-2 pr-3 font-medium">Medicine</th>
                        <th className="pb-2 pr-3 font-medium">Dose</th>
                        <th className="pb-2 pr-3 font-medium">Duration</th>
                        <th className="pb-2 font-medium">Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {medicines.map((m, i) => (
                        <tr key={i}>
                          <td className="py-2.5 pr-3 font-medium text-foreground">{m.name ?? '—'}</td>
                          <td className="py-2.5 pr-3 text-muted-foreground">{m.dose ?? '—'}</td>
                          <td className="py-2.5 pr-3 text-muted-foreground">{m.duration ?? '—'}</td>
                          <td className="py-2.5 text-muted-foreground">{m.instructions ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {!!prescription?.investigations?.length && (
                <div className="mt-4">
                  <p className="mb-1.5 text-xs font-medium text-foreground">Investigations advised</p>
                  <div className="flex flex-wrap gap-1.5">
                    {prescription.investigations.map((inv) => (
                      <span
                        key={inv}
                        className="rounded-md bg-muted px-2.5 py-1 text-xs text-foreground ring-1 ring-inset ring-border"
                      >
                        {inv}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Transcript */}
          {report.transcript.length > 0 && (
            <section className="px-6 py-5 sm:px-8 print:hidden">
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">
                  <MessageSquareText className="h-3.5 w-3.5" />
                  Consultation Transcript ({report.transcript.length} turns)
                  <span className="ml-auto text-xs font-normal normal-case tracking-normal text-primary">
                    Show
                  </span>
                </summary>
                <div className="mt-4 space-y-3 border-l-2 border-border pl-4">
                  {report.transcript.map((t, i) => (
                    <div key={i}>
                      <p
                        className={cn(
                          'text-[11px] font-semibold uppercase tracking-wide',
                          t.speaker === 'doctor' ? 'text-primary' : 'text-indigo-600',
                        )}
                      >
                        {t.speaker === 'doctor' ? doctor.name ?? 'Doctor' : patient.name ?? 'Patient'}
                      </p>
                      <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{t.text}</p>
                    </div>
                  ))}
                </div>
              </details>
            </section>
          )}
        </div>

        {/* Signature */}
        <footer className="flex flex-wrap items-end justify-between gap-6 border-t border-border px-6 py-6 sm:px-8">
          <p className="max-w-sm text-[11px] leading-relaxed text-muted-foreground">
            This report was generated with AI assistance and reviewed by the consulting
            physician. It is a clinical record and not a substitute for emergency care.
          </p>
          <div className="text-right">
            <div className="mb-1 h-10 w-44 border-b border-dashed border-muted-foreground/40" />
            <p className="text-sm font-medium text-foreground">{doctor.name ?? '—'}</p>
            <p className="text-xs text-muted-foreground">{doctor.specialization ?? '—'}</p>
          </div>
        </footer>
      </article>

      <style>{`
        @media print {
          @page { margin: 14mm; }
          body { background: white; }
        }
      `}</style>
    </div>
  );
};

const DetailBlock = ({
  title,
  rows,
}: {
  title: string;
  rows: [string, string | null | undefined][];
}) => (
  <div className="bg-white px-6 py-5 sm:px-8">
    <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {title}
    </h3>
    <dl className="space-y-1.5">
      {rows.map(([label, value]) => (
        <div key={label} className="flex gap-3 text-sm">
          <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
          <dd className="font-medium capitalize text-foreground">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  </div>
);

export default ConsultationReport;
