const crypto = require("crypto");
const express = require("express");
const { generateMovie } = require("../services/movieGenerator");

const router = express.Router();

const DEFAULT_SEED = "itransition-task6-seed-2026";

function isValidSeed(seed) {
    return (
        typeof seed === "string" &&
        seed.trim().length > 0 &&
        Buffer.byteLength(seed, "utf8") >= 6
    );
}


function parseNumericParam(rawValue, fallback) {
    if (rawValue === undefined) return fallback;
    if (typeof rawValue !== "string" || rawValue.trim() === "") return NaN;
    return Number(rawValue);
}

router.get("/", (req, res) => {
    try {
        const seed = req.query.seed || DEFAULT_SEED;
        const region = req.query.region || "en-US";
        const page = parseNumericParam(req.query.page, 1);
        const limit = parseNumericParam(req.query.limit, 10);
        const likes = parseNumericParam(req.query.likes, 0);
        const reviews = parseNumericParam(req.query.reviews, 0);

        if (!isValidSeed(seed)) {
            return res.status(400).json({
                success: false,
                message: "Seed must contain at least 48 bits of data.",
            });
        }

        if (!Number.isInteger(page) || page < 1) {
            return res.status(400).json({
                success: false,
                message: "Page must be a positive integer.",
            });
        }

        if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Limit must be between 1 and 100.",
            });
        }

        if (
            !Number.isFinite(likes) ||
            likes < 0 ||
            likes > 10 ||
            !Number.isFinite(reviews) ||
            reviews < 0 ||
            reviews > 10
        ) {
            return res.status(400).json({
                success: false,
                message: "Likes and reviews must be between 0 and 10.",
            });
        }

        const movies = Array.from({ length: limit }, (_, i) =>
            generateMovie(
                seed,
                region,
                (page - 1) * limit + i + 1,
                { likes, reviews }
            )
        );

        return res.status(200).json({
            success: true,
            seed,
            region,
            page,
            limit,
            likes,
            reviews,
            movies,
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
});

router.get("/random-seed", (req, res) => {
    const randomSeed = crypto.randomBytes(16).toString("hex");

    return res.status(200).json({
        success: true,
        seed: randomSeed,
    });
});

module.exports = router;
