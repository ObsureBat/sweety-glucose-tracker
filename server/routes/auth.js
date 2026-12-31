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

const jwt = require("jsonwebtoken");
const authMiddleware = require("../middleware/authMiddleware");

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api"
};

router.post("/login", async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || !email.trim() ||
        typeof password !== "string" || !password.trim()) {
        return res.status(400).json({ message: "Email and password are required." });
    }

    try {
        const result = await pool.query(
            "SELECT id, name, email, password_hash FROM users WHERE email = $1",
            [email.trim().toLowerCase()]
        );
        const user = result.rows[0];
        if (!user || Buffer.byteLength(password) > 72 ||
            !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({ message: "Invalid email or password." });
        }

        const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
            algorithm: "HS256",
            expiresIn: "8h"
        });
        res.cookie("token", token, { ...cookieOptions, maxAge: 8 * 60 * 60 * 1000 });
        res.json({
            message: "Login successful.",
            user: { id: user.id, name: user.name, email: user.email }
        });
    } catch (error) {
        console.error("Login failed:", error.code);
        res.status(500).json({ message: "Could not log in. Please try again." });
    }
});

router.get("/me", authMiddleware, async (req, res) => {
    const result = await pool.query(
        "SELECT id, name, email FROM users WHERE id = $1",
        [req.userId]
    );
    if (!result.rows.length) {
        return res.status(401).json({ message: "Please log in again." });
    }
    res.set("Cache-Control", "no-store").json(result.rows[0]);
});

router.post("/logout", (req, res) => {
    res.clearCookie("token", cookieOptions);
    res.json({ message: "Logout successful." });
});

module.exports = router;
