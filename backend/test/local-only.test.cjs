const assert = require("node:assert/strict")
const { spawnSync } = require("node:child_process")
const path = require("node:path")
const test = require("node:test")

const backendRoot = path.resolve(__dirname, "..")

const loadDynamoConfig = (settings) =>
  spawnSync(
    process.execPath,
    ["-e", 'require("./dist/config/dynamodb")'],
    {
      cwd: backendRoot,
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        MECHBOOK_LOCAL_ONLY: "true",
        NODE_ENV: "development",
        ...settings,
      },
    },
  )

test("local-only mode allows a loopback DynamoDB endpoint", () => {
  const result = loadDynamoConfig({
    DYNAMODB_ENDPOINT: "http://localhost:8000",
  })

  assert.equal(result.status, 0, result.stderr)
})

test("local-only mode rejects a remote DynamoDB endpoint", () => {
  const result = loadDynamoConfig({
    DYNAMODB_ENDPOINT: "https://dynamodb.us-east-1.amazonaws.com",
  })

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /refuses non-loopback DynamoDB endpoints/)
})

test("local-only mode refuses production and Lambda processes", () => {
  const production = loadDynamoConfig({
    DYNAMODB_ENDPOINT: "http://localhost:8000",
    NODE_ENV: "production",
  })
  const lambda = loadDynamoConfig({
    DYNAMODB_ENDPOINT: "http://localhost:8000",
    AWS_LAMBDA_FUNCTION_NAME: "test",
  })

  assert.notEqual(production.status, 0)
  assert.notEqual(lambda.status, 0)
})
