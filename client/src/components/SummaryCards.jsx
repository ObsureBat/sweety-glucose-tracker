import React from "react";
import { Activity, TrendingUp, TrendingDown, ListChecks } from "lucide-react";

export default function SummaryCards({ rows }) {
    const values = rows.map(row => row.value);
    const count = values.length;
    const total = values.reduce((sum, value) => sum + value, 0);
    const cards = [
        ["Average", Activity, count ? (total / count).toFixed(1) : "—"],
        ["Highest", TrendingUp, count ? Math.max(...values) : "—"],
        ["Lowest", TrendingDown, count ? Math.min(...values) : "—"],
        ["Readings", ListChecks, count]
    ];
    return (
        <section className="stats" aria-label="Daily summary">
            {cards.map(([label, Icon, value]) => (
                <article key={label}>
                    <div><Icon size={19} />{label}</div>
                    <strong>{value}</strong>
                    <small>{label === "Readings" ? "/ 4" : "mg/dL"}</small>
                    {label === "Readings" && <progress aria-label="Daily progress" max="4" value={count} />}
                </article>
            ))}
        </section>
    );
}
