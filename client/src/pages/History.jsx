import React, { useEffect, useState } from "react";
import { Plus, Download, SlidersHorizontal } from "lucide-react";
import Navbar from "../components/Navbar";
import ReadingDialog from "../components/ReadingDialog";
import HistoryTable from "../components/HistoryTable";
import Pagination from "../components/Pagination";
import { slots, today, shiftDate } from "../journal";
import { api } from "../services/api";
import "../history.css";

const defaults = { from: "", to: "", timeSlot: "", sort: "newest" };

function query(filters) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
        if (value) params.set(key, value);
    }
    return "/readings?" + params;
}

export default function History({ user, onLogout }) {
    const [filters, setFilters] = useState(defaults);
    const [expanded, setExpanded] = useState(false);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [result, setResult] = useState(null);
    const [dialog, setDialog] = useState(null);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");
    const [revision, setRevision] = useState(0);
    const now = today();
    const ranges = {
        "All time": ["", ""], Today: [now, now],
        "Last 7 days": [shiftDate(now, -6), now],
        "Last 30 days": [shiftDate(now, -29), now],
        "This month": [now.slice(0, 8) + "01", now]
    };
    const filtered = filters.from || filters.to || filters.timeSlot;

    useEffect(() => {
        let active = true;
        setResult(null);
        setError("");
        api(query({ ...filters, page, limit })).then(data => {
            if (!active) return;
            const last = Math.max(1, data.pagination.totalPages);
            if (page > last) setPage(last);
            else setResult(data);
        }).catch(err => {
            if (!active) return;
            if (err.status === 401) onLogout();
            else setError(err.message);
        });
        return () => { active = false; };
    }, [filters, page, limit, revision, onLogout]);

    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(""), 3200);
        return () => clearTimeout(timer);
    }, [notice]);

    function change(values) {
        setFilters({ ...filters, ...values });
        setPage(1);
    }

    async function exportCsv() {
        try {
            const rows = await api(query(filters));
            const lines = rows.map(r => [r.date, r.timeSlot, r.value].join(","));
            const csv = ["Date,Time slot,Glucose (mg/dL)", ...lines].join("\r\n");
            const link = document.createElement("a");
            link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
            link.download = "Sweety-readings-" + now + ".csv";
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
            setNotice("Exported " + rows.length + " readings");
        } catch (err) {
            if (err.status === 401) onLogout();
            else setNotice(err.message);
        }
    }

    function open(action, reading) {
        setNotice("");
        setDialog({ action, reading });
    }

    function add() {
        const free = slots.find(slot => !result?.readings.some(r => r.date === now && r.timeSlot === slot));
        open("add", { date: now, timeSlot: free || slots[0] });
    }

    return <div className="journal history">
        <Navbar user={user} onLogout={onLogout} />
        <main>
            <div className="historyHead">
                <div><h1>Reading history</h1><p>Browse and manage your glucose readings.</p></div>
                <button className="primary" onClick={add}><Plus size={18} />Add reading</button>
            </div>
            <section className="filters">
                <div className="presets">
                    {Object.entries(ranges).map(([name, [from, to]]) =>
                        <button key={name} aria-pressed={filters.from === from && filters.to === to}
                            onClick={() => change({ from, to })}>{name}</button>)}
                    <button className="toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                        <SlidersHorizontal size={16} />Filters</button>
                    <button className="clear" onClick={() => change(defaults)}>Clear filters</button>
                </div>
                <div className={expanded ? "controls expanded" : "controls"}>
                    {["from", "to"].map(key => <label key={key}>{key === "from" ? "From date" : "To date"}
                        <input type="date" min="1000-01-01" max={now} value={filters[key]}
                            onChange={e => change({ [key]: e.target.value })} /></label>)}
                    <label>Time slot<select value={filters.timeSlot} onChange={e => change({ timeSlot: e.target.value })}>
                        <option value="">All time slots</option>
                        {slots.map(slot => <option key={slot}>{slot}</option>)}
                    </select></label>
                    <label>Sort by<select value={filters.sort} onChange={e => change({ sort: e.target.value })}>
                        <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
                        <option value="highest">Highest glucose</option><option value="lowest">Lowest glucose</option>
                    </select></label>
                </div>
            </section>
            {error ? <p role="alert">{error} <button onClick={() => setRevision(n => n+1)}>Retry</button></p> :
                !result ? <div role="status" className="skeleton" aria-label="Loading history" /> :
                !result.readings.length ? <section className="noRows">
                    <h2>{filtered ? "No matching readings" : "Your reading history is empty"}</h2>
                    <button className="primary" onClick={filtered ? () => change(defaults) : add}>
                        {filtered ? "Clear filters" : "Add first reading"}</button>
                </section> :
                <section className="results">
                    <div className="listHead"><h2>{filtered ? "Results" : "All readings"} <span>{result.pagination.totalReadings}</span></h2>
                        <button onClick={exportCsv}><Download size={17} />Export CSV</button></div>
                    <HistoryTable rows={result.readings} sort={filters.sort} open={open} />
                    <Pagination {...result.pagination} setPage={setPage} resize={size => { setLimit(size); setPage(1); }} />
                </section>}
            {dialog && <ReadingDialog {...dialog} rows={(result?.readings || []).filter(r => r.date === dialog.reading.date)}
                close={() => setDialog(null)} onLogout={onLogout} saved={(day, message) => {
                    setDialog(null);
                    setNotice(message);
                    setRevision(n => n + 1);
                }} />}
            {notice && <div className="toast" role="status">{notice}</div>}
        </main>
    </div>;
}
