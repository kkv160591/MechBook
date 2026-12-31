
import { DynamoDBClient } from "@aws-sdk/client-dynamodb"
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb"

const region = process.env.REGION || "ap-south-1"
const endpoint = process.env.DYNAMODB_ENDPOINT
const localOnly = process.env.MECHBOOK_LOCAL_ONLY === "true"

if (localOnly) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    throw new Error("Local-only mode cannot run in production or Lambda.")
  }

  if (!endpoint) {
    throw new Error("DYNAMODB_ENDPOINT must point to local DynamoDB in local-only mode.")
  }

  let endpointUrl: URL
  try {
    endpointUrl = new URL(endpoint)
  } catch {
    throw new Error("DYNAMODB_ENDPOINT must be a valid local URL in local-only mode.")
  }

  if (
    endpointUrl.protocol !== "http:" ||
    !["localhost", "127.0.0.1", "::1", "[::1]"].includes(endpointUrl.hostname)
  ) {
    throw new Error("Local-only mode refuses non-loopback DynamoDB endpoints.")
  }
}

const client = new DynamoDBClient({
  region,

  // Local DynamoDB only. In AWS, omit the endpoint
  // and credentials so Lambda uses its IAM execution role.
  ...(endpoint
    ? {
        endpoint,
        credentials: {
          accessKeyId: "local",
          secretAccessKey: "local",
        },
      }
    : {}),
})

export const db = DynamoDBDocumentClient.from(client)