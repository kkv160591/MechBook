import {
  ErrorRequestHandler,
  RequestHandler,
} from "express"

export const notFoundHandler: RequestHandler = (
  _req,
  res
) => {
  return res.status(404).json({
    success: false,
    message: "Route not found",
    requestId: res.locals.requestId,
  })
}

export const errorHandler: ErrorRequestHandler = (
  error: any,
  req,
  res,
  next
) => {
  if (res.headersSent) {
    return next(error)
  }

  const errorStatus = Number(error?.status ?? error?.statusCode)
  const statusCode =
    Number.isInteger(errorStatus) &&
    errorStatus >= 400 &&
    errorStatus < 500
      ? errorStatus
      : 500
  const requestId = res.locals.requestId

  if (statusCode >= 500) {
    console.error(JSON.stringify({
      level: "error",
      event: "http.request_failed",
      requestId,
      method: req.method,
      path: req.path,
      statusCode,
      errorName:
        error instanceof Error ? error.name : "UnknownError",
      errorMessage:
        error instanceof Error ? error.message : "Unknown error",
    }))
  }

  const message =
    error?.type === "entity.parse.failed"
      ? "Invalid JSON request body"
      : statusCode === 413
        ? "Request body is too large"
        : statusCode < 500 && typeof error?.message === "string"
          ? error.message
          : "Internal server error"

  return res.status(statusCode).json({
    success: false,
    message,
    requestId,
  })
}
