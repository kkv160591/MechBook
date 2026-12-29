import jwt from "jsonwebtoken"

const JWT_SECRET = process.env.JWT_SECRET

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET must be configured")
}

export const generateToken = (
  payload: any
) => {

  return jwt.sign(
    payload,
    JWT_SECRET,
    {
      expiresIn: "30d"
    }
  )

}

export const verifyToken = (
  token: string
) => {

  return jwt.verify(
    token,
    JWT_SECRET
  )

}