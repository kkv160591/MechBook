import express from "express"

import {
  getProfile,
  updateProfile
} from "../controllers/garage.controller"

import {
  verifyToken,
  requireOwner
} from "../middleware/auth.middleware"

import { validateGarageProfile } from "../validators/garage.validation"

const router =
  express.Router()

router.get(
  "/profile",
  verifyToken,
  requireOwner,
  getProfile
)

router.put(
  "/profile",
  verifyToken,
  requireOwner,
  validateGarageProfile,
  updateProfile
)

export default router