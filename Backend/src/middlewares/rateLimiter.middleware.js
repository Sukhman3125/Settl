import { DEFAULT_RATE } from "../config/rates.js";
import { redis } from "../db/redis.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const RATE_LIMIT_SCRIPT = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then
    redis.call("EXPIRE", KEYS[1], ARGV[1])
    return { count, tonumber(ARGV[1]) }
end
local ttl = redis.call("TTL", KEYS[1])
if ttl == -1 then
    redis.call("EXPIRE", KEYS[1], ARGV[1])
    ttl = tonumber(ARGV[1])
end
return { count, ttl }
`;

const rateLimiter = ({ Limit, WindowSeconds } = DEFAULT_RATE) => {
    return asyncHandler(async (req, res, next) => {
        if (!redis.isOpen) {
            return next();
        }

        const ip = req.ip || "unknown";
        const userId = req.user?._id;
        const routePath = req.originalUrl.split("?")[0].replace(/\/+$/, "") || "/";

        const identity = userId ? `userId:${userId}` : `ip:${ip}`;
        const key = `ratelimit:${identity}:${routePath}`;

        let count;
        let ttl;
        try {
            const result = await redis.eval(RATE_LIMIT_SCRIPT, {
                keys: [key],
                arguments: [String(WindowSeconds)],
            });
            count = Number(result[0]);
            ttl = Number(result[1]);
        } catch (err) {
            console.error("Rate limiter Redis error:", err);
            return next();
        }

        if (count > Limit) {
            if (ttl > 0) {
                res.set("Retry-After", String(ttl));
            }
            return res.status(429).json({
                success: false,
                message: "Too many requests, please try again later"
            });
        }

        next();
    });
};

export default rateLimiter;