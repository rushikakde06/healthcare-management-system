import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic, MicOff, Video, VideoOff, PhoneOff, Users, Captions, Sparkles,
  Loader2, CheckCircle2, AlertTriangle, Stethoscope, User as UserIcon,
} from 'lucide-react';
import apiClient from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CONSULTATION_SCRIPTS, type ScriptTurn } from './consultationScripts';

const MEETING_DURATION_MS = 35_000;

interface DemoMeetingRoomProps {
  consultationId: number | string;
  patientName: string;
  doctorName: string;
  /** Fires once the AI pipeline resolves, so the caller can refresh its list. */
  onComplete?: (result: FinalizeResult | null) => void;
  onClose: () => void;
}

interface FinalizeResult {
  success: boolean;
  status: string;
  transcript_turns: number;
  summary?: Record<string, string | null> | null;
  prescription?: { diagnosis?: string; medicines?: unknown[] } | null;
  warnings?: string[];
}

type PipelineStage = 'idle' | 'transcript' | 'summary' | 'prescription' | 'done' | 'error';

const PIPELINE_STEPS: { key: PipelineStage; label: string }[] = [
  { key: 'transcript', label: 'Generating consultation transcript' },
  { key: 'summary', label: 'Creating AI clinical summary' },
  { key: 'prescription', label: 'Drafting prescription' },
  { key: 'done', label: 'Marking consultation completed' },
];

const formatClock = (ms: number) => {
  const total = Math.floor(ms / 1000);
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
};

/**
 * Simulated consultation room.
 *
 * No real video runs here — the conversation is scripted and plays out over 35
 * seconds. What is NOT simulated is the AI: when the meeting ends the transcript
 * is posted to /consultations/{id}/finalize, which runs the real model to produce
 * the clinical summary and prescription draft.
 */
const DemoMeetingRoom = ({
  consultationId,
  patientName,
  doctorName,
  onComplete,
  onClose,
}: DemoMeetingRoomProps) => {
  const [elapsed, setElapsed] = useState(0);
  const [spokenTurns, setSpokenTurns] = useState<ScriptTurn[]>([]);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [stage, setStage] = useState<PipelineStage>('idle');
  const [result, setResult] = useState<FinalizeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const captionScrollRef = useRef<HTMLDivElement>(null);
  const finalizeStartedRef = useRef(false);
  const navigate = useNavigate();

  // Pick a script deterministically so the same appointment always replays the
  // same consultation — judges re-opening a meeting see something consistent.
  const script = useMemo(() => {
    const index = Number(consultationId) % CONSULTATION_SCRIPTS.length;
    return CONSULTATION_SCRIPTS[Math.abs(index) || 0];
  }, [consultationId]);

  const turns = script.turns;
  const turnsRef = useRef(turns);
  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  const activeTurn = spokenTurns[spokenTurns.length - 1];
  const currentSpeaker = activeTurn?.speaker;

  // Callbacks come from inline parent handlers, so their identity changes on every
  // parent render. Holding them in refs keeps the meeting timer effect from being
  // torn down and restarted, which would reset the clock to zero each render.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const runPipeline = useCallback(async () => {
    if (finalizeStartedRef.current) return;
    finalizeStartedRef.current = true;

    setStage('transcript');
    try {
      // Staged labels are cosmetic — the backend runs all of this in one atomic
      // call so a consultation can never be left half-finalized.
      const stageTimers = [
        window.setTimeout(() => setStage('summary'), 900),
        window.setTimeout(() => setStage('prescription'), 2600),
      ];

      const { data } = await apiClient.post<FinalizeResult>(
        `/consultations/${consultationId}/finalize`,
        { turns: turns.map(({ speaker, text }) => ({ speaker, text })) },
      );

      stageTimers.forEach(window.clearTimeout);
      setResult(data);
      setStage('done');
      onCompleteRef.current?.(data);
    } catch (err) {
      const message =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Could not complete the consultation. Please try again.';
      setError(message);
      setStage('error');
      onCompleteRef.current?.(null);
    }
  }, [consultationId, turns]);

  const runPipelineRef = useRef(runPipeline);
  useEffect(() => {
    runPipelineRef.current = runPipeline;
  }, [runPipeline]);

  // Drive the clock, reveal turns on schedule, then finalize.
  // Mount-only: every value it needs is read through a ref, so the interval is
  // created once and the elapsed time is measured from a single fixed origin.
  useEffect(() => {
    const startedAt = Date.now();

    const tick = window.setInterval(() => {
      const now = Date.now() - startedAt;
      setElapsed(Math.min(now, MEETING_DURATION_MS));

      const due = turnsRef.current.filter((t) => t.atMs <= now);
      setSpokenTurns((prev) => (due.length === prev.length ? prev : due));

      if (now >= MEETING_DURATION_MS) {
        window.clearInterval(tick);
        void runPipelineRef.current();
      }
    }, 250);

    return () => window.clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    captionScrollRef.current?.scrollTo({
      top: captionScrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [spokenTurns.length]);

  const isMeetingOver = stage !== 'idle';
  const progressPct = Math.min(100, (elapsed / MEETING_DURATION_MS) * 100);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100">
      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-300 ring-1 ring-inset ring-amber-400/30">
            <Sparkles className="h-3.5 w-3.5" />
            Demo Meeting
          </span>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold leading-tight">{script.title}</p>
            <p className="text-xs text-slate-400">
              {doctorName} · {patientName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
            <Users className="h-4 w-4" />2 participants
          </span>
          <span
            className={cn(
              'rounded-md px-2.5 py-1 font-mono text-sm tabular-nums',
              isMeetingOver ? 'bg-slate-800 text-slate-400' : 'bg-red-500/15 text-red-300',
            )}
          >
            {!isMeetingOver && (
              <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-red-400 align-middle" />
            )}
            {formatClock(elapsed)}
          </span>
        </div>
      </header>

      {/* Meeting progress */}
      <div className="h-0.5 w-full bg-white/5">
        <div
          className="h-full bg-teal-400 transition-[width] duration-300 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* ── Body ────────────────────────────────────────────────────────── */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Video area */}
        <main className="flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-6">
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
            <VideoTile
              name={doctorName}
              role="Doctor"
              icon={<Stethoscope className="h-8 w-8" />}
              accent="teal"
              speaking={currentSpeaker === 'doctor' && !isMeetingOver}
              cameraOn={cameraOn}
              muted={!micOn}
            />
            <VideoTile
              name={patientName}
              role="Patient"
              icon={<UserIcon className="h-8 w-8" />}
              accent="indigo"
              speaking={currentSpeaker === 'patient' && !isMeetingOver}
              cameraOn
            />
          </div>

          {/* Live caption */}
          {captionsOn && activeTurn && !isMeetingOver && (
            <div className="rounded-xl bg-black/50 px-4 py-3 backdrop-blur ring-1 ring-inset ring-white/10">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-300">
                {activeTurn.speaker === 'doctor' ? doctorName : patientName}
              </p>
              <p className="mt-0.5 text-sm leading-relaxed text-slate-100">{activeTurn.text}</p>
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center justify-center gap-3">
            <ControlButton
              active={micOn}
              onClick={() => setMicOn((v) => !v)}
              label={micOn ? 'Mute' : 'Unmute'}
              disabled={isMeetingOver}
            >
              {micOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
            </ControlButton>
            <ControlButton
              active={cameraOn}
              onClick={() => setCameraOn((v) => !v)}
              label={cameraOn ? 'Stop video' : 'Start video'}
              disabled={isMeetingOver}
            >
              {cameraOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
            </ControlButton>
            <ControlButton
              active={captionsOn}
              onClick={() => setCaptionsOn((v) => !v)}
              label="Captions"
              disabled={isMeetingOver}
            >
              <Captions className="h-5 w-5" />
            </ControlButton>
            <button
              type="button"
              onClick={isMeetingOver ? onClose : () => void runPipeline()}
              className="ml-2 inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              <PhoneOff className="h-5 w-5" />
              {isMeetingOver ? 'Close' : 'End Meeting'}
            </button>
          </div>
        </main>

        {/* ── AI Assistant panel ──────────────────────────────────────── */}
        <aside className="flex min-h-0 w-full shrink-0 flex-col border-t border-white/10 bg-slate-900/60 lg:w-[380px] lg:border-l lg:border-t-0">
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-teal-500/15 text-teal-300">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold">AI Assistant</p>
              <p className="text-[11px] text-slate-400">
                {isMeetingOver ? 'Processing consultation' : 'Listening and transcribing'}
              </p>
            </div>
          </div>

          {/* Live transcript */}
          <div ref={captionScrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {spokenTurns.length === 0 && (
              <p className="text-sm text-slate-500">Waiting for the consultation to begin…</p>
            )}
            {spokenTurns.map((turn, i) => (
              <div key={i} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                <p
                  className={cn(
                    'text-[11px] font-semibold uppercase tracking-wide',
                    turn.speaker === 'doctor' ? 'text-teal-300' : 'text-indigo-300',
                  )}
                >
                  {turn.speaker === 'doctor' ? doctorName : patientName}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-slate-300">{turn.text}</p>
              </div>
            ))}
          </div>

          {/* Pipeline status */}
          {isMeetingOver && (
            <div className="space-y-2.5 border-t border-white/10 px-4 py-4">
              {stage === 'error' ? (
                <div className="flex items-start gap-2 rounded-lg bg-red-500/10 p-3 ring-1 ring-inset ring-red-500/25">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <p className="text-xs leading-relaxed text-red-200">{error}</p>
                </div>
              ) : (
                PIPELINE_STEPS.map((step, i) => {
                  const currentIndex = PIPELINE_STEPS.findIndex((s) => s.key === stage);
                  const isDone = stage === 'done' || i < currentIndex;
                  const isActive = i === currentIndex && stage !== 'done';
                  return (
                    <div key={step.key} className="flex items-center gap-2.5 text-xs">
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-400" />
                      ) : isActive ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-teal-400" />
                      ) : (
                        <span className="h-4 w-4 shrink-0 rounded-full border border-slate-600" />
                      )}
                      <span className={isDone || isActive ? 'text-slate-200' : 'text-slate-500'}>
                        {step.label}
                      </span>
                    </div>
                  );
                })
              )}

              {stage === 'done' && result?.summary && (
                <div className="mt-3 space-y-2 rounded-lg bg-teal-500/10 p-3 ring-1 ring-inset ring-teal-500/25">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-300">
                    AI Diagnosis
                  </p>
                  <p className="text-xs leading-relaxed text-slate-200">
                    {result.summary.diagnosis ?? '—'}
                  </p>
                  {!!result.prescription?.medicines?.length && (
                    <p className="text-[11px] text-slate-400">
                      {result.prescription.medicines.length} medicine(s) drafted ·{' '}
                      {result.transcript_turns} transcript turns
                    </p>
                  )}
                </div>
              )}

              {stage === 'done' && (
                <Button
                  onClick={() => {
                    onClose();
                    navigate(`/doctor-portal/consultations/${consultationId}/report`);
                  }}
                  className="mt-2 w-full bg-teal-600 hover:bg-teal-500"
                >
                  Review consultation report
                </Button>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

/* ── Sub-components ──────────────────────────────────────────────────── */

const ControlButton = ({
  children, active, onClick, label, disabled,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
    className={cn(
      'grid h-12 w-12 place-items-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 disabled:opacity-40',
      active ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-red-600/90 text-white hover:bg-red-500',
    )}
  >
    {children}
  </button>
);

const VideoTile = ({
  name, role, icon, accent, speaking, cameraOn, muted,
}: {
  name: string;
  role: string;
  icon: React.ReactNode;
  accent: 'teal' | 'indigo';
  speaking: boolean;
  cameraOn: boolean;
  muted?: boolean;
}) => (
  <div
    className={cn(
      'relative grid min-h-[180px] place-items-center overflow-hidden rounded-2xl bg-slate-900 ring-1 transition',
      speaking ? (accent === 'teal' ? 'ring-2 ring-teal-400' : 'ring-2 ring-indigo-400') : 'ring-white/10',
    )}
  >
    <div
      className={cn(
        'absolute inset-0 opacity-60',
        accent === 'teal'
          ? 'bg-[radial-gradient(circle_at_50%_35%,rgba(20,184,166,0.18),transparent_65%)]'
          : 'bg-[radial-gradient(circle_at_50%_35%,rgba(99,102,241,0.18),transparent_65%)]',
      )}
    />

    {cameraOn ? (
      <div className="relative flex flex-col items-center gap-3">
        <div
          className={cn(
            'grid h-20 w-20 place-items-center rounded-full text-white ring-1 ring-inset ring-white/15',
            accent === 'teal' ? 'bg-teal-600/30' : 'bg-indigo-600/30',
            speaking && 'animate-pulse',
          )}
        >
          {icon}
        </div>
        {speaking && (
          <div className="flex items-end gap-1" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className={cn(
                  'w-1 rounded-full',
                  accent === 'teal' ? 'bg-teal-400' : 'bg-indigo-400',
                )}
                style={{
                  height: `${8 + ((i * 7) % 16)}px`,
                  animation: `pulse 1s ease-in-out ${i * 0.12}s infinite`,
                }}
              />
            ))}
          </div>
        )}
      </div>
    ) : (
      <div className="relative grid h-20 w-20 place-items-center rounded-full bg-slate-800 text-slate-500">
        <VideoOff className="h-7 w-7" />
      </div>
    )}

    <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-black/55 px-2.5 py-1.5 backdrop-blur">
      {muted && <MicOff className="h-3.5 w-3.5 text-red-400" />}
      <span className="text-xs font-medium text-white">{name}</span>
      <span className="text-[10px] uppercase tracking-wide text-slate-400">{role}</span>
    </div>
  </div>
);

export default DemoMeetingRoom;
