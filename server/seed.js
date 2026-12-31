const bcrypt = require("bcrypt");
const pool = require("./db");

const email = "demo@sweety.example";
const password = "SweetyDemo123!";
const slots = ["Morning (fasting)", "After breakfast", "After lunch", "After dinner"];

async function seed(db) {
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
    const created = await db.query(
        "INSERT INTO users(name,email,password_hash) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING",
        ["Alex Sharma", email, await bcrypt.hash(password, 12)]
    );
    const result = await db.query("SELECT * FROM users WHERE email = $1", [email]);
    const user = result.rows[0];
    if (user.name !== "Alex Sharma" || !await bcrypt.compare(password, user.password_hash)) {
        throw new Error("Demo email already in use. No data changed.");
    }

    let inserted = 0;
    for (let day = 0; day < 90; day++) {
        if (day % 13 === 7) continue;
        for (let i = 0; i < slots.length; i++) {
            if (day % 4 === 0 && i === 3) continue;
            const value = [95, 138, 150, 126][i] + (day * 17 + i * 5) % 29 - 12;
            const row = await db.query(
                `INSERT INTO readings(user_id, reading_date, time_slot, glucose_value)
                 VALUES ($1, $2::date - $3::int, $4, $5)
                 ON CONFLICT (user_id, reading_date, time_slot) DO NOTHING`,
                [user.id, today, day, slots[i], value]
            );
            inserted += row.rowCount;
        }
    }
    return { account: created.rowCount ? "created" : "reused", inserted, today };
}

async function run() {
    if (process.env.NODE_ENV === "production") throw new Error("Demo data is for local use only.");
    const db = await pool.connect();
    try {
        await db.query("BEGIN");
        const summary = await seed(db);
        await db.query("COMMIT");
        console.log(summary);
        console.log("Demo login:", email, password);
    } catch (error) {
        await db.query("ROLLBACK");
        throw error;
    } finally {
        db.release();
    }
}

if (require.main === module) {
    run().catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    }).finally(() => pool.end());
}

module.exports = seed;
