import { Router } from "express"

import {
  createServiceType,
  getServiceTypes,
  getServiceTypeById,
  updateServiceType,
  deleteServiceType
} from "../controllers/service.controller"

import {
  verifyToken,
  requireOwner
} from "../middleware/auth.middleware"

import {
  createServiceTypeValidationRules,
  updateServiceTypeValidationRules,
  serviceTypeIdParamValidation
} from "../validators/service.validator"
import { asyncHandler } from "../middleware/asyncHandler"

const router = Router()

router.post(
  "/",
  verifyToken,
  requireOwner,
  createServiceTypeValidationRules,
  asyncHandler(createServiceType)
)

router.get(
  "/",
  verifyToken,
  requireOwner,
  asyncHandler(getServiceTypes)
)

router.get(
  "/:serviceTypeId",
  verifyToken,
  requireOwner,
  serviceTypeIdParamValidation,
  asyncHandler(getServiceTypeById)
)

router.put(
  "/:serviceTypeId",
  verifyToken,
  requireOwner,
  updateServiceTypeValidationRules,
  asyncHandler(updateServiceType)
)

router.delete(
  "/:serviceTypeId",
  verifyToken,
  requireOwner,
  serviceTypeIdParamValidation,
  asyncHandler(deleteServiceType)
)

export default router