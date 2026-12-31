const express = require("express");
const pool = require("../db");
const authMiddleware = require("../middleware/authMiddleware");
const dateError = require("../utils/dateValidation");

const router = express.Router();
router.use(authMiddleware);

const slots = ["Morning (fasting)", "After breakfast", "After lunch", "After dinner"];

const fields = `id, to_char(reading_date, 'YYYY-MM-DD') AS date,
                time_slot AS "timeSlot", glucose_value AS value`;

function validateReading(req, res, next) {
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

    next();
}

function validateId(req, res, next) {
    const { id } = req.params;
    // PostgreSQL SERIAL uses a positive 32-bit integer.
    if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
        return res.status(400).json({ message: "Invalid reading ID." });
    }
    next();
}

router.post("/", validateReading, async (req, res) => {
    const { date, timeSlot, value } = req.body;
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
    const { date, from, to, timeSlot, sort, page, limit } = req.query;
    for (const day of [date, from, to]) {
        if (day === undefined) continue;
        const error = dateError(day);
        if (error) return res.status(400).json({ message: error });
    }
    if (from && to && from > to) {
        return res.status(400).json({ message: "Start date must be on or before the end date." });
    }
    if (timeSlot !== undefined && !slots.includes(timeSlot)) {
        return res.status(400).json({ message: "Invalid time slot." });
    }

    const paged = page !== undefined || limit !== undefined;
    const currentPage = Number(page ?? 1);
    const size = Number(limit ?? 20);
    for (const number of [page, limit]) {
        if (number !== undefined && (typeof number !== "string" || !/^[1-9][0-9]{0,8}$/.test(number))) {
            return res.status(400).json({ message: "Use positive integers for page and limit." });
        }
    }
    if (size > 100) return res.status(400).json({ message: "Limit cannot exceed 100." });

    const slotOrder = "array_position($6::text[], time_slot::text)";
    const newest = `reading_date DESC, ${slotOrder} DESC`;
    const orders = {
        newest,
        oldest: `reading_date ASC, ${slotOrder} ASC`,
        highest: `glucose_value DESC, ${newest}`,
        lowest: `glucose_value ASC, ${newest}`
    };
    if (sort !== undefined && (typeof sort !== "string" || !Object.hasOwn(orders, sort))) {
        return res.status(400).json({ message: "Invalid sort order." });
    }
    // Keep the dashboard in morning-to-dinner order.
    const order = sort ? orders[sort] : paged ? newest : `reading_date DESC, ${slotOrder}`;
    const where = `FROM readings WHERE user_id = $1
        AND ($2::date IS NULL OR reading_date = $2)
        AND ($3::date IS NULL OR reading_date >= $3)
        AND ($4::date IS NULL OR reading_date <= $4)
        AND ($5::text IS NULL OR time_slot = $5)`;
    const args = [req.userId, date, from, to, timeSlot];
    const result = await pool.query(
        `SELECT ${fields} ${where} ORDER BY ${order}, id
         LIMIT $7 OFFSET $8`,
        [...args, slots, paged ? size : null, (currentPage - 1) * size]
    );
    res.set("Cache-Control", "no-store");
    if (!paged) return res.json(result.rows);

    const count = await pool.query(`SELECT COUNT(*)::int AS total ${where}`, args);
    const totalReadings = count.rows[0].total;
    res.json({
        readings: result.rows,
        pagination: { currentPage, limit: size, totalReadings, totalPages: Math.ceil(totalReadings / size) }
    });
});

router.put("/:id", validateId, validateReading, async (req, res) => {
    const { date, timeSlot, value } = req.body;
    try {
        const result = await pool.query(
            `UPDATE readings
             SET reading_date = $1, time_slot = $2, glucose_value = $3
             WHERE id = $4 AND user_id = $5
             RETURNING ${fields}`,
            [date, timeSlot, value, req.params.id, req.userId]
        );
        if (!result.rowCount) {
            return res.status(404).json({ message: "Reading not found." });
        }
        res.json(result.rows[0]);
    } catch (error) {
        // PostgreSQL rejects moving a reading into an occupied slot.
        if (error.code === "23505") {
            return res.status(409).json({
                message: `You already have a reading for ${timeSlot} on this date.`
            });
        }
        throw error;
    }
});

router.delete("/:id", validateId, async (req, res) => {
    const result = await pool.query(
        "DELETE FROM readings WHERE id = $1 AND user_id = $2",
        [req.params.id, req.userId]
    );
    if (!result.rowCount) {
        return res.status(404).json({ message: "Reading not found." });
    }
    res.json({ message: "Reading deleted successfully." });
});

router.use((error, req, res, next) => {
    console.error("Readings request failed:", error.code);
    res.status(500).json({ message: "Could not process readings. Please try again." });
});

module.exports = router;
