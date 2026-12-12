import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { CORS_ORIGIN } from "./config/config.js";
import authRoutes from "./modules/auth/auth.routes.js";
import notebookRoutes from "./modules/notebook/notebook.routes.js";
import transactionRoutes from "./modules/transaction/transaction.routes.js";

const app = express();
app.set("trust proxy", 1);
app.use(cors({
    origin: CORS_ORIGIN,
    credentials: true
}));

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/notebook", notebookRoutes);
app.use("/api/transaction", transactionRoutes);

export { app };