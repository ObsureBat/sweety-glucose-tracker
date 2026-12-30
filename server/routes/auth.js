const express = require("express");
const bcrypt = require("bcrypt");
const pool = require("../db");

const router = express.Router();

router.post("/register", async (req, res) => {
    const { name, email, password } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({ message: "Please enter your name." });
    }
    if (name.trim().length > 100) {
        return res.status(400).json({ message: "Name cannot exceed 100 characters." });
    }
    if (typeof email !== "string" || !email.trim()) {
        return res.status(400).json({ message: "Please enter your email." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (cleanEmail.length > 255 || !emailPattern.test(cleanEmail)) {
        return res.status(400).json({ message: "Please enter a valid email address." });
    }

    if (typeof password !== "string" || !password.trim()) {
        return res.status(400).json({ message: "Please enter your password." });
    }
    if (password.length < 8) {
        return res.status(400).json({ message: "Password must contain at least 8 characters." });
    }
    if (Buffer.byteLength(password, "utf8") > 72) {
        return res.status(400).json({ message: "Password is too long." });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 12);
        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash)
             VALUES ($1, $2, $3)
             ON CONFLICT (email) DO NOTHING
             RETURNING id, name, email`,
            [name.trim(), cleanEmail, hashedPassword]
        );

        if (result.rowCount === 0) {
            return res.status(409).json({ message: "Email already registered." });
        }

        res.status(201).json({
            message: "Registration successful.",
            user: result.rows[0]
        });
    } catch (error) {
        console.error("Registration failed:", error.code);
        res.status(500).json({ message: "Could not register. Please try again." });
    }
});

module.exports = router;
