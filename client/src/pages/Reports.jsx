import React, { useState, useEffect } from "react";
import { Printer } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import Navbar from "../components/Navbar";
import SummaryCards from "../components/SummaryCards";
import { api } from "../services/api";
import { today, displayDate, shiftDate, slots } from "../journal";

const tabs = { daily: "Daily", monthToDate: "Month-to-date", monthly: "Previous month" };

function period(date, tab) {
    if (tab === "daily") return [date];
    const first = date.slice(0, 8) + "01";
    const end = tab === "monthly" ? shiftDate(first, -1) : date;
    return Array.from({ length: Number(end.slice(-2)) }, (_, i) =>
        end.slice(0, 8) + String(i + 1).padStart(2, "0"));
}

function Detail({ active, payload }) {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    return <div className="tip"><b>{row.title}</b>
        <p>{row.average} mg/dL</p>
        {row.count && <p>Low {row.lowest} · High {row.highest} · {row.count}/4</p>}
    </div>;
}

export default function Reports({ user, onLogout }) {
    const [date, setDate] = useState(today);
    const [tab, setTab] = useState("monthToDate");
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        setError("");
        setData(null);
        api("/reports?date=" + date).then(result => {
            if (active) setData(result);
        }).catch(err => {
            if (!active) return;
            if (err.status === 401) onLogout();
            else setError(err.message);
        });
        return () => { active = false; };
    }, [date, onLogout]);

    const daily = tab === "daily";
    const days = period(date, tab);
    const stats = data?.[tab];
    const rows = daily ? slots.map((title, i) => ({
        title, label: ["Fasting", "Breakfast", "Lunch", "Dinner"][i],
        average: stats?.readings.find(r => r.timeSlot === title)?.value ?? null
    })) : days.map(day => ({
        date: day, title: displayDate(day), label: day.slice(-2), average: null,
        ...stats?.trend.find(r => r.date === day)
    }));
    const capacity = days.length * 4;

    return <div className="journal reports">
        <Navbar user={user} onLogout={onLogout} />
        <main>
            <div className="tools">
                <h1>Glucose reports</h1>
                <input type="date" aria-label="Report date" value={date} min="1000-01-01" max={today()}
                    onChange={e => { if (e.target.value && e.target.validity.valid) setDate(e.target.value); }} />
                <button disabled={!stats} onClick={() => window.print()}><Printer size={17} /> Print report</button>
            </div>
            <div className="tabs">{Object.entries(tabs).map(([key, label]) =>
                <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}</div>
            <p className="range">{tabs[tab]} · {displayDate(days[0])}{!daily && " – " + displayDate(days.at(-1))}</p>
            {error ? <p role="alert">{error} <button onClick={() => location.reload()}>Retry</button></p>
                : !stats ? <p role="status">Loading reports…</p> : <>
                <SummaryCards stats={stats} capacity={capacity} />
                <section className="sheet">
                    <h2>{daily ? "Glucose by time slot" : "Daily average"} <small>mg/dL</small></h2>
                    {!stats.count ? <p>No readings recorded for this period. Choose another date to explore your journal.</p> :
                        <ResponsiveContainer width="100%" height={245}>
                            <AreaChart data={rows} margin={{ top: 18, right: 28, bottom: 0, left: -15 }}>
                                <defs><linearGradient id="mint" x2="0" y2="1">
                                    <stop stopColor="#28b59c" stopOpacity=".3" />
                                    <stop offset="100%" stopColor="#28b59c" stopOpacity="0" />
                                </linearGradient></defs>
                                <CartesianGrid vertical={false} strokeDasharray="4 5" stroke="#dae6e6" />
                                <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} minTickGap={14} />
                                <YAxis domain={["auto","auto"]} fontSize={12} tickLine={false} axisLine={false} />
                                <Tooltip content={<Detail />} />
                                <Area dataKey="average" stroke="#08766d" strokeWidth={3} fill="url(#mint)"
                                    dot={{ r: 4, fill: "white", strokeWidth: 2 }} isAnimationActive={false} />
                            </AreaChart>
                        </ResponsiveContainer>}
                    {!daily && <p>{stats.trend.length} of {days.length} days recorded · {Math.round(stats.count / capacity * 100)}% of slots filled</p>}
                </section>
                {stats.count > 0 && <section className="sheet">
                    <h2>{daily ? "Daily readings" : "Daily breakdown"}</h2>
                    {daily ? rows.map(r => <div key={r.title} className="pair">{r.title}<b>{r.average ? r.average + " mg/dL" : "—"}</b></div>) :
                        <table><thead><tr>{["Date", "Average", "Highest", "Lowest", "Readings"].map(h => <th key={h}>{h}</th>)}</tr></thead>
                            <tbody>{[...rows].reverse().map(r => <tr key={r.date}>
                                <td><button onClick={() => { setDate(r.date); setTab("daily"); window.scrollTo(0,0); }}>{r.title}</button></td>
                                <td data-label="Avg">{r.average?.toFixed(1) ?? "—"}</td>
                                <td data-label="High">{r.highest ?? "—"}</td>
                                <td data-label="Low">{r.lowest ?? "—"}</td>
                                <td>{r.count ?? 0}/4</td>
                            </tr>)}</tbody>
                        </table>}
                </section>}
            </>}
        </main>
    </div>;
}
