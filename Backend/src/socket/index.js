import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import * as config from "../config/config.js";
import { User } from "../modules/user/user.model.js";
import { registerNotebookSocket } from "../modules/notebook/notebook.socket.js";

let ioInstance = null;

function parseCookies(cookieHeader = "") {
    const cookies = {};
    if (!cookieHeader) return cookies;

    for (const pair of cookieHeader.split(";")) {
        const index = pair.indexOf("=");
        if (index === -1) continue;
        const key = pair.slice(0, index).trim();
        const value = pair.slice(index + 1).trim();
        if (key) {
            try {
                cookies[key] = decodeURIComponent(value);
            } catch {
                cookies[key] = value;
            }
        }
    }

    return cookies;
}

export function initSocket(httpServer) {
    ioInstance = new Server(httpServer, {
        cors: {
            origin: config.CORS_ORIGIN,
            credentials: true,
        },
    });

    ioInstance.use(async (socket, next) => {
        try {
            const cookies = parseCookies(socket.handshake.headers?.cookie);
            const authHeader = socket.handshake.headers?.authorization;
            const bearerToken = authHeader?.startsWith("Bearer ")
                ? authHeader.slice(7).trim()
                : null;

            const token =
                cookies.accessToken ||
                socket.handshake.auth?.token ||
                bearerToken;

            if (!token) {
                return next(new Error("Unauthorized: missing access token"));
            }

            const decoded = jwt.verify(token, config.JWT_TOKENS.ACCESS.SECRET);
            const user = await User.findById(decoded._id).select("_id username email");

            if (!user) {
                return next(new Error("Unauthorized: invalid access token"));
            }

            socket.user = user;
            return next();
        } catch {
            return next(new Error("Unauthorized: invalid or expired access token"));
        }
    });

    ioInstance.on("connection", (socket) => {
        const userRoom = `user:${socket.user._id.toString()}`;
        socket.join(userRoom);

        registerNotebookSocket(ioInstance, socket);
    });

    return ioInstance;
}

export function getIO() {
    return ioInstance;
}
