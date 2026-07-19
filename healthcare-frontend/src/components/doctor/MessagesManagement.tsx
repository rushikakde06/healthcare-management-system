import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  MessageSquare,
  ArrowLeft,
  Phone,
  Video,
  Info,
  MoreVertical,
  Paperclip,
  Smile,
  Send,
  Lock,
  Calendar,
  FileText,
  Pill,
  ClipboardPlus,
  ChevronDown,
  SlidersHorizontal,
  Download,
  Users,
  Clock,
  User,
  Settings,
  AlertCircle,
  Plus
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

// Import avatars and doctor pictures
import p49 from '../../assets/images/49.jpg';
import p50 from '../../assets/images/50.jpg';
import p51 from '../../assets/images/51.jpg';
import p52 from '../../assets/images/52.jpg';
import p53 from '../../assets/images/53.jpg';
import p54 from '../../assets/images/54.jpg';
import p55 from '../../assets/images/55.jpg';
import p56 from '../../assets/images/56.jpg';
import p57 from '../../assets/images/57.jpg';
import p58 from '../../assets/images/58.jpg';
import doctor2Img from '../../assets/images/doctor2.jpg';

/* ---------------- Types ---------------- */

interface Message {
  id: string;
  sender: 'Doctor' | 'Patient' | 'Care Team' | 'System';
  senderName: string;
  text: string;
  time: string;
  status?: 'sent' | 'delivered' | 'read';
}

interface ChatThread {
  id: string;
  name: string;
  avatar?: string;
  isGroup?: boolean;
  isSystem?: boolean;
  isUnread?: boolean;
  unreadCount?: number;
  lastMessageText: string;
  lastMessageTime: string;
  age?: number;
  gender?: string;
  mrn?: string;
  patientStatus?: 'Active Patient' | 'Inactive Patient' | 'N/A';
  messages: Message[];
  attachments?: { name: string; size: string }[];
  firstMessageTime?: string;
  lastMessageTimeFull?: string;
}

const INITIAL_THREADS: ChatThread[] = [
  {
    id: 'thread_emma',
    name: 'Emma Johnson',
    avatar: p49,
    isUnread: true,
    unreadCount: 2,
    lastMessageText: 'Thank you, doctor. I will follow the instructions.',
    lastMessageTime: '10:32 AM',
    age: 32,
    gender: 'Female',
    mrn: 'MRN-2025-0001',
    patientStatus: 'Active Patient',
    firstMessageTime: '16 May 2026, 10:15 AM',
    lastMessageTimeFull: '16 May 2026, 10:32 AM',
    attachments: [
      { name: 'Lab Report - 12 May 2026.pdf', size: '256 KB' },
      { name: 'ECG Report - 10 May 2026.pdf', size: '312 KB' }
    ],
    messages: [
      { id: 'm1', sender: 'Patient', senderName: 'Emma Johnson', text: 'Hello Doctor, I have been experiencing mild chest discomfort since yesterday evening.', time: '10:15 AM' },
      { id: 'm2', sender: 'Doctor', senderName: 'Dr. John Smith', text: "Hello Emma, I'm sorry to hear that. Are you also experiencing shortness of breath or any other symptoms?", time: '10:18 AM', status: 'read' },
      { id: 'm3', sender: 'Patient', senderName: 'Emma Johnson', text: 'Yes, a little shortness of breath and fatigue.', time: '10:20 AM' },
      { id: 'm4', sender: 'Doctor', senderName: 'Dr. John Smith', text: 'Please come to the clinic for an evaluation. Meanwhile, avoid heavy physical activity and take your prescribed medicine.', time: '10:22 AM', status: 'read' },
      { id: 'm5', sender: 'Patient', senderName: 'Emma Johnson', text: 'Sure, I will visit in the morning. Thank you.', time: '10:30 AM' },
      { id: 'm6', sender: 'Doctor', senderName: 'Dr. John Smith', text: "You're welcome. Take care and let me know if symptoms worsen.", time: '10:31 AM', status: 'read' },
      { id: 'm7', sender: 'Patient', senderName: 'Emma Johnson', text: 'Thank you, doctor. I will follow the instructions.', time: '10:32 AM' }
    ]
  },
  {
    id: 'thread_michael',
    name: 'Michael Brown',
    avatar: p50,
    lastMessageText: 'Can I reschedule my appointment for next week?',
    lastMessageTime: 'Yesterday',
    age: 45,
    gender: 'Male',
    mrn: 'MRN-2025-0002',
    patientStatus: 'Active Patient',
    firstMessageTime: '15 May 2026, 02:00 PM',
    lastMessageTimeFull: '15 May 2026, 04:30 PM',
    messages: [
      { id: 'm8', sender: 'Patient', senderName: 'Michael Brown', text: 'Hello doctor, can I reschedule my appointment for next week?', time: '04:30 PM' }
    ]
  },
  {
    id: 'thread_careteam',
    name: 'Care Team Group',
    isGroup: true,
    isUnread: true,
    unreadCount: 4,
    lastMessageText: 'Dr. Sarah Lee: Please review the lab results.',
    lastMessageTime: 'Yesterday',
    firstMessageTime: '15 May 2026, 09:00 AM',
    lastMessageTimeFull: '15 May 2026, 11:15 AM',
    messages: [
      { id: 'm9', sender: 'Care Team', senderName: 'Dr. Sarah Lee', text: 'Please review the lab results for Emma Johnson when you get a chance.', time: '11:15 AM' }
    ]
  },
  {
    id: 'thread_olivia',
    name: 'Olivia Davis',
    avatar: p51,
    isUnread: true,
    unreadCount: 1,
    lastMessageText: 'I have a question about my prescription.',
    lastMessageTime: '12 May',
    age: 28,
    gender: 'Female',
    mrn: 'MRN-2025-0003',
    patientStatus: 'Active Patient',
    firstMessageTime: '12 May 2026, 11:00 AM',
    lastMessageTimeFull: '12 May 2026, 11:20 AM',
    messages: [
      { id: 'm10', sender: 'Patient', senderName: 'Olivia Davis', text: 'Hello doctor, I have a question about my prescription dosage.', time: '11:20 AM' }
    ]
  },
  {
    id: 'thread_system',
    name: 'System Notifications',
    isSystem: true,
    lastMessageText: 'Your appointment with Emma Johnson is confirmed.',
    lastMessageTime: '10 May',
    firstMessageTime: '10 May 2026, 08:00 AM',
    lastMessageTimeFull: '10 May 2026, 08:00 AM',
    messages: [
      { id: 'm11', sender: 'System', senderName: 'Medicare System', text: 'Your appointment with Emma Johnson is confirmed for 16 May 2026 at 09:30 AM.', time: '08:00 AM' }
    ]
  },
  {
    id: 'thread_james',
    name: 'James Wilson',
    avatar: p52,
    lastMessageText: 'Thanks for the consultation.',
    lastMessageTime: '8 May',
    age: 50,
    gender: 'Male',
    mrn: 'MRN-2025-0004',
    patientStatus: 'Active Patient',
    firstMessageTime: '08 May 2026, 03:00 PM',
    lastMessageTimeFull: '08 May 2026, 03:30 PM',
    messages: [
      { id: 'm12', sender: 'Patient', senderName: 'James Wilson', text: 'Thanks for the consultation and prescription notes.', time: '03:30 PM' }
    ]
  },
  {
    id: 'thread_lab_results',
    name: 'Lab Results',
    isSystem: true,
    lastMessageText: 'New lab report is available for Michael Brown.',
    lastMessageTime: '8 May',
    firstMessageTime: '08 May 2026, 09:00 AM',
    lastMessageTimeFull: '08 May 2026, 09:00 AM',
    messages: [
      { id: 'm_lab_1', sender: 'System', senderName: 'Medicare Labs', text: 'New lab report (Lipid Profile) is available for Michael Brown.', time: '09:00 AM' }
    ]
  },
  {
    id: 'thread_reminders',
    name: 'Appointment Reminders',
    isSystem: true,
    lastMessageText: 'Reminder: You have 3 appointments tomorrow.',
    lastMessageTime: '7 May',
    firstMessageTime: '07 May 2026, 06:00 PM',
    lastMessageTimeFull: '07 May 2026, 06:00 PM',
    messages: [
      { id: 'm_rem_1', sender: 'System', senderName: 'Medicare System', text: 'Reminder: You have 3 appointments scheduled for tomorrow, 8 May 2026.', time: '06:00 PM' }
    ]
  }
];

const MessagesManagement: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'Inbox' | 'Sent' | 'Archive'>('Inbox');
  const [threads, setThreads] = useState<ChatThread[]>(INITIAL_THREADS);
  const [selectedThread, setSelectedThread] = useState<ChatThread | null>(INITIAL_THREADS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [typedMessage, setTypedMessage] = useState('');
  
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedThread?.messages]);

  // Mark selected thread as read
  useEffect(() => {
    if (selectedThread && selectedThread.isUnread) {
      setThreads(prev => prev.map(t => {
        if (t.id === selectedThread.id) {
          return { ...t, isUnread: false, unreadCount: 0 };
        }
        return t;
      }));
    }
  }, [selectedThread]);

  /* ---------------- Actions ---------------- */

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedMessage.trim() || !selectedThread) return;

    const newMsg: Message = {
      id: `msg_doc_${Date.now()}`,
      sender: 'Doctor',
      senderName: user?.name || 'Dr. John Smith',
      text: typedMessage.trim(),
      time: format(new Date(), 'hh:mm a'),
      status: 'sent'
    };

    const updatedMessages = [...selectedThread.messages, newMsg];
    
    // Update active thread locally
    setThreads(prev => prev.map(t => {
      if (t.id === selectedThread.id) {
        return {
          ...t,
          lastMessageText: newMsg.text,
          lastMessageTime: newMsg.time,
          lastMessageTimeFull: format(new Date(), 'dd MMM yyyy, hh:mm a'),
          messages: updatedMessages
        };
      }
      return t;
    }));

    // Update selected thread state
    setSelectedThread(prev => prev ? {
      ...prev,
      lastMessageText: newMsg.text,
      lastMessageTime: newMsg.time,
      lastMessageTimeFull: format(new Date(), 'dd MMM yyyy, hh:mm a'),
      messages: updatedMessages
    } : null);

    setTypedMessage('');

    // Simulate patient reply for interactive demo feel
    setTimeout(() => {
      const patientReply: Message = {
        id: `msg_pat_${Date.now()}`,
        sender: selectedThread.isGroup ? 'Care Team' : (selectedThread.isSystem ? 'System' : 'Patient'),
        senderName: selectedThread.name,
        text: `Understood, thank you. I am checking on this.`,
        time: format(new Date(), 'hh:mm a')
      };

      setThreads(prev => prev.map(t => {
        if (t.id === selectedThread.id) {
          return {
            ...t,
            lastMessageText: patientReply.text,
            lastMessageTime: patientReply.time,
            lastMessageTimeFull: format(new Date(), 'dd MMM yyyy, hh:mm a'),
            messages: [...updatedMessages, patientReply]
          };
        }
        return t;
      }));

      // If still viewing the same thread, append
      setSelectedThread(prev => {
        if (prev && prev.id === selectedThread.id) {
          return {
            ...prev,
            lastMessageText: patientReply.text,
            lastMessageTime: patientReply.time,
            lastMessageTimeFull: format(new Date(), 'dd MMM yyyy, hh:mm a'),
            messages: [...updatedMessages, patientReply]
          };
        }
        return prev;
      });

      toast({
        title: 'New Message Received',
        description: `${selectedThread.name}: ${patientReply.text}`,
      });
    }, 2500);
  };

  const handleQuickAction = (action: string) => {
    if (!selectedThread) return;
    if (action === 'Prescription') {
      navigate(`/doctor-portal/prescriptions/create/${selectedThread.id}`);
    } else if (action === 'Schedule') {
      navigate('/doctor-portal/appointments');
    } else {
      toast({
        title: 'Action Triggered',
        description: `Action "${action}" processed successfully for ${selectedThread.name}.`,
      });
    }
  };

  /* ---------------- Filters ---------------- */

  const filteredThreads = useMemo(() => {
    let list = threads;

    // Tab filtering (mock inbox vs sent vs archive)
    if (activeTab === 'Archive') {
      list = [];
    }

    // Search filtering
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      list = list.filter(t => 
        t.name.toLowerCase().includes(q) ||
        t.lastMessageText.toLowerCase().includes(q) ||
        (t.mrn && t.mrn.toLowerCase().includes(q))
      );
    }

    return list;
  }, [threads, activeTab, searchQuery]);

  return (
    <div className="flex flex-col h-full gap-4 max-w-[1700px] mx-auto animate-in fade-in duration-500 text-left overflow-hidden w-full pb-2">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 border-b border-gray-100 pb-2 shrink-0">
        <div>
          <h2 className="text-3xl font-black text-gray-900 tracking-tight">Messages</h2>
          <p className="text-xs text-gray-400 font-semibold mt-0.5">
            Communicate with patients and your care team
          </p>
        </div>

        {/* Global Search & Profile header elements */}
        <div className="flex items-center gap-3.5 ml-auto">
          <div className="relative group w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input 
              type="text" 
              placeholder="Search patient by name or MRN..."
              className="pl-10 pr-8 py-2 bg-gray-50 border border-gray-100 rounded-full w-full focus:outline-none focus:ring-2 focus:ring-blue-600/20 transition-all text-xs font-semibold text-gray-700"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-bold text-gray-450 bg-white border px-1.5 py-0.5 rounded uppercase tracking-wider pointer-events-none">
              ΓîÿK
            </span>
          </div>

          <button className="w-9 h-9 border border-gray-150 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-all shrink-0 relative">
            <Bell size={15} />
            <span className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full text-[8px] font-bold px-1 min-w-[14px] text-center">3</span>
          </button>
          <button className="w-9 h-9 border border-gray-150 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-all shrink-0 relative">
            <MessageSquare size={15} />
            <span className="absolute -top-1 -right-1 bg-blue-600 text-white rounded-full text-[8px] font-bold px-1 min-w-[14px] text-center">5</span>
          </button>

          <div className="h-6 w-px bg-gray-150" />

          {/* Doctor Info Bubble */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-50/60 overflow-hidden border border-blue-100/50">
              <img
                src={doctor2Img}
                alt="Doctor Profile"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h4 className="text-xs font-black text-gray-800 leading-tight">Dr. John Smith</h4>
              <span className="text-[9px] font-bold text-gray-450 block uppercase leading-none mt-0.5">Cardiologist</span>
            </div>
            <ChevronDown size={12} className="text-gray-400 ml-0.5" />
          </div>
        </div>
      </div>

      {/* SUB-HEADER TABS & BUTTONS */}
      <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex gap-6 border-b border-gray-150/70 pb-px">
          {[
            { label: 'Inbox', key: 'Inbox' as const, count: threads.filter(t => t.isUnread).length },
            { label: 'Sent', key: 'Sent' as const },
            { label: 'Archive', key: 'Archive' as const }
          ].map((tb) => {
            const isActive = activeTab === tb.key;
            return (
              <button
                key={tb.key}
                onClick={() => setActiveTab(tb.key)}
                className={`pb-3 text-xs font-black whitespace-nowrap transition-colors relative px-4 flex items-center gap-1.5 ${
                  isActive ? 'text-blue-600 font-extrabold' : 'text-gray-450 hover:text-gray-800'
                }`}
              >
                {tb.label}
                {tb.count !== undefined && tb.count > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] ${isActive ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
                    {tb.count}
                  </span>
                )}
                {isActive && (
                  <div className="absolute bottom-0 left-0 w-full h-0.5 bg-blue-600 rounded-t-full"></div>
                )}
              </button>
            );
          })}
        </div>

        <Button
          onClick={() => toast({ title: 'New Conversation Launched', description: 'Opening direct chat registry...' })}
          className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs px-5 h-10 shadow-sm flex items-center gap-1.5"
        >
          <Plus size={14} />
          New Message
          <ChevronDown size={14} className="opacity-60 ml-0.5" />
        </Button>
      </div>      {/* 3-COLUMN LAYOUTSPLIT CONTAINER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch flex-1 min-h-0 overflow-hidden">
        
        {/* COLUMN 1: THREADS DIRECTORY LIST (lg:col-span-3) */}
        <div className="lg:col-span-3 bg-white rounded-[32px] border border-gray-100 shadow-sm p-5 flex flex-col h-full overflow-hidden text-left">
          <div className="relative group mb-4 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
              <input
                type="text"
                placeholder="Search messages..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-semibold text-gray-700"
              />
            </div>
            <button className="w-10 h-10 border border-gray-100 rounded-full flex items-center justify-center text-gray-450 hover:bg-gray-50 transition-all shrink-0">
              <SlidersHorizontal size={14} />
            </button>
          </div>

          {/* Threads Scroll List */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-3 custom-scrollbar">
            {filteredThreads.length === 0 ? (
              <div className="text-center py-20 text-gray-400 text-xs italic font-semibold">
                No threads found.
              </div>
            ) : (
              filteredThreads.map(t => {
                const isSelected = selectedThread?.id === t.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedThread(t)}
                    className={`rounded-2xl border p-3.5 cursor-pointer transition-all flex flex-col gap-2 ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/10 shadow-sm'
                        : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50/30'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        {t.isGroup ? (
                          <div className="w-8 h-8 rounded-full bg-blue-50/60 border border-blue-100/50 flex items-center justify-center text-blue-600 shrink-0">
                            <Users size={14} />
                          </div>
                        ) : t.isSystem ? (
                          t.id === 'thread_lab_results' ? (
                            <div className="w-8 h-8 rounded-full bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0">
                              <FileText size={14} />
                            </div>
                          ) : t.id === 'thread_reminders' ? (
                            <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                              <Calendar size={14} />
                            </div>
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-purple-50 border border-purple-100/50 flex items-center justify-center text-purple-600 shrink-0">
                              <Bell size={14} />
                            </div>
                          )
                        ) : t.avatar ? (
                          <div className="relative shrink-0">
                            <img
                              src={t.avatar}
                              alt={t.name}
                              className="w-8 h-8 rounded-full object-cover border border-blue-50"
                            />
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-650 font-black text-xs shrink-0">
                            {t.name.charAt(0)}
                          </div>
                        )}
                        <div>
                          <h4 className="text-xs font-black text-gray-800 leading-tight">{t.name}</h4>
                        </div>
                      </div>
                      <span className="text-[8px] font-black text-gray-400">{t.lastMessageTime}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2.5 mt-0.5">
                      <p className="text-[11px] font-semibold text-gray-550 truncate flex-1">
                        {t.lastMessageText}
                      </p>
                      {t.unreadCount !== undefined && t.unreadCount > 0 && (
                        <span className="w-4 h-4 bg-blue-600 text-white rounded-full font-black text-[9px] flex items-center justify-center shrink-0">
                          {t.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t border-gray-100 pt-3 mt-3 flex flex-col items-center gap-2 shrink-0">
            <span className="text-[10px] font-bold text-gray-450 uppercase tracking-wide">
              Showing 1 to {filteredThreads.length} of 24 conversations
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <button type="button" className="w-6 h-6 border border-gray-150 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-50 transition-colors text-xs font-bold">
                &lt;
              </button>
              <button type="button" className="w-6 h-6 bg-blue-50 border border-blue-200 text-blue-600 rounded-lg flex items-center justify-center text-xs font-black">
                1
              </button>
              <button type="button" className="w-6 h-6 border border-gray-150 text-gray-500 hover:bg-gray-50 rounded-lg flex items-center justify-center text-xs font-bold">
                2
              </button>
              <button type="button" className="w-6 h-6 border border-gray-150 text-gray-500 hover:bg-gray-50 rounded-lg flex items-center justify-center text-xs font-bold">
                3
              </button>
              <button type="button" className="w-6 h-6 border border-gray-150 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-50 transition-colors text-xs font-bold">
                &gt;
              </button>
            </div>
          </div>
        </div>

        {/* COLUMN 2: ACTIVE CHAT SCREEN WINDOW (lg:col-span-6) */}
        {selectedThread ? (
          <div className="lg:col-span-6 bg-white rounded-[32px] border border-gray-100 shadow-sm flex flex-col justify-between h-full overflow-hidden">
            {/* Thread Header */}
            <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3.5">
                {selectedThread.isGroup ? (
                  <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100/50 flex items-center justify-center text-blue-600">
                    <Users size={16} />
                  </div>
                ) : selectedThread.isSystem ? (
                  <div className="w-10 h-10 rounded-full bg-purple-50 border border-purple-100/50 flex items-center justify-center text-purple-600">
                    <Bell size={16} />
                  </div>
                ) : selectedThread.avatar ? (
                  <img
                    src={selectedThread.avatar}
                    alt={selectedThread.name}
                    className="w-10 h-10 rounded-full object-cover border border-blue-50 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-black text-sm shrink-0">
                    {selectedThread.name.charAt(0)}
                  </div>
                )}
                <div>
                  <h3 className="text-sm font-black text-gray-900 leading-tight">{selectedThread.name}</h3>
                  {!selectedThread.isGroup && !selectedThread.isSystem && (
                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-semibold text-gray-500">
                      <span>{selectedThread.age} Y, {selectedThread.gender}</span>
                      <span>ΓÇó</span>
                      <span>MRN: <span className="font-bold text-blue-600">{selectedThread.mrn}</span></span>
                    </div>
                  )}
                </div>
              </div>

              {/* Call tools */}
              <div className="flex items-center gap-2">
                <button className="w-9 h-9 border border-gray-150 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors">
                  <Video size={14} />
                </button>
                <button className="w-9 h-9 border border-gray-150 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors">
                  <Phone size={14} />
                </button>
                <button className="w-9 h-9 border border-gray-150 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors">
                  <Info size={14} />
                </button>
                <button className="w-9 h-9 border border-gray-150 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors">
                  <MoreVertical size={14} />
                </button>
              </div>
            </div>

            {/* Bubble sequence lists */}
            <div className="flex-1 bg-slate-50/50 p-5 overflow-y-auto space-y-4 custom-scrollbar">
              <div className="text-center">
                <span className="px-3 py-1 bg-white border border-gray-100 rounded-full text-[9px] font-black text-gray-400 uppercase tracking-wider">
                  16 May 2026
                </span>
              </div>

              {selectedThread.messages.map((msg, i) => {
                const isDoctor = msg.sender === 'Doctor';
                return (
                  <div key={i} className={`flex flex-col ${isDoctor ? 'items-end' : 'items-start'} space-y-1`}>
                    <div className={`max-w-[70%] rounded-2xl px-4 py-2.5 text-xs font-semibold leading-relaxed shadow-sm border ${
                      isDoctor
                        ? 'bg-blue-600 text-white border-blue-650 rounded-tr-none text-left'
                        : 'bg-gray-100 text-gray-800 border-gray-150 rounded-tl-none text-left'
                    }`}>
                      <p>{msg.text}</p>
                    </div>
                    <div className="flex items-center gap-1 text-[9px] font-semibold text-gray-400 px-1 mt-0.5">
                      <span>{msg.time}</span>
                      {isDoctor && (
                        <span className="text-blue-500 font-black ml-1" title="Message read">Γ£ôΓ£ô</span>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Message input bar */}
            <div className="p-4 border-t border-gray-50 shrink-0 bg-white">
              <form onSubmit={handleSendMessage} className="flex items-center gap-2 bg-gray-50 border border-gray-150 rounded-2xl px-3 py-2">
                <button type="button" className="p-1.5 text-gray-450 hover:text-gray-700 transition-colors">
                  <Paperclip size={16} />
                </button>
                <input
                  type="text"
                  placeholder="Type your message..."
                  value={typedMessage}
                  onChange={(e) => setTypedMessage(e.target.value)}
                  className="flex-1 bg-transparent border-0 focus:outline-none focus:ring-0 text-xs font-semibold text-gray-700"
                />
                <button type="button" className="p-1.5 text-gray-455 hover:text-gray-700 transition-colors">
                  <Smile size={16} />
                </button>
                <button type="submit" className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm transition-all shrink-0">
                  <Send size={14} className="transform rotate-0" />
                </button>
              </form>
              <div className="flex items-center justify-center gap-1.5 mt-2.5 text-[9px] font-black text-gray-400 uppercase tracking-wide">
                <Lock size={10} className="text-emerald-500" />
                <span>Messages are HIPAA compliant and end-to-end encrypted.</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-6 bg-white rounded-[32px] border border-gray-100 p-24 text-center shadow-sm flex flex-col items-center justify-center h-full">
            <div className="w-16 h-16 bg-gray-50 border border-gray-100 rounded-full flex items-center justify-center text-gray-400 mb-4">
              <MessageSquare size={28} />
            </div>
            <h3 className="font-extrabold text-gray-800 text-sm">No Active Chat selected</h3>
            <p className="text-xs text-gray-450 max-w-sm mt-1 leading-relaxed">
              Please select a messaging thread from the left directory to launch the active conversation details, review logs, and broadcast replies.
            </p>
          </div>
        )}

        {/* COLUMN 3: SELECTED THREAD PARAMETERS / PATIENT OVERVIEW (lg:col-span-3) */}
        {selectedThread && !selectedThread.isSystem && !selectedThread.isGroup ? (
          <div className="lg:col-span-3 space-y-6 h-full overflow-y-auto pr-1 custom-scrollbar text-left">
            
            {/* PATIENT DETAILS */}
            <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-3.5">
              <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
                Patient Details
              </h3>
              <div className="flex items-center gap-3">
                {selectedThread.avatar ? (
                  <img
                    src={selectedThread.avatar}
                    alt={selectedThread.name}
                    className="w-12 h-12 rounded-full object-cover border border-blue-50 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-650 font-black text-xs shrink-0">
                    {selectedThread.name.charAt(0)}
                  </div>
                )}
                <div>
                  <h4 className="text-xs font-black text-gray-800 leading-tight">{selectedThread.name}</h4>
                  <span className="text-[9px] font-bold text-blue-600 mt-1 block">{selectedThread.mrn}</span>
                  <span className="text-[9px] font-bold text-gray-400 block mt-0.5">{selectedThread.age} Y, {selectedThread.gender}</span>
                </div>
              </div>
              <Badge className="bg-emerald-50 text-emerald-600 border border-emerald-100 font-extrabold text-[8px] uppercase tracking-wider px-2 py-0.5 rounded mt-2 inline-block">
                Active Patient
              </Badge>
              <button className="text-[10px] font-black text-blue-600 hover:underline hover:text-blue-700 uppercase tracking-wide flex items-center gap-1.5 mt-2.5 transition-colors block">
                View Full Profile ΓåÆ
              </button>
            </div>

            {/* CONVERSATION DETAILS */}
            <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-3.5">
              <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
                Conversation Details
              </h3>
              <div className="space-y-2 text-xs font-semibold text-gray-700">
                <div className="flex items-center justify-between py-1 border-b border-gray-50/50 pb-2">
                  <span className="text-gray-450">Channel</span>
                  <span className="font-black text-gray-800 flex items-center gap-1"><MessageSquare size={12} className="text-blue-500" /> Patient Message</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-gray-50/50 pb-2">
                  <span className="text-gray-450">First Message</span>
                  <span className="text-gray-800">{selectedThread.firstMessageTime}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-gray-50/50 pb-2">
                  <span className="text-gray-450">Last Message</span>
                  <span className="text-gray-800">{selectedThread.lastMessageTimeFull}</span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-gray-450">Total Messages</span>
                  <span className="font-extrabold text-gray-850">{selectedThread.messages.length}</span>
                </div>
              </div>
            </div>

            {/* QUICK ACTIONS */}
            <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-3.5">
              <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
                Quick Actions
              </h3>
              <div className="flex flex-col gap-1.5 text-left">
                <button
                  onClick={() => handleQuickAction('Schedule')}
                  className="w-full flex items-center gap-3 p-1.5 hover:bg-slate-50 border border-transparent hover:border-slate-150 rounded-xl transition-all text-xs font-bold text-slate-700 text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                    <Calendar size={15} />
                  </div>
                  <span>Schedule Appointment</span>
                </button>
                <button
                  onClick={() => handleQuickAction('Share')}
                  className="w-full flex items-center gap-3 p-1.5 hover:bg-slate-50 border border-transparent hover:border-slate-150 rounded-xl transition-all text-xs font-bold text-slate-700 text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                    <FileText size={15} />
                  </div>
                  <span>Share Document</span>
                </button>
                <button
                  onClick={() => handleQuickAction('Prescription')}
                  className="w-full flex items-center gap-3 p-1.5 hover:bg-slate-50 border border-transparent hover:border-slate-150 rounded-xl transition-all text-xs font-bold text-slate-700 text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                    <Pill size={15} />
                  </div>
                  <span>Send Prescription</span>
                </button>
                <button
                  onClick={() => handleQuickAction('Lab')}
                  className="w-full flex items-center gap-3 p-1.5 hover:bg-slate-50 border border-transparent hover:border-slate-150 rounded-xl transition-all text-xs font-bold text-slate-700 text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                    <ClipboardPlus size={15} />
                  </div>
                  <span>Order Lab Test</span>
                </button>
              </div>
            </div>

            {/* ATTACHMENTS */}
            {selectedThread.attachments && selectedThread.attachments.length > 0 && (
              <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-3.5">
                <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
                  Attachments
                </h3>
                <div className="space-y-2.5 text-xs font-semibold text-gray-750">
                  {selectedThread.attachments.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between border-b border-gray-50/50 pb-2.5">
                      <div className="flex items-center gap-2 truncate flex-1 pr-2">
                        <FileText size={14} className="text-blue-500 shrink-0" />
                        <span className="truncate font-black text-gray-800 leading-none">{item.name}</span>
                      </div>
                      <span className="text-gray-400 text-[10px] font-bold shrink-0">{item.size}</span>
                    </div>
                  ))}
                </div>
                <button className="text-[10px] font-black text-blue-600 hover:underline hover:text-blue-700 uppercase tracking-wide flex items-center gap-1.5 mt-2.5 transition-colors block">
                  View All Attachments ({selectedThread.attachments.length}) ΓåÆ
                </button>
              </div>
            )}

          </div>
        ) : (
          /* WORKSPACE SIDEBAR INFO WHEN THREAD IS SYSTEM OR GROUP */
          <div className="lg:col-span-3 bg-white rounded-[28px] border border-gray-100 p-6 shadow-sm flex flex-col items-center justify-center text-center h-full">
            <div className="w-10 h-10 bg-gray-50 border border-gray-100 rounded-full flex items-center justify-center text-gray-400 mb-3 shrink-0">
              <Info size={18} />
            </div>
            <h4 className="font-extrabold text-gray-800 text-xs">No Thread Details</h4>
            <p className="text-[10px] text-gray-450 mt-1 leading-relaxed">
              Thread details are only displayed for direct patient conversations. Group chats or system notification histories do not contain individual records.
            </p>
          </div>
        )}

      </div>
    </div>
  );
};

export default MessagesManagement;
