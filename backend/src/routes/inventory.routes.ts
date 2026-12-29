import express from "express"
import {
  addPart,
  getParts,
  getPart,
  editPart,
  removePart,
  lowStock
} from "../controllers/inventory.controller"

import {
  verifyToken,
  requireOwner
} from "../middleware/auth.middleware"
import {
  inventoryValidationRules,
  partIdParamValidation,
  validateRequest
} from "../validators/inventory.validator"
import { asyncHandler } from "../middleware/asyncHandler"

const router = express.Router()

router.use(verifyToken, requireOwner)

// POST /
router.post(
  "/",
  inventoryValidationRules,
  validateRequest,
  asyncHandler(addPart)
)

// GET /
router.get("/", asyncHandler(getParts))

// GET /low-stock
router.get("/low-stock", asyncHandler(lowStock))

// GET /:partId
router.get(
  "/:partId",
  partIdParamValidation,
  validateRequest,
  asyncHandler(getPart)
)

// PUT /:partId
router.put(
  "/:partId",
  partIdParamValidation,
  inventoryValidationRules,
  validateRequest,
  asyncHandler(editPart)
)

// DELETE /:partId
router.delete(
  "/:partId",
  partIdParamValidation,
  validateRequest,
  asyncHandler(removePart)
)

export default router