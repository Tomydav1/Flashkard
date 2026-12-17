import { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  BookOpen,
  Sparkles,
  Brain,
  BarChart2,
  UserCircle,
  LayoutDashboard,
  Menu,
  X,
} from "lucide-react";
import Logo from "../assets/Logo.svg?react";
import "./Layout.scss";

const navItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/courses", icon: BookOpen, label: "Courses" },
  { to: "/generate", icon: Sparkles, label: "Generate Cards" },
  { to: "/study", icon: Brain, label: "Study Session" },
  { to: "/account", icon: UserCircle, label: "Account" },
];

const Layout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Prevent body scroll when sidebar is open
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [sidebarOpen]);

  return (
    <div className="layout">
      {/* ── Mobile Top Bar ── */}
      <header className="mobile-topbar">
        <button
          className="mobile-topbar__hamburger"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>
        <div className="mobile-topbar__logo" onClick={() => navigate("/dashboard")}>
          <Logo />
        </div>
        <div className="mobile-topbar__spacer" />
      </header>

      {/* ── Overlay ── */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <aside className={`sidebar ${sidebarOpen ? "sidebar--open" : ""}`}>
        <div className="sidebar__top">
          <div className="sidebar__logo" onClick={() => navigate("/dashboard")}>
            <Logo />
          </div>
          <button
            className="sidebar__close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar__nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `sidebar__nav-item ${isActive ? "sidebar__nav-item--active" : ""}`
              }
            >
              <item.icon size={18} strokeWidth={1.8} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* ── Main Content ── */}
      <div className="main-cont">
        <div className="main_inner">
          <main className="layout__main">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};

export default Layout;
