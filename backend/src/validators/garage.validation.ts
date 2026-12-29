import { Request, Response, NextFunction } from "express"

export const validateGarageProfile = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const body = req.body
  const errors: Record<string, string> = {}

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({
      success: false,
      message: "Invalid garage profile",
      errors: { body: "Garage profile must be an object" }
    })
  }

  const textField = (
    field: string,
    maxLength: number,
    required = false
  ): string => {
    const value = body[field]
    if (value === undefined || value === null) {
      if (required) errors[field] = `${field} is required`
      return ""
    }
    if (typeof value !== "string") {
      errors[field] = `${field} must be text`
      return ""
    }

    const normalized = value.trim()
    if (required && !normalized) {
      errors[field] = `${field} is required`
    } else if (normalized.length > maxLength) {
      errors[field] = `${field} cannot exceed ${maxLength} characters`
    }
    return normalized
  }

  const garageName = textField("garageName", 50, true)
  const ownerName = textField("ownerName", 50, true)
  const phone = textField("phone", 10, true)
  const email = textField("email", 254)
  const gstNumber = textField("gstNumber", 15).toUpperCase()
  const address = textField("address", 120, true)
  const city = textField("city", 100, true)
  const state = textField("state", 100, true)
  const pincode = textField("pincode", 6, true)

  if (phone && !/^[6-9]\d{9}$/.test(phone)) {
    errors.phone = "Enter a valid 10 digit mobile number"
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address"
  }

  if (
    gstNumber &&
    !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstNumber)
  ) {
    errors.gstNumber = "Enter a valid 15-character GSTIN"
  }

  if (pincode && !/^\d{6}$/.test(pincode)) {
    errors.pincode = "Enter a valid 6-digit pincode"
  }

  const vehicleTypes = body.vehicleTypes
  if (
    !Array.isArray(vehicleTypes) ||
    vehicleTypes.length === 0 ||
    vehicleTypes.length > 20
  ) {
    errors.vehicleTypes = "Select between 1 and 20 vehicle types"
  } else {
    const normalizedTypes: string[] = []
    vehicleTypes.forEach((value: unknown, index: number) => {
      if (
        typeof value !== "string" ||
        !value.trim() ||
        value.trim().length > 50
      ) {
        errors[`vehicleTypes.${index}`] =
          "Vehicle type must be text and cannot exceed 50 characters"
      } else {
        normalizedTypes.push(value.trim())
      }
    })
    if (new Set(normalizedTypes).size !== normalizedTypes.length) {
      errors.vehicleTypes = "Vehicle types cannot contain duplicates"
    }
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      success: false,
      message: Object.values(errors)[0],
      errors
    })
  }

  req.body = {
    garageName,
    ownerName,
    phone,
    email,
    gstNumber,
    address,
    city,
    state,
    pincode,
    vehicleTypes: vehicleTypes.map((value: string) => value.trim())
  }
  return next()
}
