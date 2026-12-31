import React, { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, CircleCheck } from "lucide-react";
import Navbar from "../components/Navbar";
import DailyReadings from "../components/DailyReadings";
import SummaryCards from "../components/SummaryCards";
import ReadingDialog from "../components/ReadingDialog";
import { api } from "../services/api";
import { today, displayDate, shiftDate, slots } from "../journal";
import "../dashboard.css";

export default function Dashboard({ user, onLogout }) {
    const [date, setDate] = useState(today);
    const [rows, setRows] = useState(null);
    const [error, setError] = useState("");
    const [dialog, setDialog] = useState(null);
    const [notice, setNotice] = useState("");
    const [revision, setRevision] = useState(0);

    useEffect(() => {
        let active = true;
        api("/readings?date=" + date).then(data => {
            if (active) setRows(data);
        }).catch(err => {
            if (!active) return;
            if (err.status === 401) onLogout();
            else setError(err.message);
        });
        return () => { active = false; };
    }, [date, revision, onLogout]);

    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(""), 3000);
        return () => clearTimeout(timer);
    }, [notice]);

    function refresh(day) {
        setRows(null);
        setError("");
        setDate(day);
        setRevision(n => n + 1);
    }

    function open(action, reading) {
        setNotice("");
        setDialog({ action, reading });
    }

    function saved(day, message) {
        setDialog(null);
        refresh(day);
        setNotice(message);
    }

    const free = slots.find(slot => !rows?.some(row => row.timeSlot === slot));
    const hour = new Date().getHours();
    const greeting = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";

    return (
        <div className="journal">
            <Navbar user={user} onLogout={onLogout} />
            <main>
                <header>
                    <h1>Good {greeting}, {user.name.split(" ")[0]}!</h1>
                    <div className="datebar">
                        <button aria-label="Previous day" onClick={() => refresh(shiftDate(date, -1))}><ChevronLeft /></button>
                        <label className="picker">
                            <CalendarDays size={18} />{displayDate(date)}
                            <input type="date" aria-label="Select date" value={date} max={today()}
                                onChange={e => {
                                    const day = e.target.value;
                                    if (day && day <= today() && day >= "1000-01-01") refresh(day);
                                }} />
                        </label>
                        <button aria-label="Next day" disabled={date >= today()} onClick={() => refresh(shiftDate(date, 1))}><ChevronRight /></button>
                        {date !== today() && <button className="today" onClick={() => refresh(today())}>Today</button>}
                    </div>
                    <button className="primary add" disabled={!rows || !free} onClick={() => open("add", { date, timeSlot: free })}>
                        {free ? <><Plus size={19} />Add reading</> : <><CircleCheck size={19} />Day complete</>}
                    </button>
                </header>
                {error ? <p role="alert">{error} <button onClick={() => refresh(date)}>Try again</button></p>
                    : !rows ? <p role="status">Loading readings…</p> :
                    <>
                        <SummaryCards rows={rows} />
                        <DailyReadings rows={rows} date={date} open={open} />
                    </>}
                {notice && <div className="toast" role="status"><CircleCheck size={18} />{notice}</div>}
                {dialog && <ReadingDialog {...dialog} rows={rows} close={() => setDialog(null)}
                    saved={saved} onLogout={onLogout} />}
            </main>
        </div>
    );
}
