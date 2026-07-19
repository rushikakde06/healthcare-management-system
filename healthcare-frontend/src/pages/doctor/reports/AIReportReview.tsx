import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Sparkles,
  Save,
  Eye,
  Download,
  FileCheck,
  AlertCircle,
  ImagePlus,
  Trash2,
  Loader2,
  CheckCircle2,
  X,
  Upload,
  Info,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import apiClient, { API_BASE_URL } from '@/lib/apiClient';

// ─── Types ───────────────────────────────────────────────────────────
interface DraftSection {
  id: string;
  title: string;
  content: string;
  source: string;
}

interface ImageSlot {
  slot_number: number;
  s3_url: string | null;
  uploading: boolean;
}

type ViewPhase = 'edit' | 'preview';

// ─── Component ───────────────────────────────────────────────────────
const AIReportReview: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  // Draft metadata
  const [draftId, setDraftId] = useState<number | null>(null);
  const [studyTitle, setStudyTitle] = useState('');
  const [patientName, setPatientName] = useState('Unknown Patient');
  const [draftStatus, setDraftStatus] = useState('draft');
  const [confidenceScore, setConfidenceScore] = useState<number | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  // Sections (preserving id + title + content)
  const [sections, setSections] = useState<DraftSection[]>([]);

  // Image slots (up to 3 slots)
  const MAX_IMAGE_SLOTS = 3;
  const [imageSlots, setImageSlots] = useState<ImageSlot[]>(
    Array.from({ length: MAX_IMAGE_SLOTS }, (_, i) => ({
      slot_number: i + 1,
      s3_url: null,
      uploading: false,
    }))
  );
  const fileInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Resolve S3 paths to absolute Amazon AWS S3 urls
  const getImageUrl = (url: string | null) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    if (url.startsWith('/healthportal')) {
      return `https://gosol-adi-data-2026.s3.ap-southeast-2.amazonaws.com${url}`;
    }
    return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  // Update both the react state and persistent storage
  const updateDraftStatus = (status: string) => {
    setDraftStatus(status);
    const stored = localStorage.getItem('active_draft_data');
    if (stored) {
      try {
        const data = JSON.parse(stored);
        data.status = status;
        localStorage.setItem('active_draft_data', JSON.stringify(data));
      } catch (e) {
        console.error('Error updating draft status in localStorage:', e);
      }
    }
  };

  // Centralized API error handling
  const handleApiError = (error: any, fallbackMessage: string, toastId?: string) => {
    console.error(fallbackMessage, error);
    const detail = error.response?.data?.detail;
    const message = error.response?.data?.message;
    const errMsg = detail || message || fallbackMessage;

    // Auto-detect if backend says draft is finalized
    if (detail === 'Draft is finalized. Cannot edit.') {
      updateDraftStatus('finalized');
    }

    if (toastId) {
      toast.error(errMsg, { id: toastId });
    } else {
      toast.error(errMsg);
    }
  };

  // UI state
  const [phase, setPhase] = useState<ViewPhase>('edit');
  const [isAiFilling, setIsAiFilling] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [hasSavedOnce, setHasSavedOnce] = useState(false);
  const [hasAiFilled, setHasAiFilled] = useState(false);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  // ─── Initialize from router state ─────────────────────────────────
  useEffect(() => {
    const state = location.state as any;

    // Helper to parse draft data from any source
    const initFromDraftData = (draftData: any, pName?: string) => {
      const resolvedDraftId = draftData.draft_id || (id ? Number(id) : null);
      if (resolvedDraftId) setDraftId(resolvedDraftId);
      setStudyTitle(draftData.study_title || '');
      setDraftStatus(draftData.status || 'draft');
      if (pName) setPatientName(pName);

      if (Array.isArray(draftData.sections)) {
        setSections(
          draftData.sections.map((sec: any) => ({
            id: sec.id,
            title: sec.title,
            content: sec.content || '',
            source: 'template',
          }))
        );
      }
    };

    if (state?.draftData) {
      // Primary: data passed via navigate() state
      initFromDraftData(state.draftData, state.patientName);
    } else {
      // Fallback: try localStorage (covers page refresh)
      const stored = localStorage.getItem('active_draft_data');
      if (stored) {
        try {
          const draftData = JSON.parse(stored);
          initFromDraftData(draftData);
        } catch {
          // If URL has an id param, at least set the draftId so the page renders
          if (id) {
            setDraftId(Number(id));
          } else {
            toast.error('Could not restore draft data.');
            navigate('/doctor-portal/report-generation');
          }
        }
      } else if (id) {
        // Last resort: we have a draftId from URL but no saved data
        setDraftId(Number(id));
      } else {
        toast.error('No draft data found. Please start from the Report Generation tab.');
        navigate('/doctor-portal/report-generation');
      }
    }
  }, [id, navigate, location.state]);

  // ─── Validation Helper ─────────────────────────────────────────────
  const validateContent = (): boolean => {
    const hasAnyContent = sections.some((sec) => sec.content && sec.content.trim() !== '');
    if (!hasAnyContent) {
      toast.error('At least one section must contain text.');
      return false;
    }
    return true;
  };

  // ─── Step 3: AI Auto-Fill ──────────────────────────────────────────
  const handleAiFill = async () => {
    if (!draftId) return;

    setIsAiFilling(true);
    toast.loading('AI is reading the consultation transcript...', { id: 'ai-fill' });

    try {
      const response = await apiClient.post(`/dictation/${draftId}/ai-fill`, {});
      const data = response.data;

      if (Array.isArray(data.sections)) {
        setSections(
          data.sections.map((sec: any) => ({
            id: sec.id,
            title: sec.title,
            content: sec.content || '',
            source: sec.source || 'ai',
          }))
        );
      }

      if (data.confidence_score != null) {
        setConfidenceScore(data.confidence_score);
      }
      if (Array.isArray(data.warnings)) {
        setWarnings(data.warnings);
      }
      if (data.study_title) {
        setStudyTitle(data.study_title);
      }

      setHasAiFilled(true);
      toast.success(
        `AI filled ${data.sections?.length || 0} section(s). Review and edit below.`,
        { id: 'ai-fill' }
      );
    } catch (error: any) {
      handleApiError(error, 'Failed to auto-fill report.', 'ai-fill');
    } finally {
      setIsAiFilling(false);
    }
  };

  // ─── Step 4a: Save Text Edits ─────────────────────────────────────
  const handleSaveDraft = async () => {
    if (!draftId) return;

    if (!validateContent()) return;

    setIsSaving(true);

    try {
      // Build sections_data using section id as key
      const sectionsData: Record<string, string> = {};
      sections.forEach((sec) => {
        sectionsData[sec.id] = sec.content;
      });

      await apiClient.put(`/dictation/${draftId}`, {
        sections_data: sectionsData,
      });

      setHasSavedOnce(true);
      toast.success('Draft saved successfully!');
    } catch (error: any) {
      handleApiError(error, 'Failed to save draft.');
    } finally {
      setIsSaving(false);
    }
  };

  // ─── Step 4b: Upload Image ─────────────────────────────────────────
  const handleImageUpload = async (slotNumber: number, file: File) => {
    if (!draftId) return;
    if (draftStatus === 'finalized') {
      toast.error('Draft is finalized. Cannot upload images.');
      return;
    }

    // Mark slot as uploading
    setImageSlots((prev) =>
      prev.map((s) => (s.slot_number === slotNumber ? { ...s, uploading: true } : s))
    );

    try {
      const formData = new FormData();
      formData.append('slot_number', String(slotNumber));
      formData.append('file', file);

      const response = await apiClient.post(`/dictation/${draftId}/images`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const s3Url = response.data?.s3_url || null;

      setImageSlots((prev) =>
        prev.map((s) =>
          s.slot_number === slotNumber ? { ...s, s3_url: s3Url, uploading: false } : s
        )
      );

      toast.success(`Image uploaded to Slot ${slotNumber}`);
    } catch (error: any) {
      handleApiError(error, 'Failed to upload image.');
      setImageSlots((prev) =>
        prev.map((s) => (s.slot_number === slotNumber ? { ...s, uploading: false } : s))
      );
    }
  };

  // ─── Step 4c: Delete Image ─────────────────────────────────────────
  const handleImageDelete = async (slotNumber: number) => {
    if (!draftId) return;
    if (draftStatus === 'finalized') {
      toast.error('Draft is finalized. Cannot remove images.');
      return;
    }

    try {
      await apiClient.delete(`/dictation/${draftId}/images/${slotNumber}`);

      setImageSlots((prev) =>
        prev.map((s) =>
          s.slot_number === slotNumber ? { ...s, s3_url: null, uploading: false } : s
        )
      );

      toast.success(`Image removed from Slot ${slotNumber}`);
    } catch (error: any) {
      handleApiError(error, 'Failed to remove image.');
    }
  };

  // ─── Step 5: HTML Preview ──────────────────────────────────────────
  const handlePreview = async () => {
    if (!draftId) return;

    setIsPreviewing(true);
    toast.loading('Generating report preview...', { id: 'preview' });

    try {
      const response = await apiClient.post(`/dictation/${draftId}/preview`, {}, {
        transformResponse: [(data: any) => data],
      });

      setPreviewHtml(response.data);
      setPhase('preview');
      toast.success('Preview ready!', { id: 'preview' });
    } catch (error: any) {
      handleApiError(error, 'Failed to generate preview.', 'preview');
    } finally {
      setIsPreviewing(false);
    }
  };

  // ─── Step 6a: Finalize Report (Trigger PDF generation & finalize status) ───
  const handleFinalize = async () => {
    if (!draftId) return;

    if (!validateContent()) return;

    setIsFinalizing(true);
    toast.loading('Finalizing report and generating PDF...', { id: 'finalize' });

    try {
      const response = await apiClient.post(`/dictation/${draftId}/generate-pdf`);
      const url = response.data?.pdf_url;

      if (url) {
        setPdfUrl(url);
        updateDraftStatus('finalized');
        toast.success('Report finalized successfully! You can now download the PDF.', { id: 'finalize' });
      } else {
        throw new Error('No PDF URL returned from server.');
      }
    } catch (error: any) {
      handleApiError(error, 'Failed to finalize report.', 'finalize');
    } finally {
      setIsFinalizing(false);
    }
  };

  // ─── Step 6b: Download PDF ──────────────────────────────────────────
  const handleDownloadPdf = async () => {
    if (!draftId) return;

    setIsDownloading(true);
    toast.loading('Downloading PDF report...', { id: 'pdf' });

    try {
      const response = await apiClient.get(`/dictation/${draftId}/download-pdf`, {
        responseType: 'blob'
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      
      const today = new Date();
      const day = String(today.getDate()).padStart(2, '0');
      const month = String(today.getMonth() + 1).padStart(2, '0');
      
      // Clean patient name to avoid forbidden characters in filename
      const cleanPatientName = patientName.replace(/[/\\?%*:|"<>\s]/g, '_');
      const filename = `${cleanPatientName}_Report${day}_${month}.pdf`;
      
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success('PDF downloaded successfully!', { id: 'pdf' });
    } catch (error: any) {
      handleApiError(error, 'Failed to download PDF report.', 'pdf');
    } finally {
      setIsDownloading(false);
    }
  };

  // ─── Section text change handler ───────────────────────────────────
  const handleSectionChange = (sectionId: string, newContent: string) => {
    if (draftStatus === 'finalized') return;
    setSections((prev) =>
      prev.map((sec) => (sec.id === sectionId ? { ...sec, content: newContent, source: 'manual' } : sec))
    );
  };

  // ─── File input trigger ────────────────────────────────────────────
  const triggerFileInput = (slotIndex: number) => {
    if (draftStatus === 'finalized') return;
    fileInputRefs.current[slotIndex]?.click();
  };

  const onFileSelected = (slotNumber: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageUpload(slotNumber, file);
    }
    // Reset so the same file can be re-selected
    e.target.value = '';
  };

  // ─── Guard ─────────────────────────────────────────────────────────
  if (!draftId) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center space-y-4">
        <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
        <p className="text-sm font-bold text-gray-500">Loading draft...</p>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════
  // PREVIEW PHASE
  // ═══════════════════════════════════════════════════════════════════
  if (phase === 'preview') {
    return (
      <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500 pb-12">
        {/* Back to edit */}
        <button
          onClick={() => setPhase('edit')}
          className="flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors uppercase tracking-widest"
        >
          <ArrowLeft size={14} />
          Back to Editor
        </button>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-3xl font-black text-gray-900 tracking-tight">
              Report <span className="text-[#22C55E]">Preview</span>
            </h2>
            <p className="text-gray-400 font-semibold text-sm">
              Draft #{draftId} • {patientName} • {studyTitle}
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              onClick={() => setPhase('edit')}
              variant="outline"
              className="border-gray-200 hover:bg-gray-50 font-bold px-5 py-5 rounded-xl text-xs"
            >
              <ArrowLeft size={14} className="mr-1.5" />
              Back to Edit
            </Button>
            {draftStatus === 'finalized' ? (
              <Button
                onClick={handleDownloadPdf}
                disabled={isDownloading}
                className="bg-[#22C55E] hover:bg-[#1eb053] text-white font-bold px-6 py-5 rounded-xl text-xs shadow-md hover:shadow-lg transition-all"
              >
                {isDownloading ? (
                  <Loader2 size={14} className="animate-spin mr-1.5" />
                ) : (
                  <Download size={14} className="mr-1.5" />
                )}
                {isDownloading ? 'Downloading...' : 'Download PDF'}
              </Button>
            ) : (
              <Button
                onClick={handleFinalize}
                disabled={isFinalizing}
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-6 py-5 rounded-xl text-xs shadow-md hover:shadow-lg transition-all"
              >
                {isFinalizing ? (
                  <Loader2 size={14} className="animate-spin mr-1.5" />
                ) : (
                  <CheckCircle2 size={14} className="mr-1.5" />
                )}
                {isFinalizing ? 'Finalizing...' : 'Finalize'}
              </Button>
            )}
          </div>
        </div>

        {/* HTML iframe */}
        <div className="bg-white rounded-[28px] border border-gray-100 shadow-sm overflow-hidden">
          <iframe
            srcDoc={previewHtml}
            title="Report Preview"
            className="w-full border-0"
            style={{ minHeight: '80vh' }}
            sandbox="allow-same-origin"
          />
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════
  // EDIT PHASE (default)
  // ═══════════════════════════════════════════════════════════════════
  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500 pb-12">
      {/* Back Button */}
      <button
        onClick={() => navigate('/doctor-portal/report-generation')}
        className="flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors uppercase tracking-widest"
      >
        <ArrowLeft size={14} />
        Back to Report Generation
      </button>

      {/* ─── Header ──────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h2 className="text-3xl font-black text-gray-900 tracking-tight leading-tight">
              Report <span className="text-[#22C55E]">{draftStatus === 'finalized' ? 'Finalized' : 'Editor'}</span>
            </h2>
            <Badge className="border-none font-bold text-[9px] uppercase tracking-wider bg-blue-50 text-blue-700">
              Draft #{draftId}
            </Badge>
            {confidenceScore != null && (
              <Badge className="border-none font-bold text-[9px] uppercase tracking-wider bg-green-50 text-green-700">
                AI Confidence: {Math.round(confidenceScore * 100)}%
              </Badge>
            )}
          </div>
          <p className="text-gray-400 font-semibold text-sm">
            Patient: <span className="text-gray-700 font-bold">{patientName}</span>
            {studyTitle && (
              <>
                {' '}• Template: <span className="text-gray-700 font-bold">{studyTitle}</span>
              </>
            )}
          </p>
        </div>

        {draftStatus === 'finalized' && (
          <Button
            onClick={() => navigate('/doctor-portal/report-generation')}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-5 py-3 rounded-xl text-xs flex items-center gap-2"
          >
            Generate Another Report
          </Button>
        )}
      </div>

      {/* ─── Finalized Status Alert Banner ───────────────────────── */}
      {draftStatus === 'finalized' && (
        <div className="flex gap-2.5 bg-green-50/50 p-4 rounded-2xl border border-green-100/50 text-[11px] text-green-950 font-medium leading-relaxed">
          <CheckCircle2 size={18} className="text-green-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-green-900 block mb-1">Report Finalized</span>
            This report is finalized and signed off. Editing has been disabled. You can download the PDF or click "Generate Another Report" to start a new draft.
          </div>
        </div>
      )}

      {/* ─── Warnings from AI ────────────────────────────────────── */}
      {warnings.length > 0 && (
        <div className="flex gap-2.5 bg-amber-50/50 p-4 rounded-2xl border border-amber-100/50 text-[11px] text-amber-950 font-medium leading-relaxed">
          <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-amber-900 block mb-1">AI Warnings</span>
            <ul className="list-disc list-inside space-y-0.5">
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ─── Workflow Steps Bar ──────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {/* Step 1: AI Fill */}
          <button
            onClick={() => draftStatus !== 'finalized' && handleAiFill()}
            disabled={isAiFilling || draftStatus === 'finalized'}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              hasAiFilled
                ? 'bg-green-50 text-green-700 border border-green-200'
                : draftStatus === 'finalized'
                  ? 'bg-gray-100 text-gray-400 border border-gray-250 cursor-not-allowed'
                  : 'bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100'
            } ${isAiFilling ? 'opacity-70 cursor-wait' : ''}`}
          >
            {isAiFilling ? (
              <Loader2 size={14} className="animate-spin" />
            ) : hasAiFilled ? (
              <CheckCircle2 size={14} />
            ) : (
              <Sparkles size={14} />
            )}
            {isAiFilling ? 'Generating...' : hasAiFilled ? 'AI Filled ✓' : '1. AI Auto-Fill'}
          </button>

          <ChevronRight size={16} className="text-gray-300 hidden sm:block" />

          {/* Step 2: Save */}
          <button
            onClick={handleSaveDraft}
            disabled={isSaving || draftStatus === 'finalized'}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              hasSavedOnce
                ? 'bg-green-50 text-green-700 border border-green-200'
                : draftStatus === 'finalized'
                  ? 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                  : 'bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-100'
            } ${isSaving ? 'opacity-70 cursor-wait' : ''}`}
          >
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : hasSavedOnce ? <CheckCircle2 size={14} /> : <Save size={14} />}
            {isSaving ? 'Saving...' : hasSavedOnce ? 'Saved ✓' : '2. Save Draft'}
          </button>

          <ChevronRight size={16} className="text-gray-300 hidden sm:block" />

          {/* Step 3: Preview */}
          <button
            onClick={handlePreview}
            disabled={isPreviewing}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-100 ${isPreviewing ? 'opacity-70 cursor-wait' : ''}`}
          >
            {isPreviewing ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
            {isPreviewing ? 'Loading...' : '3. Preview Report'}
          </button>

          <ChevronRight size={16} className="text-gray-300 hidden sm:block" />

          {/* Step 4: Finalize or PDF */}
          {draftStatus === 'finalized' ? (
            <button
              onClick={handleDownloadPdf}
              disabled={isDownloading}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all bg-[#22C55E]/10 text-[#22C55E] border border-[#22C55E]/30 hover:bg-[#22C55E]/20 ${isDownloading ? 'opacity-70 cursor-wait' : ''}`}
            >
              {isDownloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              {isDownloading ? 'Downloading...' : '4. Download PDF'}
            </button>
          ) : (
            <button
              onClick={handleFinalize}
              disabled={isFinalizing}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 ${isFinalizing ? 'opacity-70 cursor-wait' : ''}`}
            >
              {isFinalizing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              {isFinalizing ? 'Finalizing...' : '4. Finalize Report'}
            </button>
          )}
        </div>
      </div>

      {/* ─── Main Layout: Two Columns ────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* ─── Left Panel (2/5): Info + Images ───────────────────── */}
        <div className="lg:col-span-2 space-y-6">
          {/* Draft Info Card */}
          <div className="bg-white p-6 rounded-[28px] border border-gray-100 shadow-sm space-y-4">
            <div className="border-b border-gray-50 pb-3 flex items-center gap-2">
              <Info size={18} className="text-gray-400" />
              <h3 className="font-black text-gray-800 text-base">Draft Information</h3>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500 font-semibold">Draft ID</span>
                <span className="text-xs font-bold text-gray-900">#{draftId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500 font-semibold">Patient</span>
                <span className="text-xs font-bold text-gray-900">{patientName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500 font-semibold">Template</span>
                <span className="text-xs font-bold text-gray-900">{studyTitle || '—'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500 font-semibold">Status</span>
                <Badge className="bg-blue-50 text-blue-700 border-none font-bold text-[9px] uppercase">
                  {draftStatus}
                </Badge>
              </div>
              {confidenceScore != null && (
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500 font-semibold">AI Confidence</span>
                  <span className="text-xs font-bold text-green-700">{Math.round(confidenceScore * 100)}%</span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500 font-semibold">Sections</span>
                <span className="text-xs font-bold text-gray-900">{sections.length}</span>
              </div>
            </div>

            {/* Workflow Guide */}
            {/* <div className="flex gap-2.5 bg-purple-50/30 p-4 rounded-2xl border border-purple-100/30 text-[11px] text-purple-950 font-medium leading-relaxed">
              <AlertCircle size={16} className="text-purple-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-purple-900 block mb-1">Workflow steps</span>
                <ol className="list-decimal list-inside space-y-1 text-gray-600">
                  <li><strong>Dictation Start:</strong> Report draft initialized (Done).</li>
                  <li><strong>AI Fill:</strong> Click <em>AI Auto-Fill</em> to populate template sections using GPT-4o.</li>
                  <li><strong>Image Upload:</strong> Upload up to 3 medical images globally in the left panel (not per section).</li>
                  <li><strong>Preview:</strong> Preview the HTML report rendering layout.</li>
                  <li><strong>Generate PDF:</strong> Click <em>Download PDF</em> to generate final PDF.</li>
                  <li><strong>Download PDF:</strong> Secure pre-signed link triggers files download automatically.</li>
                </ol>
              </div>
            </div> */}
          </div>

          {/* Medical Images Card */}
          <div className="bg-white p-6 rounded-[28px] border border-gray-100 shadow-sm space-y-4">
            <div className="border-b border-gray-50 pb-3 flex items-center gap-2">
              <ImagePlus size={18} className="text-gray-400" />
              <h3 className="font-black text-gray-800 text-base">Medical Images</h3>
              <span className="text-[10px] text-gray-400 font-bold uppercase ml-auto">Optional</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {imageSlots.map((slot, idx) => (
                <div key={slot.slot_number} className="relative group">
                  {/* Hidden file input */}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/jpg"
                    disabled={draftStatus === 'finalized'}
                    ref={(el) => { fileInputRefs.current[idx] = el; }}
                    onChange={(e) => onFileSelected(slot.slot_number, e)}
                    className="hidden"
                  />

                  {slot.uploading ? (
                    // Uploading state
                    <div className="aspect-square bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center">
                      <Loader2 size={20} className="animate-spin text-blue-500 mb-1" />
                      <span className="text-[10px] text-gray-400 font-bold">Uploading...</span>
                    </div>
                  ) : slot.s3_url ? (
                    // Image uploaded
                    <div className="aspect-square bg-gray-50 rounded-2xl border border-gray-200 overflow-hidden relative">
                      <img
                        src={getImageUrl(slot.s3_url)}
                        alt={`Slot ${slot.slot_number}`}
                        className="w-full h-full object-cover"
                      />
                      {draftStatus !== 'finalized' && (
                        <button
                          onClick={() => handleImageDelete(slot.slot_number)}
                          className="absolute top-2 right-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/50 to-transparent p-2">
                        <span className="text-[9px] text-white font-bold">Slot {slot.slot_number}</span>
                      </div>
                    </div>
                  ) : (
                    // Empty slot
                    <button
                      onClick={() => triggerFileInput(idx)}
                      disabled={draftStatus === 'finalized'}
                      className={`aspect-square w-full bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center transition-all ${
                        draftStatus === 'finalized'
                          ? 'opacity-50 cursor-not-allowed border-gray-200'
                          : 'hover:border-blue-400 hover:bg-blue-50/30 cursor-pointer'
                      }`}
                    >
                      <Upload size={16} className="text-gray-300 mb-1" />
                      <span className="text-[10px] text-gray-400 font-bold">Slot {slot.slot_number}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>

            <p className="text-[10px] text-gray-400 font-medium text-center">
              Upload X-rays, ultrasounds, or other medical images. Images will be included in the final PDF automatically.
            </p>
          </div>
        </div>

        {/* ─── Right Panel (3/5): Editable Sections ──────────────── */}
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-white p-6 rounded-[28px] border border-gray-100 shadow-sm space-y-6">
            <div className="border-b border-gray-50 pb-3 flex items-center justify-between">
              <h3 className="font-black text-gray-800 text-lg">{studyTitle || '—'}</h3>
              <span className="text-[10px] text-gray-400 font-bold uppercase">
                {sections.length} Section{sections.length !== 1 ? 's' : ''} • {draftStatus === 'finalized' ? 'ReadOnly' : 'Editable'}
              </span>
            </div>

            {sections.length === 0 ? (
              <div className="py-12 text-center">
                <Sparkles className="h-10 w-10 text-gray-200 mx-auto mb-3" />
                <p className="text-gray-500 font-bold text-sm mb-1">No sections yet</p>
                <p className="text-gray-400 text-xs">Click "AI Auto-Fill" to generate report content from the consultation transcript.</p>
              </div>
            ) : (
              <div className="space-y-5">
                {sections.map((section) => (
                  <div key={section.id} className="space-y-2 group">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-black text-gray-700 uppercase tracking-wider group-focus-within:text-[#22C55E] transition-colors">
                        {section.title}
                      </label>
                      {section.source === 'ai' && (
                        <Badge className="bg-purple-50 text-purple-600 border-none font-bold text-[8px] uppercase">
                          AI Generated
                        </Badge>
                      )}
                    </div>
                    <textarea
                      rows={4}
                      value={section.content}
                      readOnly={draftStatus === 'finalized'}
                      onChange={(e) => handleSectionChange(section.id, e.target.value)}
                      placeholder={draftStatus === 'finalized' ? 'No data' : `Enter details for ${section.title}...`}
                      className={`w-full px-4 py-3 border border-transparent rounded-2xl focus:outline-none transition-all font-medium text-xs resize-none leading-relaxed focus:ring-2 focus:ring-[#22C55E]/10 ${
                        draftStatus === 'finalized'
                          ? 'bg-gray-105 text-gray-500 cursor-not-allowed'
                          : 'bg-gray-50 hover:bg-gray-100/50 focus:bg-white focus:border-[#22C55E]/50'
                      }`}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Bottom action bar */}
            <div className="pt-6 border-t border-gray-50 flex flex-wrap justify-end gap-3">
              <Button
                onClick={handleAiFill}
                variant="outline"
                disabled={isAiFilling || draftStatus === 'finalized'}
                className="border-purple-200 hover:bg-purple-50/50 text-purple-700 font-bold text-xs rounded-xl py-4 px-5 disabled:opacity-50"
              >
                {isAiFilling ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Sparkles size={14} className="mr-1.5" />}
                {isAiFilling ? 'Generating...' : 'AI Auto-Fill'}
              </Button>
              <Button
                onClick={handleSaveDraft}
                variant="outline"
                disabled={isSaving || draftStatus === 'finalized'}
                className="border-gray-200 hover:bg-gray-50 font-bold text-xs rounded-xl py-4 px-5 disabled:opacity-50"
              >
                {isSaving ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Save size={14} className="mr-1.5" />}
                {isSaving ? 'Saving...' : 'Save Draft'}
              </Button>
              <Button
                onClick={handlePreview}
                disabled={isPreviewing}
                className="bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs rounded-xl py-4 px-5"
              >
                {isPreviewing ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Eye size={14} className="mr-1.5" />}
                {isPreviewing ? 'Loading...' : 'Preview Report'}
              </Button>
              {draftStatus === 'finalized' ? (
                <Button
                  onClick={handleDownloadPdf}
                  disabled={isDownloading}
                  className="bg-[#22C55E] hover:bg-[#1eb053] text-white font-bold text-xs rounded-xl py-4 px-5 shadow-sm"
                >
                  {isDownloading ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Download size={14} className="mr-1.5" />}
                  {isDownloading ? 'Downloading...' : 'Download PDF'}
                </Button>
              ) : (
                <Button
                  onClick={handleFinalize}
                  disabled={isFinalizing}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl py-4 px-5 shadow-sm"
                >
                  {isFinalizing ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <CheckCircle2 size={14} className="mr-1.5" />}
                  {isFinalizing ? 'Finalizing...' : 'Finalize'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIReportReview;
