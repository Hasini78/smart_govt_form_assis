import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path) => location.pathname === path ? "nav-link active" : "nav-link";

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  if (!user) return null;

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        🏛️ <span>Smart</span>Govt
      </div>

      <div className="navbar-links">
        {user.role === "admin" ? (
          <>
            <button className={isActive("/admin")} onClick={() => navigate("/admin")}>Dashboard</button>
            <button className={isActive("/admin/applications")} onClick={() => navigate("/admin/applications")}>Applications</button>
            <button className={isActive("/admin/users")} onClick={() => navigate("/admin/users")}>Users</button>
          </>
        ) : (
          <>
            <button className={isActive("/dashboard")} onClick={() => navigate("/dashboard")}>Dashboard</button>
            <button className={isActive("/schemes")} onClick={() => navigate("/schemes")}>Schemes</button>
            <button className={isActive("/my-applications")} onClick={() => navigate("/my-applications")}>My Applications</button>
            <button className={isActive("/profile")} onClick={() => navigate("/profile")}>Profile</button>
          </>
        )}

        <span style={{ color: "var(--text2)", fontSize: "0.85rem", padding: "0 8px" }}>
          👤 {user.name}
        </span>
        <button className="nav-link logout" onClick={handleLogout}>Logout</button>
      </div>
    </nav>
  );
}
