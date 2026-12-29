import { createHash } from "crypto"
import {
  DeleteCommand,
  GetCommand,
  UpdateCommand
} from "@aws-sdk/lib-dynamodb"

import { db } from "../config/dynamodb"

const TABLE =
  process.env.AUTH_RATE_LIMIT_TABLE_NAME || "AuthRateLimits"

const WINDOW_SECONDS = 15 * 60
const MAX_FAILED_ATTEMPTS = 5

export class LoginRateLimitError extends Error {
  constructor() {
    super("Too many failed login attempts. Try again later.")
    this.name = "LoginRateLimitError"
  }
}

const getRateLimitKey = (
  phone: string
) => {
  const window = Math.floor(
    Date.now() / 1000 / WINDOW_SECONDS
  )

  return createHash("sha256")
    .update(`${phone.trim()}:${window}`)
    .digest("hex")
}

export const assertLoginAllowed = async (
  phone: string
) => {
  const rateLimitKey = getRateLimitKey(phone)
  const response = await db.send(
    new GetCommand({
      TableName: TABLE,
      Key: { rateLimitKey },
      ConsistentRead: true
    })
  )

  if (
    Number(response.Item?.attempts || 0) >=
    MAX_FAILED_ATTEMPTS
  ) {
    throw new LoginRateLimitError()
  }
}

export const recordFailedLogin = async (
  phone: string
) => {
  const now = Math.floor(Date.now() / 1000)
  const rateLimitKey = getRateLimitKey(phone)
  const expiresAt =
    (Math.floor(now / WINDOW_SECONDS) + 1) *
    WINDOW_SECONDS

  try {
    await db.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { rateLimitKey },
        UpdateExpression:
          "SET expiresAt = :expiresAt ADD attempts :increment",
        ConditionExpression:
          "attribute_not_exists(attempts) OR attempts < :maxAttempts",
        ExpressionAttributeValues: {
          ":expiresAt": expiresAt,
          ":increment": 1,
          ":maxAttempts": MAX_FAILED_ATTEMPTS
        }
      })
    )
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "ConditionalCheckFailedException"
    ) {
      throw new LoginRateLimitError()
    }

    throw error
  }
}

export const clearLoginFailures = async (
  phone: string
) => {
  await db.send(
    new DeleteCommand({
      TableName: TABLE,
      Key: {
        rateLimitKey: getRateLimitKey(phone)
      }
    })
  )
}
