import {
  Request,
  Response,
  NextFunction
} from "express"

import {
  body,
  param,
  validationResult
} from "express-validator"


/*
|--------------------------------------------------------------------------
| VALIDATION RESULT
|--------------------------------------------------------------------------
*/

export const validateRequest = (
  req: Request,
  res: Response,
  next: NextFunction
) => {

  const errors =
    validationResult(req)


  if (!errors.isEmpty()) {

    return res.status(400).json({

      success: false,

      message:
        errors.array()[0].msg,

      errors:
        errors.array()

    })

  }


  next()
}


/*
|--------------------------------------------------------------------------
| CREATE CUSTOMER
|--------------------------------------------------------------------------
*/

export const createCustomerValidationRules = [

  body("name")
    .isString()
    .withMessage("Customer name must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Customer name is required"
    )
    .isLength({ max: 100 })
    .withMessage("Customer name cannot exceed 100 characters"),

  body("phone")
    .isString()
    .withMessage("Phone number must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Phone number is required"
    )
    .matches(/^[0-9]{10}$/)
    .withMessage(
      "Phone number must be a valid 10-digit number"
    ),

  body("alternatePhone")
    .optional({
      checkFalsy: true
    })
    .isString()
    .withMessage("Alternate phone number must be text")
    .bail()
    .trim()
    .matches(/^[0-9]{10}$/)
    .withMessage(
      "Alternate phone number must be a valid 10-digit number"
    ),

  body("address")
    .optional()
    .isString()
    .withMessage("Address must be text")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Address cannot exceed 500 characters"),

  body("notes")
    .optional()
    .isString()
    .withMessage("Notes must be text")
    .bail()
    .trim()
    .isLength({ max: 2000 })
    .withMessage("Notes cannot exceed 2000 characters"),

  validateRequest

]


/*
|--------------------------------------------------------------------------
| UPDATE CUSTOMER
|--------------------------------------------------------------------------
|
| Same fields as create.
|
|--------------------------------------------------------------------------
*/

export const updateCustomerValidationRules = [

  body("name")
    .isString()
    .withMessage("Customer name must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Customer name is required"
    )
    .isLength({ max: 100 })
    .withMessage("Customer name cannot exceed 100 characters"),

  body("phone")
    .isString()
    .withMessage("Phone number must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Phone number is required"
    )
    .matches(/^[0-9]{10}$/)
    .withMessage(
      "Phone number must be a valid 10-digit number"
    ),

  body("alternatePhone")
    .optional({
      checkFalsy: true
    })
    .isString()
    .withMessage("Alternate phone number must be text")
    .bail()
    .trim()
    .matches(/^[0-9]{10}$/)
    .withMessage(
      "Alternate phone number must be a valid 10-digit number"
    ),

  body("address")
    .optional()
    .isString()
    .withMessage("Address must be text")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Address cannot exceed 500 characters"),

  body("notes")
    .optional()
    .isString()
    .withMessage("Notes must be text")
    .bail()
    .trim()
    .isLength({ max: 2000 })
    .withMessage("Notes cannot exceed 2000 characters"),

  validateRequest

]

export const customerIdParamValidation = [
  param("customerId")
    .isString()
    .withMessage("Customer ID is required")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Customer ID is required")
    .isUUID()
    .withMessage("Invalid customer ID format"),
  validateRequest
]