import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { api } from "../services/api";
import { slots, today, displayDate } from "../journal";

export default function ReadingDialog({ action, reading, rows, close, saved, onLogout }) {
    const ref = useRef(null);
    const [date, setDate] = useState(reading.date);
    const [slot, setSlot] = useState(reading.timeSlot);
    const [value, setValue] = useState(reading.value ?? "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const removing = action === "delete";
    const editing = action === "edit";

    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    function taken(name) {
        return date === reading.date && rows.some(row => row.timeSlot === name && row.id !== reading.id);
    }

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        if (!removing) {
            if (!date || date < "1000-01-01") return setError("Please enter a valid date.");
            if (date > today()) return setError("Date cannot be in the future.");
            if (taken(slot)) return setError("Choose an available time slot.");
            if (!String(value).trim()) return setError("Please enter a glucose value.");
            if (!/^\d+$/.test(value) || Number(value) < 40 || Number(value) > 600) {
                return setError("Enter a whole number between 40 and 600 mg/dL.");
            }
        }
        setBusy(true);
        setError("");
        try {
            if (removing) {
                await api("/readings/" + reading.id, undefined, "DELETE");
                saved(date, "Reading deleted");
            } else {
                const body = { date, timeSlot: slot, value: Number(value) };
                if (editing) await api("/readings/" + reading.id, body, "PUT");
                else await api("/readings", body);
                saved(date, editing ? "Reading updated" : "Reading saved");
            }
        } catch (err) {
            if (err.status === 401) onLogout();
            else setError(err.message);
            setBusy(false);
        }
    }

    return (
        <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => busy ? e.preventDefault() : close()}>
            <form onSubmit={submit} noValidate>
                <button type="button" className="close" aria-label="Close" disabled={busy} onClick={close}><X size={20} /></button>
                <h2 id="dialog-title">{removing ? "Delete reading?" : editing ? "Edit reading" : "Add reading"}</h2>
                {removing ? <p>This will permanently delete your {slot} reading of {value} mg/dL for {displayDate(date)}.</p> :
                    <>
                        <label htmlFor="date">Date</label>
                        <input id="date" type="date" value={date} max={today()} onChange={e => setDate(e.target.value)} />
                        <label htmlFor="slot">Time slot</label>
                        <select id="slot" value={slot} onChange={e => setSlot(e.target.value)}>
                            {slots.map(name => <option key={name} disabled={taken(name)}>{name}</option>)}
                        </select>
                        <label htmlFor="glucose">Blood glucose (mg/dL)</label>
                        <input id="glucose" inputMode="numeric" placeholder="Enter a whole number from 40 to 600"
                            value={value} onChange={e => setValue(e.target.value)} />
                    </>}
                {error && <p role="alert">{error}</p>}
                <footer>
                    <button type="button" disabled={busy} onClick={close}>Cancel</button>
                    <button className={removing ? "primary danger" : "primary"} disabled={busy}>
                        {busy ? "Please wait…" : removing ? "Delete" : editing ? "Update reading" : "Save reading"}
                    </button>
                </footer>
            </form>
        </dialog>
    );
}
