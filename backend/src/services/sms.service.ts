export const isDevOtpLoggingEnabled = () =>
  process.env.NODE_ENV !== "production" &&
  !process.env.AWS_LAMBDA_FUNCTION_NAME &&
  process.env.ENABLE_DEV_OTP_LOGGING === "true"

export const sendOtpSms = async (
  phone: string,
  otp: string
) => {
    if (!isDevOtpLoggingEnabled()) {
      throw new Error(
        "PIN recovery SMS provider is not configured"
      )
    }

  /*
   * DEVELOPMENT ONLY
   *
   * Replace this implementation with
   * Twilio / MSG91 / 2Factor / another
   * SMS provider before production.
   */

  console.log("")
  console.log(
    "======================================"
  )
  console.log(
    "        MECHBOOK PIN RECOVERY OTP"
  )
  console.log(
    "======================================"
  )
  console.log(
    `Phone: ${phone}`
  )
  console.log(
    `OTP: ${otp}`
  )
  console.log(
    "Expires in: 5 minutes"
  )
  console.log(
    "======================================"
  )
  console.log("")

  return {
    success: true
  }
}