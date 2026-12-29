import api from "./api"

// ==================================================
// LOGIN
// ==================================================

export const loginUser =
  async (
    phone: string,
    pin: string
  ) => {

    const response =
      await api.post(
        "/auth/login",
        {
          phone,
          pin
        }
      )

    return response.data
  }


// ==================================================
// REGISTER
// ==================================================

export const registerGarage =
  async (
    payload: any
  ) => {

    const response =
      await api.post(
        "/auth/register",
        payload
      )

    return response.data
  }


// ==================================================
// FORGOT PIN
// ==================================================

export const forgotPin =
  async (
    phone: string
  ) => {

    const response =
      await api.post(
        "/auth/forgot-pin",
        {
          phone
        }
      )

    return response.data
  }


// ==================================================
// VERIFY PIN RESET OTP
// ==================================================

export const verifyPinResetOtp =
  async (
    phone: string,
    otp: string
  ) => {

    const response =
      await api.post(
        "/auth/verify-pin-reset-otp",
        {
          phone,
          otp
        }
      )

    return response.data
  }


// ==================================================
// RESET PIN
// ==================================================

export const resetPin =
  async (
    resetToken: string,
    newPin: string
  ) => {

    const response =
      await api.post(
        "/auth/reset-pin",
        {
          resetToken,
          newPin
        }
      )

    return response.data
  }