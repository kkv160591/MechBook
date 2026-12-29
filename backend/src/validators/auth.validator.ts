import {
  Request,
  Response,
  NextFunction
} from "express"

import {
  body,
  validationResult
} from "express-validator"


// ==================================================
// VALIDATION ERROR HANDLER
// ==================================================

export const validate = (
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
        errors.array().map(
          (err: any) => ({

            field:
              err.path,

            message:
              err.msg

          })
        )
    })
  }

  next()
}


// ==================================================
// REGISTER VALIDATION
// ==================================================

export const registerValidationRules = [

  body("ownerName")
    .isString()
    .withMessage("Owner name must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Owner name is required"
    )
    .isLength({ max: 50 })
    .withMessage("Owner name cannot exceed 50 characters"),

  body("phone")
    .isString()
    .withMessage("Phone number must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Phone number is required"
    )
    .matches(/^[6-9]\d{9}$/)
    .withMessage("Phone number must be a valid 10-digit mobile number"),

  body("pin")
    .isString()
    .withMessage("PIN must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "PIN is required"
    )
    .matches(/^\d{4}$/)
    .withMessage("PIN must be exactly 4 digits"),

  body("garageName")
    .isString()
    .withMessage("Garage name must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Garage name is required"
    )
    .isLength({ max: 50 })
    .withMessage("Garage name cannot exceed 50 characters"),

  body("address")
    .isString()
    .withMessage("Address must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Address is required"
    )
    .isLength({ max: 120 })
    .withMessage("Address cannot exceed 120 characters"),

  body("city")
    .isString()
    .withMessage("City must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "City is required"
    )
    .isLength({ max: 100 })
    .withMessage("City cannot exceed 100 characters"),

  body("state")
    .isString()
    .withMessage("State must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "State is required"
    )
    .isLength({ max: 100 })
    .withMessage("State cannot exceed 100 characters"),

  body("country")
    .isString()
    .withMessage("Country must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Country is required"
    )
    .isLength({ max: 100 })
    .withMessage("Country cannot exceed 100 characters"),

  body("pincode")
    .optional({
      checkFalsy: true
    })
    .isString()
    .withMessage("Pincode must be text")
    .bail()
    .trim()
    .matches(/^\d{6}$/)
    .withMessage("Pincode must be a valid 6-digit number"),

  body("email")
    .optional({
      checkFalsy: true
    })
    .isString()
    .withMessage("Email must be text")
    .bail()
    .trim()
    .isEmail()
    .withMessage(
      "Invalid email address format"
    )
    .isLength({ max: 254 })
    .withMessage("Email cannot exceed 254 characters"),

  body("vehicleTypes")
    .isArray({ min: 1, max: 20 })
    .withMessage("Select at least one supported vehicle type"),

  body("vehicleTypes.*")
    .isString()
    .withMessage("Vehicle types must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Vehicle type cannot be empty")
    .isLength({ max: 50 })
    .withMessage("Vehicle type cannot exceed 50 characters"),

  validate
]


// ==================================================
// LOGIN VALIDATION
// ==================================================

export const loginValidationRules = [

  body("phone")
    .isString()
    .withMessage("Phone number must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Phone number is required"
    )
    .matches(/^[6-9]\d{9}$/)
    .withMessage("Phone number must be a valid 10-digit mobile number"),

  body("pin")
    .isString()
    .withMessage("PIN must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "PIN is required"
    )
    .matches(/^\d{4}$/)
    .withMessage("PIN must be exactly 4 digits"),

  validate
]


// ==================================================
// FORGOT PIN VALIDATION
// ==================================================

export const forgotPinValidationRules = [

  body("phone")
    .isString()
    .withMessage("Phone number must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Phone number is required"
    )
    .matches(/^[6-9]\d{9}$/)
    .withMessage("Phone number must be a valid 10-digit mobile number"),

  validate
]


// ==================================================
// VERIFY PIN RESET OTP VALIDATION
// ==================================================

export const verifyPinResetOtpValidationRules = [

  body("phone")
    .isString()
    .withMessage("Phone number must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Phone number is required"
    )
    .matches(/^[6-9]\d{9}$/)
    .withMessage("Phone number must be a valid 10-digit mobile number"),

  body("otp")
    .isString()
    .withMessage("OTP must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "OTP is required"
    )
    .matches(/^\d{6}$/)
    .withMessage("OTP must be exactly 6 digits"),

  validate
]


// ==================================================
// RESET PIN VALIDATION
// ==================================================

export const resetPinValidationRules = [

  body("resetToken")
    .isString()
    .withMessage("Reset token must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "Reset token is required"
    )
    .isLength({ max: 4096 })
    .withMessage("Reset token is invalid"),

  body("newPin")
    .isString()
    .withMessage("PIN must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage(
      "New PIN is required"
    )
    .matches(/^\d{4}$/)
    .withMessage("PIN must be exactly 4 digits"),

  validate
]