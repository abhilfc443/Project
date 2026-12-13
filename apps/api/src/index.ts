import mongoose from "mongoose";
import { z } from "zod";
import { mongo } from "./store.js";
import { app } from "./server.js";
const config = z
  .object({
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    JWT_SECRET: z.string().min(40),
    WEB_ORIGIN: z.url().default("http://localhost:5173"),
    PORT: z.coerce.number().default(3030),
  })
  .parse(process.env);
await mongoose.connect(config.MONGODB_URI);
app(mongo, config.JWT_SECRET, config.WEB_ORIGIN).listen(config.PORT);
