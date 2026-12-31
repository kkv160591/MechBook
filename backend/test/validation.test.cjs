const assert = require("node:assert/strict")
const test = require("node:test")
const { body } = require("express-validator")

process.env.RAZORPAY_KEY_ID = "test_key"
process.env.RAZORPAY_KEY_SECRET = "test_secret"

const {
  validateJobPayload,
  validateJobStatus,
  validateWorkerAssignment,
} = require("../dist/validators/job.validation")
const {
  validatePaymentVerification,
  validatePlanOrder,
} = require("../dist/validators/subscription.validator")
const {
  validateCreateWorker,
  validateUpdateWorker,
} = require("../dist/validators/worker.validation")
const {
  validateGSTSettings,
  validateGSTMiddleware,
  validateInvoiceSettings,
  validateNotificationSettings,
} = require("../dist/middleware/settings.validator")
const { db } = require("../dist/config/dynamodb")
const {
  validateRequest,
} = require("../dist/middleware/validation.middleware")
const {
  InvalidJobWorkerError,
  validateWorkerAssignment: validateWorkerReference,
} = require("../dist/services/job.service")

process.env.WORKERS_TABLE_NAME = "Workers"

const runMiddleware = (middleware, body, params = {}) => {
  const result = {
    statusCode: 200,
    responseBody: undefined,
    nextCalled: false,
  }
  const res = {
    status(code) {
      result.statusCode = code
      return this
    },
    json(payload) {
      result.responseBody = payload
      return this
    },
  }
  const req = { body, params }

  middleware(req, res, () => {
    result.nextCalled = true
  })

  result.request = req
  return result
}

const validJob = () => ({
  customerId: "customer-1",
  customerName: "Customer",
  phone: "9876543210",
  customerAddress: "",
  vehicleNumber: "KA01AB1234",
  vehicleBrand: "Honda",
  vehicleModel: "Activa",
  vehicleType: "2-Wheeler",
  odometer: "",
  workerId: null,
  workerName: "",
  priority: "Normal",
  deliveryDate: "",
  laborCost: 100,
  discount: 0,
  discountType: "amount",
  totalAmount: 100,
  complaint: "",
  inspectionNotes: "",
  services: [{
    serviceId: null,
    name: "Oil change",
    quantity: 1,
    estimatedPrice: 100,
    actualPrice: 100,
  }],
  parts: [],
})

test("shared validation middleware preserves field error responses", async () => {
  const req = { body: { email: "invalid" } }
  await body("email")
    .isEmail()
    .withMessage("Email format is invalid")
    .run(req)

  const result = {
    statusCode: 200,
    responseBody: undefined,
    nextCalled: false,
  }
  const res = {
    status(code) {
      result.statusCode = code
      return this
    },
    json(payload) {
      result.responseBody = payload
      return this
    },
  }

  validateRequest(req, res, () => {
    result.nextCalled = true
  })

  assert.equal(result.statusCode, 400)
  assert.deepEqual(result.responseBody, {
    success: false,
    message: "Email format is invalid",
    errors: [{
      field: "email",
      message: "Email format is invalid",
    }],
  })
  assert.equal(result.nextCalled, false)
})

test("job validation accepts mobile payload and strips protected fields", () => {
  const payload = { ...validJob(), garageId: "other-garage", status: "delivered" }
  const result = runMiddleware(validateJobPayload, payload)

  assert.equal(result.nextCalled, true)
  assert.equal(result.request.body.garageId, undefined)
  assert.equal(result.request.body.status, undefined)
  assert.equal(result.request.body.services[0].actualPrice, 100)
})

test("job validation rejects invalid amounts, item quantities, and statuses", () => {
  const invalidAmount = runMiddleware(
    validateJobPayload,
    { ...validJob(), totalAmount: Infinity }
  )
  assert.equal(invalidAmount.statusCode, 400)
  assert.match(invalidAmount.responseBody.errors.totalAmount, /between/)

  const invalidQuantity = runMiddleware(
    validateJobPayload,
    {
      ...validJob(),
      parts: [{
        name: "Brake pad",
        quantity: 0,
        unitPrice: 25,
      }],
    }
  )
  assert.equal(invalidQuantity.statusCode, 400)
  assert.match(
    invalidQuantity.responseBody.errors["parts.0.quantity"],
    /integer/
  )

  const invalidStatus = runMiddleware(
    validateJobStatus,
    { status: "not-a-status" }
  )
  assert.equal(invalidStatus.statusCode, 400)

  const normalizedStatus = runMiddleware(
    validateJobStatus,
    { status: "in_progress" }
  )
  assert.equal(normalizedStatus.request.body.status, "progress")

  const missingWorker = runMiddleware(validateWorkerAssignment, {})
  assert.equal(missingWorker.statusCode, 400)
})

test("invoice settings preserve false values and reject non-finite amounts", () => {
  const payload = {
    showGarageLogo: false,
    showGSTNumber: true,
    showGarageAddress: false,
    showCustomerAddress: true,
    showVehicleDetails: false,
    showPaymentDetails: true,
    defaultLaborCost: 0,
    defaultDiscount: 0,
    defaultDiscountType: "percentage",
    defaultWarranty: "",
    footerNote: "",
    terms: "",
  }

  const valid = validateInvoiceSettings(payload)
  assert.equal(valid.valid, true)
  assert.equal(valid.data.showGarageLogo, false)
  assert.equal(valid.data.showGarageAddress, false)

  const invalid = validateInvoiceSettings({
    ...payload,
    defaultLaborCost: Infinity,
  })
  assert.equal(invalid.valid, false)
  assert.ok(invalid.errors.defaultLaborCost)
})

test("GST settings allow disabled GST and preserve the full configuration", () => {
  const disabled = {
    enabled: false,
    gstNumber: "",
    defaultRate: 18,
    applyMode: "invoice",
  }

  const valid = validateGSTSettings(disabled)
  assert.equal(valid.valid, true)
  assert.deepEqual(valid.data, disabled)

  const middlewareResult = runMiddleware(validateGSTMiddleware, disabled)
  assert.equal(middlewareResult.nextCalled, true)
  assert.deepEqual(middlewareResult.request.body, disabled)

  const enabled = validateGSTSettings({
    enabled: true,
    gstNumber: "29abcde1234f1z5",
    defaultRate: "12",
    applyMode: "line-item",
  })
  assert.equal(enabled.valid, true)
  assert.deepEqual(enabled.data, {
    enabled: true,
    gstNumber: "29ABCDE1234F1Z5",
    defaultRate: 12,
    applyMode: "line-item",
  })
})

test("enabled GST requires a valid GSTIN", () => {
  const missing = validateGSTSettings({
    enabled: true,
    gstNumber: "",
    defaultRate: 18,
    applyMode: "invoice",
  })
  assert.equal(missing.valid, false)
  assert.equal(missing.errors.gstNumber, "GST number is required")

  const invalid = validateGSTSettings({
    enabled: true,
    gstNumber: "invalid",
    defaultRate: 18,
    applyMode: "invoice",
  })
  assert.equal(invalid.valid, false)
  assert.ok(invalid.errors.gstNumber)
})

test("notification settings reject blank or incomplete reminder values", () => {
  const invalid = validateNotificationSettings({
    enabled: true,
    customer: {
      enabled: true,
      daysBeforeDue: "",
      kmBeforeDue: 100,
    },
    garageOwner: {
      enabled: true,
      daysBeforeDue: 30,
      kmBeforeDue: 500,
    },
    vehicleRules: [],
  })

  assert.equal(invalid.valid, false)
  assert.ok(invalid.errors["customer.daysBeforeDue"])
})

test("subscription payloads normalize values and validate signatures", () => {
  const order = runMiddleware(validatePlanOrder, {
    planCode: " basic ",
    billingCycle: "monthly",
    ignored: "value",
  })
  assert.equal(order.nextCalled, true)
  assert.deepEqual(order.request.body, {
    planCode: "BASIC",
    billingCycle: "MONTHLY",
  })

  const verification = runMiddleware(validatePaymentVerification, {
    razorpay_order_id: "order_valid123",
    razorpay_payment_id: "pay_valid123",
    razorpay_signature: "not-a-signature",
  })
  assert.equal(verification.statusCode, 400)
  assert.ok(verification.responseBody.errors.razorpay_signature)
})

test("worker validation rejects malformed bodies and normalizes valid fields", () => {
  const malformed = runMiddleware(validateCreateWorker, null)
  assert.equal(malformed.statusCode, 400)

  const valid = runMiddleware(validateCreateWorker, {
    name: "  Alex  ",
    role: "  Mechanic ",
    phone: " 9876543210 ",
    pin: "1234",
    garageId: "untrusted",
  })
  assert.equal(valid.nextCalled, true)
  assert.deepEqual(valid.request.body, {
    name: "Alex",
    role: "Mechanic",
    phone: "9876543210",
    pin: "1234",
  })

  const incomplete = runMiddleware(validateUpdateWorker, {})
  assert.equal(incomplete.statusCode, 400)
})

test("jobs can only be assigned to workers in the same garage", async () => {
  const originalSend = db.send
  let lookupCount = 0
  db.send = async () => {
    lookupCount += 1
    return {
      Item: {
        workerId: { S: "worker-1" },
        garageId: { S: "garage-1" },
        name: { S: "Alex" },
        role: { S: "Mechanic" },
        phone: { S: "9876543210" },
      },
    }
  }

  try {
    assert.equal(
      await validateWorkerReference("garage-1", "garage-1"),
      null
    )
    assert.equal(lookupCount, 0)
    assert.equal(
      (await validateWorkerReference("garage-1", "worker-1")).name,
      "Alex"
    )

    db.send = async () => ({
      Item: {
        workerId: { S: "worker-2" },
        garageId: { S: "garage-2" },
        name: { S: "Other garage worker" },
      },
    })
    await assert.rejects(
      validateWorkerReference("garage-1", "worker-2"),
      InvalidJobWorkerError
    )
    db.send = async () => ({})
    await assert.rejects(
      validateWorkerReference("garage-1", "missing-worker"),
      InvalidJobWorkerError
    )
  } finally {
    db.send = originalSend
  }
})
