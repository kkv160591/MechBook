import { Request, Response, NextFunction } from "express"
import { body, param, validationResult } from "express-validator"

// Helper middleware to handle validation errors
export const validateRequest = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    // Return 400 Bad Request with the first error message formatted for frontend popups
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array()
    })
  }
  next()
}

// Validation rules for adding/updating inventory parts
export const inventoryValidationRules = [
  body("name")
    .isString()
    .withMessage("Part name must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Part name is required")
    .isLength({ max: 100 })
    .withMessage("Part name cannot exceed 100 characters"),

  body("category")
    .isString()
    .withMessage("Category must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Category is required")
    .isLength({ max: 50 })
    .withMessage("Category cannot exceed 50 characters"),

  body("buyingPrice")
    .notEmpty()
    .withMessage("Buying price is required")
    .bail()
    .isFloat({ min: 0, max: 100000000 })
    .withMessage("Buying price must be a valid number")
    .custom((value) =>
      (typeof value === "number" || typeof value === "string") &&
      Number.isFinite(Number(value))
    )
    .withMessage("Buying price must be a finite number"),

  body("sellingPrice")
    .notEmpty()
    .withMessage("Selling price is required")
    .bail()
    .isFloat({ min: 0, max: 100000000 })
    .withMessage("Selling price must be a valid number")
    .custom((value) =>
      (typeof value === "number" || typeof value === "string") &&
      Number.isFinite(Number(value))
    )
    .withMessage("Selling price must be a finite number"),

  body("stock")
    .notEmpty()
    .withMessage("Current stock is required")
    .isInt({ min: 0, max: 10000000 })
    .withMessage("Stock must be a non-negative integer")
    .custom((value) =>
      (typeof value === "number" || typeof value === "string") &&
      Number.isSafeInteger(Number(value))
    )
    .withMessage("Stock must be a non-negative integer"),

  body("minStock")
    .notEmpty()
    .withMessage("Minimum stock is required")
    .isInt({ min: 0, max: 10000000 })
    .withMessage("Minimum stock must be a non-negative integer")
    .custom((value) =>
      (typeof value === "number" || typeof value === "string") &&
      Number.isSafeInteger(Number(value))
    )
    .withMessage("Minimum stock must be a non-negative integer"),

  body("sku")
    .optional({ checkFalsy: true })
    .isString()
    .withMessage("SKU must be text")
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage("SKU cannot exceed 100 characters")
]

// Validation rules for routes with partId params
export const partIdParamValidation = [
  param("partId")
    .isString()
    .withMessage("Part ID parameter is required")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Part ID parameter is required")
    .isLength({ max: 128 })
    .withMessage("Part ID is invalid")
]