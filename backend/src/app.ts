import express from "express"
import cors from "cors"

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

const app = express()

app.use((req, res, next) => {
  console.log("[EXPRESS] Request received", {
    method: req.method,
    path: req.path,
    time: new Date().toISOString()
  })

  next()
})

app.use(cors())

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
        "GarageBook API Running"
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

export default app