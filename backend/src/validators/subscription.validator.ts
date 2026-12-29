import { Request, Response, NextFunction } from "express"

type SubscriptionBody = Record<string, unknown>

const validationError = (
  res: Response,
  errors: Record<string, string>
) =>
  res.status(400).json({
    success: false,
    message: Object.values(errors)[0],
    errors
  })

const objectBody = (
  req: Request,
  res: Response
): SubscriptionBody | null => {
  const body = req.body
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    validationError(res, { body: "Request body must be an object" })
    return null
  }
  return body as SubscriptionBody
}

const readString = (
  body: SubscriptionBody,
  field: string,
  maxLength: number,
  errors: Record<string, string>
) => {
  const value = body[field]
  if (typeof value !== "string" || !value.trim()) {
    errors[field] = `${field} is required`
    return ""
  }
  const normalized = value.trim()
  if (normalized.length > maxLength) {
    errors[field] = `${field} cannot exceed ${maxLength} characters`
  }
  return normalized
}

const createOrderValidator = (kind: "plan" | "booster") => (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const body = objectBody(req, res)
  if (!body) return

  const errors: Record<string, string> = {}
  if (kind === "plan") {
    const planCode = readString(body, "planCode", 32, errors).toUpperCase()
    const billingCycle = readString(body, "billingCycle", 16, errors).toUpperCase()
    if (billingCycle && billingCycle !== "MONTHLY" && billingCycle !== "ANNUAL") {
      errors.billingCycle = "Billing cycle must be MONTHLY or ANNUAL"
    }
    if (Object.keys(errors).length > 0) {
      return validationError(res, errors)
    }
    req.body = { planCode, billingCycle }
    return next()
  }

  const boosterCode = readString(body, "boosterCode", 32, errors).toUpperCase()
  if (Object.keys(errors).length > 0) {
    return validationError(res, errors)
  }
  req.body = { boosterCode }
  return next()
}

const verifyPaymentValidator = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const body = objectBody(req, res)
  if (!body) return

  const errors: Record<string, string> = {}
  const razorpayOrderId = readString(body, "razorpay_order_id", 128, errors)
  const razorpayPaymentId = readString(body, "razorpay_payment_id", 128, errors)
  const razorpaySignature = readString(body, "razorpay_signature", 128, errors)

  if (
    razorpaySignature &&
    !/^[a-f\d]{64}$/i.test(razorpaySignature)
  ) {
    errors.razorpay_signature = "Payment signature is invalid"
  }
  if (Object.keys(errors).length > 0) {
    return validationError(res, errors)
  }

  req.body = {
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    razorpay_signature: razorpaySignature
  }
  return next()
}

export const validatePlanOrder = createOrderValidator("plan")
export const validateBoosterOrder = createOrderValidator("booster")
export const validatePaymentVerification = verifyPaymentValidator
export const validateBoosterPaymentVerification = verifyPaymentValidator
