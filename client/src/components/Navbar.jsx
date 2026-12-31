import React, { useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { NavLink } from "react-router-dom";
import Brand from "./Brand";
import { api } from "../services/api";

export default function Navbar({ user, onLogout }) {
    const [error, setError] = useState("");
    async function logout() {
        try {
            await api("/logout", {});
            onLogout();
        } catch (err) {
            setError(err.message);
        }
    }
    return (
        <nav>
            <Brand />
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/history">History</NavLink>
            <NavLink to="/reports">Reports</NavLink>
            <details onBlur={e => {
                if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
            }} onKeyDown={e => {
                if (e.key === "Escape") e.currentTarget.open = false;
            }}>
                <summary aria-label="Account menu">
                    <b>{user.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()}</b>
                    <span>{user.name.split(" ")[0]}</span><ChevronDown size={16} />
                </summary>
                <div className="profile">
                    <strong>{user.name}</strong>
                    <p>{user.email}</p>
                    <button onClick={logout}><LogOut size={17} />Sign out</button>
                    {error && <p role="alert">{error}</p>}
                </div>
            </details>
        </nav>
    );
}
