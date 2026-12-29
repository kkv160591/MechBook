const assert = require("node:assert/strict")
const test = require("node:test")

process.env.CUSTOMERS_TABLE_NAME = "Customers"
process.env.JOBS_TABLE_NAME = "Jobs"

const { db } = require("../dist/config/dynamodb")
const {
  errorHandler,
  notFoundHandler,
} = require("../dist/middleware/error.middleware")
const { asyncHandler } = require("../dist/middleware/asyncHandler")
const { getCustomers } = require("../dist/services/customer.service")

test("async route failures are forwarded to Express error middleware", async () => {
  const failure = new Error("database unavailable")
  let forwardedError

  asyncHandler(async () => {
    throw failure
  })({}, {}, (error) => {
    forwardedError = error
  })

  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(forwardedError, failure)
})

test("the error middleware returns a safe 500 response and request ID", () => {
  const originalConsoleError = console.error
  const logEntries = []
  console.error = (entry) => logEntries.push(JSON.parse(entry))

  const response = {
    statusCode: undefined,
    body: undefined,
    locals: { requestId: "request-123" },
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }

  try {
    errorHandler(
      new Error("private backend details"),
      { method: "GET", path: "/api/customers" },
      response,
      () => {}
    )

    assert.equal(response.statusCode, 500)
    assert.deepEqual(response.body, {
      success: false,
      message: "Internal server error",
      requestId: "request-123",
    })
    assert.equal(logEntries[0].requestId, "request-123")
    assert.equal(logEntries[0].event, "http.request_failed")
  } finally {
    console.error = originalConsoleError
  }
})

test("malformed JSON errors keep their client status and safe message", () => {
  const response = {
    statusCode: undefined,
    body: undefined,
    locals: { requestId: "request-400" },
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }

  errorHandler(
    Object.assign(new Error("private parser details"), {
      status: 400,
      type: "entity.parse.failed",
    }),
    { method: "POST", path: "/api/customers" },
    response,
    () => {}
  )

  assert.equal(response.statusCode, 400)
  assert.equal(response.body.message, "Invalid JSON request body")
})

test("unknown routes receive a JSON 404 with a request ID", () => {
  const response = {
    statusCode: undefined,
    body: undefined,
    locals: { requestId: "request-404" },
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }

  notFoundHandler({}, response, () => {})

  assert.equal(response.statusCode, 404)
  assert.equal(response.body.requestId, "request-404")
})

test("customer listing fails instead of returning incomplete job totals", async () => {
  const originalSend = db.send
  let calls = 0
  db.send = async () => {
    calls += 1
    if (calls === 1) {
      return { Items: [] }
    }
    throw new Error("job lookup failed")
  }

  try {
    await assert.rejects(getCustomers("garage-1"), /job lookup failed/)
  } finally {
    db.send = originalSend
  }
})
