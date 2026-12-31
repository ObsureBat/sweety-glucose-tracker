const express = require("express");
const pool = require("../db");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();
router.use(authMiddleware);

const slots = ["Morning (fasting)", "After breakfast", "After lunch", "After dinner"];

function dateError(date) {
    if (typeof date !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) {
        return "Please enter a date in YYYY-MM-DD format.";
    }
    const parsed = new Date(date);
    if (isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
        return "Please enter a valid calendar date.";
    }
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
    if (date > today) return "Date cannot be in the future.";
}

const fields = `id, to_char(reading_date, 'YYYY-MM-DD') AS date,
                time_slot AS "timeSlot", glucose_value AS value`;

router.post("/", async (req, res) => {
    const { date, timeSlot, value } = req.body || {};
    const error = dateError(date);
    if (error) return res.status(400).json({ message: error });
    if (!slots.includes(timeSlot)) {
        return res.status(400).json({ message: "Please select a valid time slot." });
    }
    if (value == null || value === "") {
        return res.status(400).json({ message: "Please enter a glucose value." });
    }
    if (!Number.isInteger(value) || value < 40 || value > 600) {
        return res.status(400).json({ message: "Enter a whole number between 40 and 600 mg/dl." });
    }

    const result = await pool.query(
        `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, reading_date, time_slot) DO NOTHING
         RETURNING ${fields}`,
        [req.userId, date, timeSlot, value]
    );
    if (result.rows.length) {
        return res.status(201).json(result.rows[0]);
    }

    // A slot was already taken. Check whether the entire day is full.
    const count = await pool.query(
        "SELECT COUNT(*)::int AS total FROM readings WHERE user_id = $1 AND reading_date = $2",
        [req.userId, date]
    );
    const message = count.rows[0].total >= 4
        ? "You can add only 4 readings per day."
        : `You already have a reading for ${timeSlot} on this date.`;
    res.status(409).json({ message });
});

router.get("/", async (req, res) => {
    const { date } = req.query;
    if (date !== undefined) {
        const error = dateError(date);
        if (error) return res.status(400).json({ message: error });
    }
    const result = await pool.query(
        `SELECT ${fields} FROM readings
         WHERE user_id = $1 AND ($2::date IS NULL OR reading_date = $2)
         ORDER BY reading_date DESC, array_position($3::text[], time_slot::text)`,
        [req.userId, date, slots]
    );
    res.json(result.rows);
});

router.use((error, req, res, next) => {
    console.error("Readings request failed:", error.code);
    res.status(500).json({ message: "Could not process readings. Please try again." });
});

module.exports = router;
