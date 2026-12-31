import { Request, Response, NextFunction } from "express"

// ==========================================
// GST VALIDATOR & MIDDLEWARE
// ==========================================

export const validateGSTSettings = (body: any): {
  valid: boolean
  errors: Record<string, string>
  data?: any
} => {
  const errors: Record<string, string> = {}

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      valid: false,
      errors: { body: "Invalid GST settings payload" }
    }
  }

  const rawGstNumber = body.gstNumber ?? body.gst
  if (typeof rawGstNumber !== "string") {
    return {
      valid: false,
      errors: { gstNumber: "GST number must be text" }
    }
  }

  const gstNumber = rawGstNumber.trim().toUpperCase()
  const enabled = body.enabled === undefined
    ? Boolean(gstNumber)
    : body.enabled

  if (typeof enabled !== "boolean") {
    errors.enabled = "enabled must be a boolean value"
  }

  if (!gstNumber) {
    if (enabled) {
      errors.gstNumber = "GST number is required"
    }
  } else if (gstNumber.length !== 15) {
    errors.gstNumber = "GST number must be exactly 15 characters"
  } else {
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
    if (!gstRegex.test(gstNumber)) {
      errors.gstNumber = "Invalid GST number format"
    }
  }

  const defaultRate = body.defaultRate === undefined
    ? 18
    : Number(body.defaultRate)
  if (![5, 12, 18, 28].includes(defaultRate)) {
    errors.defaultRate = "Default GST rate must be 5, 12, 18 or 28"
  }

  const applyMode = body.applyMode === undefined
    ? "invoice"
    : body.applyMode
  if (applyMode !== "invoice" && applyMode !== "line-item") {
    errors.applyMode = "Apply mode must be 'invoice' or 'line-item'"
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors }
  }

  return {
    valid: true,
    errors: {},
    data: {
      enabled,
      gstNumber: enabled ? gstNumber : "",
      defaultRate,
      applyMode
    }
  }
}

export const validateGSTMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = validateGSTSettings(req.body)

  if (!result.valid) {
    return res.status(400).json({
      message: "Validation failed",
      errors: result.errors
    })
  }

  if (result.data) req.body = result.data

  next()
}


// ==========================================
// LANGUAGE VALIDATOR & MIDDLEWARE
// ==========================================

export const validateLanguageSettings = (body: any) => {
  const errors: Record<string, string> = {}

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      valid: false,
      errors: { body: "Invalid language settings payload" }
    }
  }

  if (typeof body.language !== "string") {
    return {
      valid: false,
      errors: { language: "Language must be text" }
    }
  }

  const language = body.language.trim()

  if (!language) {
    errors.language = "Language is required"
  } else if (!["en", "hi", "bn", "mr", "te", "ta", "gu", "ur", "kn", "or"].includes(language)) {
    errors.language = "Unsupported language"
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors }
  }

  return {
    valid: true,
    errors: {},
    data: { language }
  }
}

export const validateLanguageMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = validateLanguageSettings(req.body)

  if (!result.valid) {
    return res.status(400).json({
      message: "Validation failed",
      errors: result.errors
    })
  }

  if (result.data) req.body = result.data

  next()
}


// ==========================================
// INVOICE SETTINGS VALIDATOR & MIDDLEWARE
// ==========================================

export const validateInvoiceSettings = (body: any) => {
  const errors: Record<string, string> = {}

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      valid: false,
      errors: { body: "Invalid invoice settings payload" }
    }
  }

  const booleanFields = [
    "showGarageLogo",
    "showGSTNumber",
    "showGarageAddress",
    "showCustomerAddress",
    "showVehicleDetails",
    "showPaymentDetails"
  ]

  for (const field of booleanFields) {
    if (typeof body[field] !== "boolean") {
      errors[field] = `${field} must be a boolean value`
    }
  }

  if (body.defaultLaborCost === undefined) {
    errors.defaultLaborCost = "Default labor cost is required"
  }
  if (body.defaultDiscount === undefined) {
    errors.defaultDiscount = "Default discount is required"
  }
  if (body.defaultDiscountType === undefined) {
    errors.defaultDiscountType = "Discount type is required"
  }

  const parseAmount = (field: string, max: number): number => {
    const value = body[field]
    if (
      (typeof value !== "number" && typeof value !== "string") ||
      (typeof value === "string" && !value.trim())
    ) {
      errors[field] = `${field} must be a valid number`
      return 0
    }
    const amount = Number(value)
    if (!Number.isFinite(amount) || amount < 0 || amount > max) {
      errors[field] = `${field} must be between 0 and ${max}`
      return 0
    }
    return amount
  }

  const laborCost = parseAmount("defaultLaborCost", 100000000)

  let discountType: "percentage" | "fixed" = "percentage"
  if (body.defaultDiscountType !== undefined) {
    if (body.defaultDiscountType !== "percentage" && body.defaultDiscountType !== "fixed") {
      errors.defaultDiscountType = "Discount type must be either 'percentage' or 'fixed'"
    } else {
      discountType = body.defaultDiscountType
    }
  }

  const discount = parseAmount(
    "defaultDiscount",
    discountType === "percentage" ? 100 : 100000000
  )
  if (discountType === "percentage" && discount > 100) {
    errors.defaultDiscount = "Percentage discount cannot exceed 100%"
  }

  const validateText = (
    field: string,
    maxLength: number
  ): string => {
    const value = body[field]
    if (typeof value !== "string") {
      errors[field] = `${field} must be text`
      return ""
    }
    const normalized = value.trim()
    if (normalized.length > maxLength) {
      errors[field] = `${field} must not exceed ${maxLength} characters`
    }
    return normalized
  }

  const defaultWarranty = validateText("defaultWarranty", 300)

  const footerNote = validateText("footerNote", 250)

  const terms = validateText("terms", 1000)
  if (Object.keys(errors).length > 0) {
    return { valid: false, errors }
  }

  return {
    valid: true,
    errors: {},
    data: {
      showGarageLogo: Boolean(body.showGarageLogo),
      showGSTNumber: Boolean(body.showGSTNumber),
      showGarageAddress: Boolean(body.showGarageAddress),
      showCustomerAddress: Boolean(body.showCustomerAddress),
      showVehicleDetails: Boolean(body.showVehicleDetails),
      showPaymentDetails: Boolean(body.showPaymentDetails),
      defaultLaborCost: laborCost,
      defaultDiscount: discount,
      defaultDiscountType: discountType,
      defaultWarranty,
      footerNote,
      terms
    }
  }
}

export const validateInvoiceMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = validateInvoiceSettings(req.body)

  if (!result.valid) {
    return res.status(400).json({
      message: "Validation failed",
      errors: result.errors
    })
  }

  if (result.data) req.body = result.data

  next()
}


// ==========================================
// BACKUP SETTINGS VALIDATOR & MIDDLEWARE
// ==========================================

export const validateBackupSettings = (body: any) => {
  const errors: Record<string, string> = {}

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      valid: false,
      errors: { body: "Invalid backup settings payload" }
    }
  }

  if (
    Object.keys(body).length === 0 ||
    Object.keys(body).some((field) => field !== "enabled")
  ) {
    errors.body = "Provide only the backup enabled setting"
  }

  if (body.enabled !== undefined && typeof body.enabled !== "boolean") {
    errors.enabled = "Backup enabled must be true or false"
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors }
  }

  return {
    valid: true,
    errors: {},
    data: body.enabled === undefined ? {} : { enabled: body.enabled }
  }
}

export const validateBackupMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const result = validateBackupSettings(req.body)

  if (!result.valid) {
    return res.status(400).json({
      message: "Validation failed",
      errors: result.errors
    })
  }

  if (result.data) req.body = result.data

  next()
}

// ==========================================
// NOTIFICATION / SERVICE REMINDER SETTINGS
// ==========================================

export const validateNotificationSettings = (
  body: any
) => {

  const errors: Record<string, string> = {}

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return {
      valid: false,
      errors: {
        body:
          "Invalid notification settings payload"
      }
    }
  }


  /*
   * ------------------------------------------
   * GLOBAL ENABLED
   * ------------------------------------------
   */

  if (
    body.enabled !== undefined &&
    typeof body.enabled !== "boolean"
  ) {
    errors.enabled =
      "Notification enabled must be true or false"
  }
  if (body.enabled === undefined) {
    errors.enabled = "Notification enabled is required"
  }


  /*
   * ------------------------------------------
   * CUSTOMER SETTINGS
   * ------------------------------------------
   */

  if (
    body.customer !== undefined &&
    (
      typeof body.customer !== "object" ||
      body.customer === null ||
      Array.isArray(body.customer)
    )
  ) {
    errors.customer =
      "Customer notification settings must be an object"
  }
  if (body.customer === undefined) {
    errors.customer = "Customer notification settings are required"
  }


  /*
   * ------------------------------------------
   * GARAGE OWNER SETTINGS
   * ------------------------------------------
   */

  if (
    body.garageOwner !== undefined &&
    (
      typeof body.garageOwner !== "object" ||
      body.garageOwner === null ||
      Array.isArray(body.garageOwner)
    )
  ) {
    errors.garageOwner =
      "Garage owner notification settings must be an object"
  }
  if (body.garageOwner === undefined) {
    errors.garageOwner = "Garage owner notification settings are required"
  }


  /*
   * ------------------------------------------
   * VALIDATE REMINDER VALUES
   * ------------------------------------------
   */

  const validateReminderObject = (
    value: any,
    fieldName: string
  ) => {

    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return
    }

    if (typeof value.enabled !== "boolean") {
      errors[`${fieldName}.enabled`] =
        `${fieldName}.enabled must be true or false`
    }

    const validateInteger = (
      field: "daysBeforeDue" | "kmBeforeDue",
      min: number,
      max: number
    ) => {
      const raw = value[field]
      const numeric =
        (typeof raw === "number" || typeof raw === "string") &&
        String(raw).trim() !== ""
          ? Number(raw)
          : NaN

      if (
        !Number.isSafeInteger(numeric) ||
        numeric < min ||
        numeric > max
      ) {
        errors[`${fieldName}.${field}`] =
          `${fieldName}.${field} must be between ${min} and ${max}`
      }
    }

    validateInteger("daysBeforeDue", 0, 365)
    validateInteger("kmBeforeDue", 0, 100000)
  }


  validateReminderObject(
    body.customer,
    "customer"
  )

  validateReminderObject(
    body.garageOwner,
    "garageOwner"
  )


  /*
   * ------------------------------------------
   * VEHICLE RULES
   * ------------------------------------------
   */

  if (!Array.isArray(body.vehicleRules) || body.vehicleRules.length > 20) {

    errors.vehicleRules =
      "Vehicle rules must be an array with at most 20 entries"

  } else {
    const vehicleTypes = new Set<string>()

      body.vehicleRules.forEach(
        (rule: any, index: number) => {

          if (
            !rule ||
            typeof rule !== "object" ||
            Array.isArray(rule)
          ) {

            errors[`vehicleRules.${index}`] =
              "Vehicle rule must be an object"

            return
          }


          /*
           * Vehicle type
           */

          const vehicleType =
            typeof rule.vehicleType === "string"
              ? rule.vehicleType.trim().toUpperCase()
              : ""

          if (!vehicleType) {

            errors[
              `vehicleRules.${index}.vehicleType`
            ] =
              "Vehicle type is required"

          } else if (
            vehicleType.length > 30
          ) {

            errors[
              `vehicleRules.${index}.vehicleType`
            ] =
              "Vehicle type must not exceed 30 characters"

          }
          if (vehicleType && vehicleTypes.has(vehicleType)) {
            errors[`vehicleRules.${index}.vehicleType`] =
              "Vehicle types cannot be duplicated"
          }
          vehicleTypes.add(vehicleType)


          /*
           * Months
           */

          const rawMonths = rule.serviceIntervalMonths
          const months =
            (typeof rawMonths === "number" || typeof rawMonths === "string") &&
            String(rawMonths).trim() !== ""
              ? Number(rawMonths)
              : NaN

          if (
            !Number.isInteger(months) ||
            months < 1 ||
            months > 120
          ) {

            errors[
              `vehicleRules.${index}.serviceIntervalMonths`
            ] =
              "Service interval must be between 1 and 120 months"

          }


          /*
           * KM
           */

          const rawKm = rule.serviceIntervalKm
          const km =
            (typeof rawKm === "number" || typeof rawKm === "string") &&
            String(rawKm).trim() !== ""
              ? Number(rawKm)
              : NaN

          if (
            !Number.isInteger(km) ||
            km < 1 ||
            km > 1000000
          ) {

            errors[
              `vehicleRules.${index}.serviceIntervalKm`
            ] =
              "Service interval KM must be between 1 and 1000000"

          }

        }
      )
  }


  /*
   * ------------------------------------------
   * RETURN VALIDATED DATA
   * ------------------------------------------
   */

  if (
    Object.keys(errors).length > 0
  ) {

    return {
      valid: false,
      errors
    }

  }


  /*
   * Normalize data
   */

  const customer =
    body.customer || {}

  const garageOwner =
    body.garageOwner || {}


  const vehicleRules =
    Array.isArray(body.vehicleRules)
      ? body.vehicleRules.map(
          (rule: any) => ({
            vehicleType:
              String(
                rule.vehicleType || ""
              )
                .trim()
                .toUpperCase(),

            serviceIntervalMonths:
              Number(
                rule.serviceIntervalMonths
              ),

            serviceIntervalKm:
              Number(
                rule.serviceIntervalKm
              )
          })
        )
      : []


  return {

    valid: true,

    errors: {},

    data: {

      enabled: body.enabled,

      customer: {

        enabled: customer.enabled,

        daysBeforeDue:
          customer.daysBeforeDue !== undefined
            ? Number(customer.daysBeforeDue)
            : 30,

        kmBeforeDue:
          customer.kmBeforeDue !== undefined
            ? Number(customer.kmBeforeDue)
            : 500
      },

      garageOwner: {

        enabled: garageOwner.enabled,

        daysBeforeDue:
          garageOwner.daysBeforeDue !== undefined
            ? Number(garageOwner.daysBeforeDue)
            : 30,

        kmBeforeDue:
          garageOwner.kmBeforeDue !== undefined
            ? Number(garageOwner.kmBeforeDue)
            : 500
      },

      vehicleRules

    }
  }
}


export const validateNotificationMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {

  const result =
    validateNotificationSettings(
      req.body
    )


  if (!result.valid) {

    return res.status(400).json({

      success: false,

      message:
        "Notification settings validation failed",

      errors:
        result.errors

    })

  }


  if (result.data) {

    req.body = result.data

  }


  next()
}