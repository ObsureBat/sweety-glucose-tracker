import React from "react";
import { Sunrise, Coffee, Sun, Moon, Pencil, Trash2 } from "lucide-react";
import { displayDate, slots } from "../journal";

export default function HistoryTable({ rows, sort, open }) {
    const grouped = sort === "newest" || sort === "oldest";
    return <table className="ledger">
        <thead><tr><th>Date</th><th>Time slot</th><th>Glucose</th><th>Actions</th></tr></thead>
        <tbody>{rows.map((row, i) => {
            const index = slots.indexOf(row.timeSlot);
            const Icon = [Sunrise, Coffee, Sun, Moon][index];
            const label = row.timeSlot + " on " + displayDate(row.date);
            return <tr key={row.id}>
                <td className={grouped && rows[i-1]?.date === row.date ? "repeat" : ""}>{displayDate(row.date)}</td>
                <td><span className={"period period" + index}><Icon size={17} />{row.timeSlot}</span></td>
                <td><strong>{row.value}</strong> <small>mg/dL</small></td>
                <td><button aria-label={"Edit " + label} onClick={() => open("edit", row)}><Pencil size={17} /></button>
                    <button aria-label={"Delete " + label} onClick={() => open("delete", row)}><Trash2 size={17} /></button></td>
            </tr>;
        })}</tbody>
    </table>;
}
