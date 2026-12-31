import express from "express"
import cors from "cors"
import { randomUUID } from "crypto"

import authRoutes
  from "./routes/auth.routes"

import customerRoutes
  from "./routes/customer.routes"

import inventoryRoutes
  from "./routes/inventory.routes"

import garageRoutes
  from "./routes/garage.routes"

import workerRoutes
  from "./routes/worker.routes"

import serviceRoutes
  from "./routes/service.routes"

import settingsRoutes
  from "./routes/settings.routes"

import jobRoutes 
  from "./routes/job.routes"

import subscriptionRoutes
  from "./routes/subscription.routes"

import notificationRoutes 
  from "./routes/notification.routes"
import { errorHandler, notFoundHandler } from "./middleware/error.middleware"

const app = express()
const configuredCorsOrigins = new Set(
  (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
)
const allowLocalCorsOrigins =
  process.env.NODE_ENV !== "production" &&
  !process.env.AWS_LAMBDA_FUNCTION_NAME

const isLoopbackOrigin = (origin: string) => {
  try {
    const url = new URL(origin)
    return (
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
  } catch {
    return false
  }
}

app.use((req, res, next) => {
  const incomingRequestId = req.get("x-request-id")
  const requestId =
    incomingRequestId &&
    /^[A-Za-z0-9._-]{1,80}$/.test(incomingRequestId)
      ? incomingRequestId
      : randomUUID()
  const startedAt = Date.now()
  res.locals.requestId = requestId
  res.setHeader("x-request-id", requestId)

  res.on("finish", () => {
    console.info(JSON.stringify({
      level: "info",
      event: "http.request_completed",
      requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
    }))
  })

  next()
})

app.use(
  cors({
    origin: (origin, callback) => {
      callback(
        null,
        !origin ||
          configuredCorsOrigins.has(origin) ||
          (allowLocalCorsOrigins && isLoopbackOrigin(origin))
      )
    },
    exposedHeaders: ["x-request-id"],
  })
)

/*
|--------------------------------------------------------------------------
| RAZORPAY WEBHOOK RAW BODY
|--------------------------------------------------------------------------
|
| MUST COME BEFORE express.json()
|
*/

app.use(
  "/api/subscription/payment/webhook",
  express.raw({
    type:
      "application/json"
  })
)


/*
|--------------------------------------------------------------------------
| NORMAL JSON REQUESTS
|--------------------------------------------------------------------------
*/

app.use(express.json())

app.get(
  "/",
  (_req, res) => {

    res.json({
      message:
        "GarageBook API Running",
      localOnly:
        process.env.MECHBOOK_LOCAL_ONLY === "true"

    })

  }
)

app.use(
  "/auth",
  authRoutes
)

app.use(
  "/api/customers",
  customerRoutes
)

app.use(
  "/api/inventory",
  inventoryRoutes
)

app.use(
  "/api/garage",
  garageRoutes
)

app.use(
  "/api/workers",
  workerRoutes
)

app.use(
  "/api/services",
  serviceRoutes
)

app.use(
  "/api/settings",
  settingsRoutes
)

app.use(
  "/jobs",
  jobRoutes
)

app.use(
  "/api/subscription",
  subscriptionRoutes
)

app.use(
  "/api/notifications",
  notificationRoutes
)

app.use(notFoundHandler)
app.use(errorHandler)

export default app