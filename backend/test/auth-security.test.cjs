const assert = require("node:assert/strict")
const test = require("node:test")

process.env.AUTH_RATE_LIMIT_TABLE_NAME = "AuthRateLimits"
process.env.JWT_SECRET = "test-only-secret"

const { db } = require("../dist/config/dynamodb")
const {
  assertLoginAllowed,
  LoginRateLimitError,
  recordFailedLogin,
} = require("../dist/services/authRateLimit.service")
const { requireOwner } = require("../dist/middleware/auth.middleware")
const { isDevOtpLoggingEnabled } = require("../dist/services/sms.service")

test("login throttling enforces the failure cap atomically", async () => {
  const originalSend = db.send
  let updateCommand

  db.send = async (command) => {
    if (command.constructor.name === "GetCommand") {
      return { Item: { attempts: 5 } }
    }

    updateCommand = command
    const error = new Error("Conditional check failed")
    error.name = "ConditionalCheckFailedException"
    throw error
  }

  try {
    await assert.rejects(
      assertLoginAllowed("9876543210"),
      LoginRateLimitError
    )
    await assert.rejects(
      recordFailedLogin("9876543210"),
      LoginRateLimitError
    )

    assert.equal(
      updateCommand.input.ConditionExpression,
      "attribute_not_exists(attempts) OR attempts < :maxAttempts"
    )
    assert.equal(
      updateCommand.input.ExpressionAttributeValues[":maxAttempts"],
      5
    )
  } finally {
    db.send = originalSend
  }
})

test("owner-only routes reject workers", () => {
  const response = {
    statusCode: undefined,
    body: undefined,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
  let nextCalled = false

  requireOwner(
    { user: { role: "worker" } },
    response,
    () => {
      nextCalled = true
    }
  )

  assert.equal(response.statusCode, 403)
  assert.equal(nextCalled, false)
})

test("OTP console delivery cannot be enabled in Lambda or production", () => {
  const previousNodeEnv = process.env.NODE_ENV
  const previousLambdaName = process.env.AWS_LAMBDA_FUNCTION_NAME
  const previousLoggingFlag = process.env.ENABLE_DEV_OTP_LOGGING

  try {
    process.env.NODE_ENV = "development"
    process.env.ENABLE_DEV_OTP_LOGGING = "true"
    delete process.env.AWS_LAMBDA_FUNCTION_NAME
    assert.equal(isDevOtpLoggingEnabled(), true)

    process.env.AWS_LAMBDA_FUNCTION_NAME = "test-function"
    assert.equal(isDevOtpLoggingEnabled(), false)

    delete process.env.AWS_LAMBDA_FUNCTION_NAME
    process.env.NODE_ENV = "production"
    assert.equal(isDevOtpLoggingEnabled(), false)
  } finally {
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV
    } else {
      process.env.NODE_ENV = previousNodeEnv
    }
    if (previousLambdaName === undefined) {
      delete process.env.AWS_LAMBDA_FUNCTION_NAME
    } else {
      process.env.AWS_LAMBDA_FUNCTION_NAME = previousLambdaName
    }
    if (previousLoggingFlag === undefined) {
      delete process.env.ENABLE_DEV_OTP_LOGGING
    } else {
      process.env.ENABLE_DEV_OTP_LOGGING = previousLoggingFlag
    }
  }
})
