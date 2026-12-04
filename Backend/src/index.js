import dotenv from "dotenv/config";
import http from "node:http";
import connectDB from "./db/mongoDB.js";
import { app } from "./app.js";
import * as config from "./config/config.js";
import { connectRedis } from "./db/redis.js";
import { initSocket } from "./socket/index.js";

connectDB()
.then(async()=>{
    await connectRedis();
    const port = config.PORT;
    const server = http.createServer(app);
    initSocket(server);
    server.listen(port, ()=>{
        console.log(`server running at port: ${port}`);
    });
})
.catch((err)=>{
    console.log("MongoDB connection failed ", err);
});