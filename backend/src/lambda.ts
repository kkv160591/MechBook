
import serverlessExpress from "@vendia/serverless-express"
import app from "./app"

const serverlessHandler = serverlessExpress({
  app
})

export const handler = async (event: any, context: any) => {
  const clientRequestId =
    event.headers?.["x-request-id"] ||
    event.headers?.["X-Request-Id"]

  console.log("[LAMBDA] Handler invoked", {
    requestId: context.awsRequestId,
    clientRequestId,
    method: event.requestContext?.http?.method,
    path: event.rawPath,
    time: new Date().toISOString()
  })

  try {
    const result = await serverlessHandler(event, context)

    console.log("[LAMBDA] Handler completed", {
      requestId: context.awsRequestId,
      clientRequestId,
      statusCode: result.statusCode
    })

    return result
  } catch (error) {
    console.error(JSON.stringify({
      level: "error",
      event: "lambda.handler_failed",
      requestId: context.awsRequestId,
      clientRequestId,
      errorName:
        error instanceof Error ? error.name : "UnknownError",
      errorMessage:
        error instanceof Error ? error.message : "Unknown error",
    }))

    throw error
  }
}
