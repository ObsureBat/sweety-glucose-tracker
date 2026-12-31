const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
    const token = req.cookies.token;
    if (!token) {
        return res.status(401).json({ message: "Please log in first." });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET, {
            algorithms: ["HS256"]
        });
        if (!Number.isInteger(decoded.userId) || decoded.userId < 1 || !decoded.exp) {
            return res.status(401).json({ message: "Invalid session." });
        }
        req.userId = decoded.userId;
    } catch {
        return res.status(401).json({ message: "Invalid or expired session." });
    }
    next();
}

module.exports = authMiddleware;
