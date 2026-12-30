const assert = require("node:assert/strict")
const http = require("node:http")
const test = require("node:test")
const { once } = require("node:events")

process.env.NODE_ENV = "development"
process.env.JWT_SECRET = "test-only-cors-suite-secret"
process.env.RAZORPAY_KEY_ID = "test-only-key"
process.env.RAZORPAY_KEY_SECRET = "test-only-secret"
delete process.env.AWS_LAMBDA_FUNCTION_NAME
delete process.env.CORS_ORIGINS

const app = require("../dist/app").default
const server = app.listen(0, "127.0.0.1")

const sendPreflight = async (origin) => {
  if (!server.listening) {
    await once(server, "listening")
  }

  const address = server.address()
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: address.port,
        path: "/auth/login",
        method: "OPTIONS",
        headers: {
          Origin: origin,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "content-type,x-request-id",
        },
      },
      (response) => {
        response.resume()
        response.on("end", () => resolve(response))
      }
    )

    request.on("error", reject)
    request.end()
  })
}

test("CORS allows local browser origins only during local development", async (t) => {
  t.after(
    () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
  )

  const localResponse = await sendPreflight("http://localhost:8147")
  assert.equal(
    localResponse.headers["access-control-allow-origin"],
    "http://localhost:8147"
  )
  assert.match(
    localResponse.headers["access-control-allow-headers"],
    /x-request-id/i
  )

  const untrustedResponse = await sendPreflight("https://untrusted.example")
  assert.equal(
    untrustedResponse.headers["access-control-allow-origin"],
    undefined
  )
})
