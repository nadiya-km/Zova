const jwt = require("jsonwebtoken");
const User = require("../models/User");

const auth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader) return res.status(401).json({ message: "No token provided" });

        const token = authHeader.split(" ")[1]; // "Bearer <token>"
        if (!token) return res.status(401).json({ message: "Invalid token" });

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId).select("-password");
        if (!user) return res.status(401).json({ message: "User not found" });

        req.user = user; // attach user to request
        next();
    } catch (err) {
        console.error("AUTH MIDDLEWARE ERROR:", err);
        res.status(401).json({ message: "Unauthorized" });
    }
};

module.exports = auth;