import React, { useEffect, useState } from "react";
import { Navigate, Routes, Route } from "react-router-dom";
import { api } from "./services/api";
import AuthPage from "./pages/AuthPage";

import History from "./pages/History";
import Dashboard from "./pages/Dashboard";

const Reports = React.lazy(() => import("./pages/Reports"));
export default function App() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    async function checkSession() {
        setLoading(true);
        setError("");
        try {
            setUser(await api("/me"));
        } catch (err) {
            if (err.status !== 401) setError(err.message);
            setUser(null);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        checkSession();
        window.addEventListener("pageshow", checkSession);
        return () => window.removeEventListener("pageshow", checkSession);
    }, []);

    if (loading) return <main className="center" role="status">Loading your journal…</main>;
    if (error) return <main className="center"><p role="alert">{error}</p>
        <button className="primary" onClick={checkSession}>Try again</button></main>;

    const home = <Navigate to={user ? "/dashboard" : "/login"} replace />;
    return (
        <Routes>
            <Route path="/login" element={user ? home : <AuthPage key="login" onLogin={setUser} />} />
            <Route path="/register" element={user ? home : <AuthPage key="register" register />} />
            <Route path="/dashboard" element={user ? <Dashboard user={user} onLogout={() => setUser(null)} /> : home} />
            <Route path="/history" element={user ? <History user={user} onLogout={() => setUser(null)} /> : home} />
            <Route path="/reports" element={user ? <React.Suspense fallback={<p>Loading reports…</p>}><Reports user={user} onLogout={() => setUser(null)} /></React.Suspense> : home} />
            <Route path="*" element={home} />
        </Routes>
    );
}
