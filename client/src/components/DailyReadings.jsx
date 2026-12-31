import React from "react";
import { Sunrise, Coffee, Sun, Moon, Pencil, Trash2, Plus } from "lucide-react";
import { slots } from "../journal";

const icons = [Sunrise, Coffee, Sun, Moon];

function Trend({ rows }) {
    const values = rows.map(row => row.value);
    const low = Math.max(0, Math.floor(Math.min(...values) / 20) * 20 - 20);
    const step = Math.max(10, Math.ceil((Math.max(...values) - low + 10) / 40) * 10);
    const points = rows.map(row => ({
        x: 56 + slots.indexOf(row.timeSlot) * 124,
        y: 206 - (row.value - low) * 44 / step,
        value: row.value
    }));
    // Only connect consecutive slots. A skipped meal leaves a gap.
    const segments = [];
    for (const point of points) {
        const previous = segments.at(-1)?.at(-1);
        if (!previous || point.x - previous.x > 124) segments.push([]);
        segments.at(-1).push(point);
    }

    return (
        <svg className="trend" viewBox="0 0 468 256" role="img" aria-label="Glucose by time slot, with values listed in daily readings">
            <defs>
                <linearGradient id="shade" x2="0" y2="1">
                    <stop stopColor="#29bc9f" stopOpacity=".25" />
                    <stop offset="1" stopColor="#29bc9f" stopOpacity="0" />
                </linearGradient>
            </defs>
            {[0,1,2,3,4].map(i => (
                <g key={i} transform={`translate(0 ${206 - i * 44})`}>
                    <text x="30" y="5" textAnchor="end">{low + step * i}</text>
                    <path d="M44 0 H450" stroke="#dce8e8" strokeDasharray="4 5" />
                </g>
            ))}
            {segments.map(segment => {
                const line = segment.map(point => point.x + "," + point.y).join(" ");
                return (
                    <g key={segment[0].x}>
                        <polygon points={segment[0].x + ",206 " + line + " " + segment.at(-1).x + ",206"} fill="url(#shade)" />
                        <polyline points={line} stroke="#08877a" strokeWidth="3" fill="none" />
                    </g>
                );
            })}
            {points.map(({ x, y, value }) => (
                <g key={x}>
                    <circle cx={x} cy={y} r="6" fill="white" stroke="#08877a" strokeWidth="3" />
                    <text x={x} y={y - 15} textAnchor="middle" className="point">{value}</text>
                </g>
            ))}
            {["Fasting", "Breakfast", "Lunch", "Dinner"].map((label, i) =>
                <text key={label} x={56 + i * 124} y="238" textAnchor="middle">{label}</text>)}
        </svg>
    );
}

export default function DailyReadings({ rows, date, open }) {
    return (
        <div className="panels">
            <section>
                <h2>Daily readings</h2>
                {slots.map((timeSlot, index) => {
                    const Icon = icons[index];
                    const row = rows.find(item => item.timeSlot === timeSlot);
                    return (
                        <div className="slot" key={timeSlot}>
                            <Icon size={20} />
                            <span>{timeSlot}</span>
                            {row ? <>
                                <strong>{row.value} <small>mg/dL</small></strong>
                                <button aria-label={"Edit " + timeSlot} onClick={() => open("edit", row)}><Pencil size={17} /></button>
                                <button aria-label={"Delete " + timeSlot} onClick={() => open("delete", row)}><Trash2 size={17} /></button>
                            </> : <button className="slotAdd" aria-label={"Add " + timeSlot}
                                onClick={() => open("add", { date, timeSlot })}><Plus size={16} />Add</button>}
                        </div>
                    );
                })}
            </section>
            <section>
                <h2>Glucose trend <small>mg/dL</small></h2>
                {rows.length ? <Trend rows={rows} /> :
                    <div className="empty">
                        <img src="/journal.svg" alt="" />
                        <strong>No readings for this day</strong>
                        <p>Add a reading to start your chart.</p>
                    </div>}
            </section>
        </div>
    );
}
