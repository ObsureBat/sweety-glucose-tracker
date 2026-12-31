import React, { useState } from "react";
import { LogOut, BookOpen } from "lucide-react";
import { api } from "../services/api";
import Brand from "../components/Brand";

export default function Dashboard({ user, onLogout }) {
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    async function logout() {
        setBusy(true);
        try {
            await api("/logout", {});
            onLogout();
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    }

    return (
        <div className="dashboard">
            <nav>
                <Brand />
                <a href="/dashboard" aria-current="page">Dashboard</a>
                <button disabled={busy} onClick={logout}><LogOut size={18} />Sign out</button>
            </nav>
            <main className="center">
                <BookOpen size={42} color="#087b72" />
                <h1>Welcome, {user.name}!</h1>
                <p>You’re signed in to your glucose journal.</p>
                {error && <p role="alert">{error}</p>}
            </main>
        </div>
    );
}
