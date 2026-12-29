import {
  Request,
  Response
} from "express"

import {
  registerGarage,
  loginUser,
  findAccountByPhone,
  resetOwnerPin,
  resetWorkerPin,
  InvalidLoginError,
  DuplicateGaragePhoneError
} from "../services/auth.service"

import {
  assertLoginAllowed,
  clearLoginFailures,
  LoginRateLimitError,
  recordFailedLogin
} from "../services/authRateLimit.service"

import {
  createPinRecovery,
  verifyPinRecoveryOtp,
  consumeResetToken,
  deletePinRecovery
} from "../services/pinRecovery.service"

import {
  sendOtpSms,
  isDevOtpLoggingEnabled
} from "../services/sms.service"

const logAuthError = (
  res: Response,
  event: string,
  error: unknown
) => {
  console.error(JSON.stringify({
    level: "error",
    event,
    requestId: res.locals.requestId,
    errorName:
      error instanceof Error ? error.name : "UnknownError",
    errorMessage:
      error instanceof Error ? error.message : "Unknown error",
  }))
}


/*
 * --------------------------------------------------
 * REGISTER
 * --------------------------------------------------
 */

export const register =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const garage =
        await registerGarage(
          req.body
        )

      return res
        .status(201)
        .json({

          success:
            true,

          message:
            "Garage registered successfully",

          data:
            garage
        })

    } catch (
      error: any
    ) {
      if (error instanceof DuplicateGaragePhoneError) {
        return res.status(409).json({
          success: false,
          message: error.message,
          requestId: res.locals.requestId,
        })
      }

      logAuthError(res, "auth.registration_failed", error)
      return res
        .status(500)
        .json({

          success:
            false,

          message: "Registration failed",
          requestId: res.locals.requestId,
        })
    }
  }


/*
 * --------------------------------------------------
 * LOGIN
 * --------------------------------------------------
 */

export const login =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const {
        phone,
        pin
      } =
        req.body

      await assertLoginAllowed(phone)

      const result =
        await loginUser(
          phone,
          pin
        )

      try {
        await clearLoginFailures(phone)
      } catch (error) {
        logAuthError(res, "auth.clear_login_failures_failed", error)
      }

      return res
        .status(200)
        .json({

          success:
            true,

          ...result
        })

    } catch (
      error: any
    ) {

      if (error instanceof LoginRateLimitError) {
        return res.status(429).json({
          success: false,
          message: error.message
        })
      }

      if (error instanceof InvalidLoginError) {
        try {
          await recordFailedLogin(req.body.phone)
        } catch (rateLimitError) {
          if (rateLimitError instanceof LoginRateLimitError) {
            return res.status(429).json({
              success: false,
              message: rateLimitError.message
            })
          }

          logAuthError(res, "auth.record_login_failure_failed", rateLimitError)

          return res.status(503).json({
            success: false,
            message: "Authentication is temporarily unavailable"
          })
        }

        return res.status(401).json({
          success: false,
          message: error.message
        })
      }

      if (
        error?.message === "Account is inactive" ||
        error?.message === "Worker account is inactive"
      ) {
        return res.status(401).json({
          success: false,
          message: "Account is inactive"
        })
      }

      logAuthError(res, "auth.login_failed", error)

      return res
        .status(503)
        .json({

          success:
            false,

          message:
            "Authentication is temporarily unavailable"
        })
    }
  }


/*
 * --------------------------------------------------
 * FORGOT PIN
 * --------------------------------------------------
 *
 * IMPORTANT:
 *
 * We intentionally return the same
 * response whether the phone exists
 * or not.
 */

export const forgotPin =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const {
        phone
      } =
        req.body

      if (
        !phone ||
        !/^\d{10}$/.test(
          phone
        )
      ) {

        return res
          .status(400)
          .json({

            success:
              false,

            message:
              "Valid phone number is required"
          })
      }

      if (!isDevOtpLoggingEnabled()) {
        return res.status(503).json({
          success: false,
          message: "PIN recovery is temporarily unavailable"
        })
      }

      const account =
        await findAccountByPhone(
          phone
        )


      /*
       * Do not reveal whether
       * the account exists.
       */

      if (!account) {

        return res
          .status(200)
          .json({

            success:
              true,

            message:
              "If an account exists, a verification code has been sent."
          })
      }


      const recovery =
        await createPinRecovery(
          account
        )


      await sendOtpSms(
        phone,
        recovery.otp
      )


      return res
        .status(200)
        .json({

          success:
            true,

          message:
            "If an account exists, a verification code has been sent."
        })

    } catch (
      error: any
    ) {

      /*
       * Do not expose whether
       * the account exists.
       */

      if (
        error.message ===
        "Please wait before requesting another OTP"
      ) {

        return res
          .status(429)
          .json({

            success:
              false,

            message:
              error.message
          })
      }

      logAuthError(res, "auth.forgot_pin_failed", error)

      return res
        .status(200)
        .json({

          success:
            true,

          message:
            "If an account exists, a verification code has been sent."
        })
    }
  }


/*
 * --------------------------------------------------
 * VERIFY PIN RESET OTP
 * --------------------------------------------------
 */

export const verifyPinResetOtp =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const {
        phone,
        otp
      } =
        req.body

      if (
        !phone ||
        !/^\d{10}$/.test(
          phone
        )
      ) {

        return res
          .status(400)
          .json({

            success:
              false,

            message:
              "Valid phone number is required"
          })
      }

      if (
        !otp ||
        !/^\d{6}$/.test(
          otp
        )
      ) {

        return res
          .status(400)
          .json({

            success:
              false,

            message:
              "OTP must be exactly 6 digits"
          })
      }


      const result =
        await verifyPinRecoveryOtp(
          phone,
          otp
        )


      return res
        .status(200)
        .json({

          success:
            true,

          message:
            "OTP verified successfully",

          resetToken:
            result.resetToken
        })

    } catch (
      error: any
    ) {
      if (
        error?.message === "Invalid or expired OTP" ||
        error?.message === "Too many OTP attempts"
      ) {
        return res.status(400).json({
          success: false,
          message: error.message,
        })
      }

      logAuthError(res, "auth.verify_pin_reset_otp_failed", error)
      return res.status(500).json({

          success:
            false,

          message:
            "Unable to verify OTP",
          requestId: res.locals.requestId
        })
    }
  }


/*
 * --------------------------------------------------
 * RESET PIN
 * --------------------------------------------------
 */

export const resetPin =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const {
        resetToken,
        newPin
      } =
        req.body


      if (
        !resetToken
      ) {

        return res
          .status(400)
          .json({

            success:
              false,

            message:
              "Reset token is required"
          })
      }


      if (
        !newPin ||
        !/^\d{4}$/.test(
          newPin
        )
      ) {

        return res
          .status(400)
          .json({

            success:
              false,

            message:
              "PIN must be exactly 4 digits"
          })
      }


      const recovery =
        await consumeResetToken(
          resetToken
        )


      if (
        recovery.role ===
        "owner"
      ) {

        await resetOwnerPin(
          recovery.garageId,
          newPin
        )

      } else if (
        recovery.role ===
        "worker"
      ) {

        if (
          !recovery.workerId
        ) {

          throw new Error(
            "Worker identity missing"
          )
        }

        await resetWorkerPin(
          recovery.workerId,
          newPin
        )

      } else {

        throw new Error(
          "Invalid account type"
        )
      }


      /*
       * Invalidate recovery data
       * after successful reset.
       */

      await deletePinRecovery(
        recovery.phone
      )


      return res
        .status(200)
        .json({

          success:
            true,

          message:
            "PIN reset successfully"
        })

    } catch (
      error: any
    ) {

      if (error?.message === "Invalid or expired reset token") {
        return res.status(400).json({
          success: false,
          message: error.message,
        })
      }

      logAuthError(res, "auth.reset_pin_failed", error)
      return res.status(500).json({

          success:
            false,

          message:
            "PIN reset failed",
          requestId: res.locals.requestId
        })
    }
  }