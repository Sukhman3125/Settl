import ms from "ms";
import * as config from "../config/config.js";

const isProduction = process.env.NODE_ENV === "production";

export const accessTokenOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: ms(config.JWT_TOKENS.ACCESS.EXPIRY), 
};

export const refreshTokenOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: ms(config.JWT_TOKENS.REFRESH.EXPIRY), 
};