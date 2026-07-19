import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from '@/contexts/AuthContext';
import {
  Home,
  Users,
  Calendar,
  ClipboardList,
  MessageSquare,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Activity,
  User,
  PieChart,
  BarChart3,
  DollarSign,
  AlertTriangle,
  FileText,
  ShieldCheck,
  LayoutTemplate,
  FileEdit,
  FileCheck,
  Headphones,
  LogOut,
  X
} from "lucide-react";

interface DoctorSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

const DoctorSidebar: React.FC<DoctorSidebarProps> = ({ isOpen = false, onClose }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [rcmOpen, setRcmOpen] = useState(false);
  const [reportsOpen, setReportsOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const userName = user?.name || "Dr. Muhammad Irfan";

  useEffect(() => {
    if (location.pathname.startsWith("/doctor-portal/rcm")) {
      setRcmOpen(true);
    }
    if (location.pathname.startsWith("/doctor/reports")) {
      setReportsOpen(true);
    }
  }, [location.pathname]);

  type MenuItem = {
    name: string;
    path: string;
    icon: React.ReactNode;
    children?: MenuItem[];
  };

  const menuItems: MenuItem[] = [
    { name: "Dashboard", path: "/doctor-portal", icon: <Home size={18} /> },
    { name: "Appointments", path: "/doctor-portal/appointments", icon: <ClipboardList size={18} /> },
    { name: "Calendar", path: "/doctor-portal/calendar", icon: <Calendar size={18} /> },
    { name: "Patient Queue", path: "/doctor-portal/patients", icon: <Users size={18} /> },
    { name: "Consultations", path: "/doctor-portal/consultations", icon: <Activity size={18} /> },
    { name: "Template builder", path: "/doctor-portal/prescriptions", icon: <FileText size={18} /> },
    // {
    //   name: "RCM",
    //   path: "/doctor-portal/rcm/dashboard",
    //   icon: <PieChart size={18} />,
    //   children: [
    //     { name: "Dashboard", path: "/doctor-portal/rcm/dashboard", icon: <Home size={16} /> },
    //     { name: "Claims", path: "/doctor-portal/rcm/claims", icon: <FileText size={16} /> },
    //     { name: "Denials", path: "/doctor-portal/rcm/denials", icon: <AlertTriangle size={16} /> },
    //     { name: "Payments", path: "/doctor-portal/rcm/payments", icon: <DollarSign size={16} /> },
    //     { name: "Analytics", path: "/doctor-portal/rcm/analytics", icon: <BarChart3 size={16} /> },
    //     { name: "Users", path: "/doctor-portal/rcm/users", icon: <Users size={16} /> },
    //     { name: "Compliance", path: "/doctor-portal/rcm/compliance", icon: <ShieldCheck size={16} /> },
    //     { name: "Settings", path: "/doctor-portal/rcm/settings", icon: <Settings size={16} /> },
    //   ],
    // },
    // {
    //   name: "Reports",
    //   path: "/doctor/reports",
    //   icon: <FileText size={18} />
    // },
    { name: "Report Generation", path: "/doctor-portal/report-generation", icon: <FileCheck size={18} /> },
    // { name: "Medical Records", path: "/doctor-portal/records", icon: <ClipboardList size={18} /> },
    // { name: "Messages", path: "/doctor-portal/messages", icon: <MessageSquare size={18} /> },
    // { name: "Settings", path: "/doctor-portal/settings", icon: <Settings size={18} /> },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
    onClose?.();
  };

  return (
    <aside
      className={`${collapsed ? "lg:w-20" : "lg:w-72"} w-72 flex flex-col p-4 bg-white transition-all duration-300 h-screen fixed lg:sticky top-0 left-0 border-r border-gray-100 z-50 lg:translate-x-0 ${isOpen ? "translate-x-0 shadow-xl" : "-translate-x-full"}`}
    >
      {/* Header / Logo */}
      <div className="flex items-center justify-between mb-8 px-2">
        {!collapsed && (
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => { navigate("/doctor-portal"); onClose?.(); }}>
            <div className="bg-green-600 w-10 h-10 rounded-2xl text-white font-black text-base flex items-center justify-center shadow-sm shadow-blue-200">
              DR
            </div>
            <div>
              <h1 className="font-extrabold text-gray-800 text-sm tracking-tight">
                Health Portal
              </h1>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                Doctor Portal
              </p>
            </div>
          </div>
        )}
        {collapsed && (
          <div className="bg-green-400 w-10 h-10 rounded-2xl text-white font-black text-base flex items-center justify-center shadow-sm shadow-blue-200 mx-auto cursor-pointer" onClick={() => { navigate("/doctor-portal"); onClose?.(); }}>
            DR
          </div>
        )}

        {/* Action button container */}
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 border border-gray-100 rounded-lg hover:bg-gray-50 text-gray-450"
              aria-label="Close Sidebar"
            >
              <X size={14} />
            </button>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className={`p-1.5 border border-gray-100 rounded-lg hover:bg-gray-50 text-gray-400 ${collapsed ? "mx-auto mt-2" : ""} hidden lg:block`}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 space-y-1 overflow-y-auto custom-scrollbar pr-1">
        {menuItems.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (item.path === "/doctor-portal" && location.pathname === "/doctor-portal/") ||
            (item.children && item.name === "RCM" && location.pathname.startsWith("/doctor-portal/rcm")) ||
            (item.children && item.name === "Reports" && location.pathname.startsWith("/doctor/reports"));

          const isExpanded = item.name === "Reports" ? reportsOpen : rcmOpen;

          return (
            <div key={item.name}>
              <button
                onClick={() => {
                  if (item.children) {
                    if (item.name === "Reports") {
                      setReportsOpen((prev) => !prev);
                    } else {
                      setRcmOpen((prev) => !prev);
                    }
                    navigate(item.path);
                  } else {
                    navigate(item.path);
                    onClose?.();
                  }
                }}
                className={`w-full flex items-center gap-4 px-4 py-3.5 transition-all duration-200 font-semibold text-sm tracking-tight border-l-4 group ${isActive
                  ? "bg-green-50/50 text-green-600 border-green-600 rounded-r-2xl rounded-l-none"
                  : "text-slate-655 hover:text-slate-900 hover:bg-slate-50/50 border-transparent rounded-2xl"
                  }`}
              >
                <span className={`transition-colors ${isActive ? "text-green-600" : "text-slate-400 group-hover:text-slate-600"}`}>
                  {item.icon}
                </span>
                {!collapsed && <span>{item.name}</span>}

                {!collapsed && item.children && (
                  <span className="ml-auto text-gray-400">
                    {item.name === "Reports" ? (
                      reportsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />
                    ) : (
                      rcmOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />
                    )}
                  </span>
                )}
              </button>

              {item.children && isExpanded && !collapsed && (
                <div className="space-y-1 pl-6 mt-1 mb-2">
                  {item.children.map((child) => {
                    let isChildActive = false;
                    if (child.path === "/doctor/reports/templates") {
                      isChildActive = location.pathname === child.path ||
                        location.pathname.startsWith("/doctor/reports/templates/") ||
                        location.pathname.startsWith("/doctor/reports/preview/");
                    } else if (child.path === "/doctor/reports/drafts") {
                      isChildActive = location.pathname === child.path ||
                        location.pathname.startsWith("/doctor/reports/review/");
                    } else if (child.path === "/doctor/reports/finalized") {
                      isChildActive = location.pathname === child.path ||
                        location.pathname.startsWith("/doctor/reports/view/");
                    } else {
                      isChildActive = location.pathname === child.path;
                    }

                    return (
                      <button
                        key={child.name}
                        onClick={() => {
                          navigate(child.path);
                          onClose?.();
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-2 border-l-2 transition-all duration-150 text-xs font-semibold ${isChildActive
                          ? "bg-green-50/30 text-green-600 border-green-500 rounded-r-xl rounded-l-none font-bold"
                          : "text-slate-500 hover:text-slate-900 hover:bg-slate-50/30 border-transparent rounded-xl"
                          }`}
                      >
                        <span className={isChildActive ? "text-green-600" : "text-slate-400"}>
                          {child.icon}
                        </span>
                        <span>{child.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Support Box (Mockup matching) */}
      {/* {!collapsed && (
        <div
          onClick={() => {
            navigate("/doctor-portal/messages");
            onClose?.();
          }}
          className="bg-blue-50/40 border border-blue-100/50 rounded-3xl p-4 flex items-center justify-between cursor-pointer hover:bg-blue-50/70 transition-all duration-200 group mb-2"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center text-blue-600 shadow-sm border border-blue-100/20">
              <Headphones size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-gray-800">Need Help?</h4>
              <p className="text-[10px] font-black text-blue-600 uppercase tracking-wide mt-0.5 group-hover:underline">Contact Support</p>
            </div>
          </div>
          <ChevronRight size={14} className="text-blue-600 transform group-hover:translate-x-0.5 transition-transform" />
        </div>
      )} */}

      {/* Profile & Logout Container */}
      <div className="mt-auto pt-4 border-t border-gray-100">
        {collapsed ? (
          <div className="flex flex-col items-center gap-3 p-1">
            <div
              onClick={() => {
                navigate("/doctor-portal/profile");
                onClose?.();
              }}
              className={`w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-sm uppercase shadow-sm cursor-pointer hover:scale-105 transition-all ${location.pathname === "/doctor-portal/profile" ? "ring-2 ring-blue-600" : ""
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
              onClick={() => {
                navigate("/doctor-portal/profile");
                onClose?.();
              }}
              className={`flex items-center gap-3 cursor-pointer flex-1 min-w-0 rounded-xl ${location.pathname === "/doctor-portal/profile" ? "text-blue-600" : ""
                }`}
            >
              <div className="w-10 h-10 rounded-xl bg-green-600 flex items-center justify-center text-white font-bold text-sm uppercase shadow-sm flex-shrink-0">
                {userName.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-gray-800 truncate">{userName}</h4>
                <p className="text-[10px] font-semibold text-gray-400">Doctor</p>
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

export default DoctorSidebar;
