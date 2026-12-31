import React from "react";
import { Activity, TrendingUp, TrendingDown, ListChecks } from "lucide-react";

export default function SummaryCards({ rows = [], stats, capacity = 4 }) {
    const values = rows.map(row => row.value);
    const count = stats?.count ?? values.length;
    const total = values.reduce((sum, value) => sum + value, 0);
    const cards = [
        ["Average", Activity, count ? (stats?.average ?? total / count).toFixed(1) : "—"],
        ["Highest", TrendingUp, count ? stats?.highest ?? Math.max(...values) : "—"],
        ["Lowest", TrendingDown, count ? stats?.lowest ?? Math.min(...values) : "—"],
        ["Readings", ListChecks, count]
    ];
    return (
        <section className="stats" aria-label="Glucose summary">
            {cards.map(([label, Icon, value]) => (
                <article key={label}>
                    <div><Icon size={19} />{label}</div>
                    <strong>{value}</strong>
                    <small>{label === "Readings" ? "/ " + capacity : "mg/dL"}</small>
                    {label === "Readings" && <progress aria-label="Recording progress" max={capacity} value={count} />}
                </article>
            ))}
        </section>
    );
}
