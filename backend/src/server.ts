import dotenv from "dotenv"
dotenv.config()

import app from "./app"

const PORT = Number(process.env.PORT) || 3001
const HOST = process.env.HOST || "0.0.0.0"

const server = app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`)
})

server.on("error", (err) => {
  console.error("HTTP server failed to start:", err)
})