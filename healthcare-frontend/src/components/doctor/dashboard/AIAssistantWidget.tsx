import React, { useState, useEffect } from 'react';
import { Sparkles, Users, FileText, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import apiClient from '@/lib/apiClient';
import { getDrafts } from '../../../pages/doctor/reports/reportsDashboardData';

const AIAssistantWidget: React.FC = () => {
  const navigate = useNavigate();
  const [waitingCount, setWaitingCount] = useState<number>(0);
  const [reportsCount, setReportsCount] = useState<number>(0);

  useEffect(() => {
    // 1. Fetch pending consultations count
    const fetchWaitingCount = async () => {
      try {
        const response = await apiClient.get('/consultations/pending/requests');
        const data = response.data;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.pending_requests)
          ? data.pending_requests
          : [];
        setWaitingCount(list.length);
      } catch (error) {
        console.error('Failed to fetch waiting count for AI assistant:', error);
        setWaitingCount(0);
      }
    };

    // 2. Fetch pending reports count
    try {
      const drafts = getDrafts();
      setReportsCount(drafts.length);
    } catch (e) {
      console.error('Failed to load drafts for AI assistant:', e);
      setReportsCount(0);
    }

    fetchWaitingCount();
  }, []);

  return (
    <div className="bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col justify-between h-[210px]">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <div className="text-blue-600">
              <Sparkles size={18} className="fill-blue-100" />
            </div>
            <h3 className="text-sm font-black text-gray-800 tracking-tight">
              AI Assistant
            </h3>
          </div>
          <button 
            onClick={() => navigate('/doctor/reports')}
            className="text-[10px] font-bold text-blue-600 hover:underline uppercase tracking-wider"
          >
            View All
          </button>
        </div>

        {/* Content list */}
        <div className="space-y-2 mb-4">
          <div className="flex items-center gap-2.5 text-xs text-gray-600">
            <Users size={14} className="text-gray-400" />
            <span>
              <strong className="text-gray-800 font-bold">{waitingCount}</strong> patients are waiting in the queue
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-xs text-gray-600">
            <FileText size={14} className="text-gray-400" />
            <span>
              <strong className="text-gray-800 font-bold">{reportsCount}</strong> reports are pending your review
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-xs text-gray-600">
            <TrendingUp size={14} className="text-gray-400" />
            <span>High follow-up rate for hypertension cases</span>
          </div>
        </div>
      </div>

      {/* Button CTA */}
      <button 
        onClick={() => navigate('/doctor/reports')}
        className="w-full py-2.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm shadow-blue-200/50 flex items-center justify-center gap-2"
      >
        <Sparkles size={14} className="fill-white/20 animate-pulse" />
        Open AI Assistant
      </button>
    </div>
  );
};

export default AIAssistantWidget;
