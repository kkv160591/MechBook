
import serverlessExpress from "@vendia/serverless-express"
import app from "./app"

const serverlessHandler = serverlessExpress({
  app
})

export const handler = async (event: any, context: any) => {
  console.log("[LAMBDA] Handler invoked", {
    requestId: context.awsRequestId,
    method: event.requestContext?.http?.method,
    path: event.rawPath,
    time: new Date().toISOString()
  })

  try {
    const result = await serverlessHandler(event, context)

    console.log("[LAMBDA] Handler completed", {
      requestId: context.awsRequestId,
      statusCode: result.statusCode
    })

    return result
  } catch (error) {
    console.error("[LAMBDA] Handler failed", {
      requestId: context.awsRequestId,
      error
    })

    throw error
  }
}
