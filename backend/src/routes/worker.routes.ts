import express from "express"

import {
  createWorkerController,
  getWorkersController,
  getWorkerController,
  updateWorkerController,
  updateWorkerStatusController,
  resetWorkerPinController
} from "../controllers/worker.controller"

import {
  verifyToken,
  requireOwner
} from "../middleware/auth.middleware"

import {
  validateCreateWorker,
  validateUpdateWorker,
  validateUpdateWorkerStatus,
  validateResetWorkerPin,
  validateWorkerIdParam
} from "../validators/worker.validation"

const router =
  express.Router()

router.post(
  "/",
  verifyToken,
  requireOwner,
  validateCreateWorker,
  createWorkerController
)

router.get(
  "/",
  verifyToken,
  requireOwner,
  getWorkersController
)

router.get(
  "/:workerId",
  verifyToken,
  requireOwner,
  validateWorkerIdParam,
  getWorkerController
)

router.put(
  "/:workerId",
  verifyToken,
  requireOwner,
  validateWorkerIdParam,
  validateUpdateWorker,
  updateWorkerController
)

router.patch(
  "/:workerId/status",
  verifyToken,
  requireOwner,
  validateWorkerIdParam,
  validateUpdateWorkerStatus,
  updateWorkerStatusController
)

router.patch(
  "/:workerId/reset-pin",
  verifyToken,
  requireOwner,
  validateWorkerIdParam,
  validateResetWorkerPin,
  resetWorkerPinController
)

export default router