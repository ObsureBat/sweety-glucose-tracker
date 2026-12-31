const express = require("express");
const pool = require("../db");
const authMiddleware = require("../middleware/authMiddleware");
const dateError = require("../utils/dateValidation");

const router = express.Router();

router.get("/", authMiddleware, async (req, res) => {
    const { date } = req.query;
    const error = dateError(date);
    if (error) return res.status(400).json({ message: error });

    // Anchor all three periods to the selected day, including across year boundaries.
    const query = `
        WITH dates AS (
            SELECT $2::date AS day, date_trunc('month', $2::date::timestamp)::date AS month_start
        ), periods AS (
            SELECT 'daily' AS name, day AS start_date, day AS end_date FROM dates
            UNION ALL
            SELECT 'monthToDate', month_start, day FROM dates
            UNION ALL
            SELECT 'monthly', (month_start - interval '1 month')::date, month_start - 1 FROM dates
        )
        SELECT p.name,
               (SELECT json_agg(d ORDER BY d.date)
                FROM (
                    SELECT reading_date AS date, COUNT(*)::int AS count,
                           MAX(glucose_value) AS highest, MIN(glucose_value) AS lowest,
                           ROUND(AVG(glucose_value), 1) AS average
                    FROM readings
                    WHERE user_id = $1 AND reading_date BETWEEN p.start_date AND p.end_date
                    GROUP BY reading_date
                ) d) AS trend,
               MAX(r.glucose_value) AS highest, MIN(r.glucose_value) AS lowest,
               ROUND(AVG(r.glucose_value), 1)::float AS average, COUNT(r.id)::int AS count,
               json_agg(json_build_object('timeSlot', r.time_slot, 'value', r.glucose_value)
                   ORDER BY CASE r.time_slot
                       WHEN 'Morning (fasting)' THEN 1
                       WHEN 'After breakfast' THEN 2
                       WHEN 'After lunch' THEN 3
                       WHEN 'After dinner' THEN 4
                   END
               ) FILTER (WHERE p.name = 'daily' AND r.id IS NOT NULL) AS readings
        FROM periods p
        LEFT JOIN readings r ON r.user_id = $1
            AND r.reading_date BETWEEN p.start_date AND p.end_date
        GROUP BY p.name, p.start_date, p.end_date`;

    try {
        const result = await pool.query(query, [req.userId, date]);
        const reports = {};
        for (const { name, readings, trend, ...stats } of result.rows) {
            reports[name] = stats;
            if (name === "daily") reports.daily.readings = readings || [];
            else reports[name].trend = trend || [];
        }
        res.set("Cache-Control", "no-store").json(reports);
    } catch (error) {
        console.error("Report request failed:", error.code);
        res.status(500).json({ message: "Could not load reports. Please try again." });
    }
});

module.exports = router;
