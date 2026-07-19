import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from '@/contexts/AuthContext';
import {
  Home,
  FileText,
  ShieldCheck,
  User,
  ChevronLeft,
  ChevronRight,
  Search,
  CalendarCheck,
  Headphones,
  LogOut
} from "lucide-react";

const Sidebar: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const userName = user?.name || "Muhammad Irfan";

  const menuItems = [
    { name: "Dashboard", path: "/portal", icon: <Home size={18} /> },
    { name: "Find Doctors", path: "/portal/find-doctor", icon: <Search size={18} /> },
    { name: "Appointments", path: "/portal/appointments", icon: <CalendarCheck size={18} /> },
    { name: "Prescriptions", path: "/portal/prescriptions", icon: <FileText size={18} /> },
    { name: "Provider Availability", path: "/portal/availability", icon: <CalendarCheck size={18} /> },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <aside
      className={`${
        collapsed ? "w-20" : "w-72"
      } flex flex-col p-4 bg-white transition-all duration-300 h-screen sticky top-0 border-r border-gray-100 z-50`}
    >
      {/* Header / Logo */}
      <div className="flex items-center justify-between mb-8 px-2">
        {!collapsed && (
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate("/portal")}>
            <div className="bg-[#22C55E] w-10 h-10 rounded-2xl text-white font-black text-base flex items-center justify-center shadow-sm shadow-green-200">
              PH
            </div>
            <div>
              <h1 className="font-extrabold text-gray-800 text-sm tracking-tight">
                Health Portal
              </h1>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                Patient Portal
              </p>
            </div>
          </div>
        )}
        {collapsed && (
          <div className="bg-[#22C55E] w-10 h-10 rounded-2xl text-white font-black text-base flex items-center justify-center shadow-sm shadow-green-200 mx-auto cursor-pointer" onClick={() => navigate("/portal")}>
            PH
          </div>
        )}

        {/* Toggle arrow */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={`p-1.5 border border-gray-100 rounded-lg hover:bg-gray-50 text-gray-400 ${collapsed ? "mx-auto mt-2" : ""}`}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 space-y-1 overflow-y-auto custom-scrollbar pr-1">
        {menuItems.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (item.path === "/portal" && location.pathname === "/portal/");

          return (
            <button
              key={item.name}
              onClick={() => navigate(item.path)}
              className={`w-full flex items-center gap-4 px-4 py-3.5 transition-all duration-200 font-semibold text-sm tracking-tight group ${
                isActive
                  ? "bg-[#16A34A] text-white rounded-2xl shadow-sm shadow-green-600/20"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-50/50 rounded-2xl"
              }`}
            >
              <span className={`transition-colors ${isActive ? "text-white" : "text-slate-400 group-hover:text-slate-600"}`}>
                {item.icon}
              </span>
              {!collapsed && <span>{item.name}</span>}
            </button>
          );
        })}
      </nav>

      {/* Support Box (Mockup matching) */}
      

      {/* Profile & Logout Container */}
      <div className="mt-auto pt-4 border-t border-gray-100">
        {collapsed ? (
          <div className="flex flex-col items-center gap-3 p-1">
            <div 
              onClick={() => navigate("/portal/profile")}
              className={`w-10 h-10 rounded-xl bg-[#22C55E] flex items-center justify-center text-white font-bold text-sm uppercase shadow-sm cursor-pointer hover:scale-105 transition-all ${
                location.pathname === "/portal/profile" ? "ring-2 ring-[#22C55E]" : ""
              }`}
              title="View Profile"
            >
              {userName.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </div>
            <button
              onClick={handleLogout}
              title="Logout"
              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50/50 rounded-xl transition-all"
            >
              <LogOut size={18} />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between p-2 rounded-2xl hover:bg-slate-50 transition-all duration-200">
            <div 
              onClick={() => navigate("/portal/profile")}
              className={`flex items-center gap-3 cursor-pointer flex-1 min-w-0 rounded-xl ${
                location.pathname === "/portal/profile" ? "text-[#16A34A]" : ""
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-[#22C55E] flex items-center justify-center text-white font-bold text-sm uppercase shadow-sm flex-shrink-0">
                {userName.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-gray-800 truncate">{userName}</h4>
                <p className="text-[10px] font-semibold text-gray-400">Patient</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Logout"
              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50/50 rounded-xl transition-all duration-200 ml-1"
            >
              <LogOut size={18} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
