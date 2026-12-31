const pool = require("./db");
const app = require("./app");
const PORT = process.env.PORT || 5000;

async function startServer() {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 32) {
        throw new Error("Set JWT_SECRET to at least 32 random characters.");
    }
    await pool.query("SELECT 1");
    console.log("Database connected successfully");

    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
}

startServer().catch((error) => {
    console.error("Server startup failed:", error.message);
    process.exit(1);
});
