import { Request, Response, NextFunction } from "express"
import { validationResult } from "express-validator"

export const validateRequest = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const errors = validationResult(req)

  if (!errors.isEmpty()) {
    const validationErrors = errors.array()

    return res.status(400).json({
      success: false,
      message: validationErrors[0].msg,
      errors: validationErrors.map((error) => ({
        field: "path" in error ? error.path : undefined,
        message: error.msg
      }))
    })
  }

  next()
}
