import { Request, Response, NextFunction } from "express"

type JobRecord = Record<string, any>

const sendValidationError = (
  res: Response,
  errors: Record<string, string>
) =>
  res.status(400).json({
    success: false,
    message: Object.values(errors)[0],
    errors
  })

const isRecord = (value: unknown): value is JobRecord =>
  Boolean(value) &&
  typeof value === "object" &&
  !Array.isArray(value)

const validateIdentifier = (
  value: unknown,
  field: string,
  errors: Record<string, string>,
  nullable = false
) => {
  if (nullable && (value === null || value === "" || value === undefined)) {
    return null
  }

  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > 128
  ) {
    errors[field] = `${field} must be a valid identifier`
    return undefined
  }

  return value.trim()
}

const validateText = (
  value: unknown,
  field: string,
  errors: Record<string, string>,
  options: { required?: boolean; max?: number; nullable?: boolean } = {}
) => {
  const { required = false, max = 500, nullable = false } = options

  if (nullable && (value === null || value === undefined)) {
    return null
  }

  if (value === undefined || value === null) {
    if (required) {
      errors[field] = `${field} is required`
    }
    return ""
  }

  if (typeof value !== "string") {
    errors[field] = `${field} must be text`
    return ""
  }

  const normalized = value.trim()
  if (required && !normalized) {
    errors[field] = `${field} is required`
  } else if (normalized.length > max) {
    errors[field] = `${field} cannot exceed ${max} characters`
  }
  return normalized
}

const validateAmount = (
  value: unknown,
  field: string,
  errors: Record<string, string>,
  required = false
) => {
  if (value === undefined || value === null || value === "") {
    if (required) {
      errors[field] = `${field} is required`
    }
    return 0
  }

  if (
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === ""
  ) {
    errors[field] = `${field} must be a valid non-negative number`
    return 0
  }

  const amount = Number(value)
  if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) {
    errors[field] = `${field} must be between 0 and 100000000`
    return 0
  }

  return amount
}

const validateItems = (
  value: unknown,
  field: "services" | "parts",
  errors: Record<string, string>
) => {
  if (!Array.isArray(value) || value.length > 100) {
    errors[field] = `${field} must be an array with at most 100 items`
    return []
  }

  return value.map((item, index) => {
    const itemField = `${field}.${index}`
    if (!isRecord(item)) {
      errors[itemField] = "Item must be an object"
      return {}
    }

    const name = validateText(item.name, `${itemField}.name`, errors, {
      required: true,
      max: 100
    })
    const quantity = item.quantity
    if (
      (typeof quantity !== "number" && typeof quantity !== "string") ||
      !/^\d+$/.test(String(quantity)) ||
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) < 1 ||
      Number(quantity) > 10000
    ) {
      errors[`${itemField}.quantity`] =
        "Quantity must be an integer between 1 and 10000"
    }

    const normalizedQuantity = Number(quantity)

    if (field === "services") {
      const serviceId = validateIdentifier(
        item.serviceId ?? item.serviceTypeId ?? null,
        `${itemField}.serviceId`,
        errors,
        true
      )
      const hasEstimated = item.estimatedPrice !== undefined
      const hasActual = item.actualPrice !== undefined
      if (!hasEstimated && !hasActual) {
        errors[`${itemField}.actualPrice`] = "Service price is required"
      }
      const estimatedPrice = validateAmount(
        item.estimatedPrice ?? item.actualPrice,
        `${itemField}.estimatedPrice`,
        errors,
        true
      )
      const actualPrice = validateAmount(
        item.actualPrice ?? item.estimatedPrice,
        `${itemField}.actualPrice`,
        errors,
        true
      )
      return {
        serviceId,
        name,
        quantity: normalizedQuantity,
        estimatedPrice,
        actualPrice
      }
    }

    const rawId =
      item.inventoryId ?? item.partId ?? item.id ?? item._id ?? null
    const inventoryId = validateIdentifier(
      rawId,
      `${itemField}.inventoryId`,
      errors,
      true
    )
    const unitPriceValue =
      item.actualUnitPrice ??
      item.unitPrice ??
      item.price ??
      item.estimatedUnitPrice
    if (unitPriceValue === undefined) {
      errors[`${itemField}.unitPrice`] = "Part price is required"
    }
    const unitPrice = validateAmount(
      unitPriceValue,
      `${itemField}.unitPrice`,
      errors,
      true
    )
    const estimatedUnitPrice = validateAmount(
      item.estimatedUnitPrice ?? unitPriceValue,
      `${itemField}.estimatedUnitPrice`,
      errors,
      true
    )

    return {
      inventoryId,
      partId: inventoryId,
      name,
      quantity: normalizedQuantity,
      unitPrice,
      estimatedUnitPrice,
      actualUnitPrice: unitPrice,
      totalPrice: normalizedQuantity * unitPrice
    }
  })
}

export const validateJobPayload = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!isRecord(req.body)) {
    return sendValidationError(res, {
      body: "Job payload must be an object"
    })
  }

  const input = req.body as JobRecord
  const errors: Record<string, string> = {}
  const phone = validateText(input.phone, "phone", errors, {
    required: true,
    max: 10
  })
  if (phone && !/^\d{10}$/.test(phone)) {
    errors.phone = "Phone number must be a valid 10-digit number"
  }

  const customerId = validateIdentifier(
    input.customerId,
    "customerId",
    errors,
    true
  )
  const workerId = validateIdentifier(
    input.workerId,
    "workerId",
    errors,
    true
  )

  const normalized: JobRecord = {
    customerId,
    customerName: validateText(input.customerName, "customerName", errors, {
      required: true,
      max: 100
    }),
    phone,
    customerAddress: validateText(
      input.customerAddress,
      "customerAddress",
      errors,
      { max: 500 }
    ),
    vehicleNumber: validateText(input.vehicleNumber, "vehicleNumber", errors, {
      required: true,
      max: 30
    }),
    vehicleBrand: validateText(input.vehicleBrand, "vehicleBrand", errors, {
      max: 50
    }),
    vehicleModel: validateText(input.vehicleModel, "vehicleModel", errors, {
      required: true,
      max: 50
    }),
    vehicleType: validateText(input.vehicleType, "vehicleType", errors, {
      required: true,
      max: 50
    }),
    odometer: validateText(input.odometer, "odometer", errors, { max: 20 }),
    workerId,
    workerName: validateText(input.workerName, "workerName", errors, {
      max: 50
    }),
    priority: validateText(input.priority, "priority", errors, {
      required: true,
      max: 30
    }),
    deliveryDate: validateText(input.deliveryDate, "deliveryDate", errors, {
      max: 40
    }),
    laborCost: validateAmount(input.laborCost, "laborCost", errors, true),
    discount: validateAmount(input.discount, "discount", errors, true),
    totalAmount: validateAmount(input.totalAmount, "totalAmount", errors, true),
    complaint: validateText(input.complaint, "complaint", errors, {
      max: 2000
    }),
    inspectionNotes: validateText(
      input.inspectionNotes,
      "inspectionNotes",
      errors,
      { max: 2000 }
    ),
    services: validateItems(input.services, "services", errors),
    parts: validateItems(input.parts, "parts", errors)
  }

  if (normalized.services.length === 0 && normalized.parts.length === 0) {
    errors.items = "Add at least one service or part to the job"
  }

  const discountType = input.discountType ?? "amount"
  if (discountType !== "amount" && discountType !== "percentage") {
    errors.discountType = "Discount type must be amount or percentage"
  } else if (discountType === "percentage" && normalized.discount > 100) {
    errors.discount = "Percentage discount cannot exceed 100"
  }
  normalized.discountType = discountType

  if (normalized.odometer) {
    const odometer = Number(normalized.odometer)
    if (
      !/^\d+(\.\d+)?$/.test(normalized.odometer) ||
      !Number.isFinite(odometer) ||
      odometer > 1000000000
    ) {
      errors.odometer = "Odometer must be between 0 and 1000000000"
    }
  }
  if (
    normalized.deliveryDate &&
    !Number.isFinite(Date.parse(normalized.deliveryDate))
  ) {
    errors.deliveryDate = "Delivery date must be a valid date"
  }

  if (Object.keys(errors).length > 0) {
    return sendValidationError(res, errors)
  }

  req.body = normalized
  return next()
}

export const validateJobId = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const value = req.params.jobId
  if (typeof value !== "string" || !value.trim() || value.length > 128) {
    return sendValidationError(res, {
      jobId: "Job ID is required"
    })
  }
  req.params.jobId = value.trim()
  return next()
}

export const validateJobStatus = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const allowedStatuses = [
    "pending",
    "progress",
    "in_progress",
    "in-progress",
    "inprogress",
    "waiting_parts",
    "ready",
    "completed",
    "delivered"
  ]
  const status = req.body?.status
  if (typeof status !== "string" || !allowedStatuses.includes(status.trim().toLowerCase())) {
    return sendValidationError(res, {
      status: "Status must be a supported job status"
    })
  }
  const normalizedStatus = status.trim().toLowerCase()
  req.body = {
    status:
      normalizedStatus === "in_progress" ||
      normalizedStatus === "in-progress" ||
      normalizedStatus === "inprogress"
        ? "progress"
        : normalizedStatus
  }
  return next()
}

export const validateWorkerAssignment = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!isRecord(req.body)) {
    return sendValidationError(res, {
      body: "Worker assignment payload must be an object"
    })
  }
  const errors: Record<string, string> = {}
  const workerId = validateIdentifier(
    req.body.workerId,
    "workerId",
    errors
  )
  if (Object.keys(errors).length > 0) {
    return sendValidationError(res, errors)
  }
  req.body = { workerId }
  return next()
}
