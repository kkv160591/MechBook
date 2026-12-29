import { Router } from "express"

import * as JobController from "../controllers/job.controller"

import {
  verifyToken
} from "../middleware/auth.middleware"

import {
  validateJobId,
  validateJobPayload,
  validateJobStatus,
  validateWorkerAssignment
} from "../validators/job.validation"

const router = Router()

router.post(
  "/",
  verifyToken,
  validateJobPayload,
  JobController.createJob
)

router.get(
  "/",
  verifyToken,
  JobController.getJobs
)

router.get(
  "/:jobId",
  verifyToken,
  validateJobId,
  JobController.getJobById
)

router.put(
  "/:jobId",
  verifyToken,
  validateJobId,
  validateJobPayload,
  JobController.updateJob
)

router.patch(
  "/:jobId/status",
  verifyToken,
  validateJobId,
  validateJobStatus,
  JobController.updateJobStatus
)

router.patch(
  "/:jobId/worker",
  verifyToken,
  validateJobId,
  validateWorkerAssignment,
  JobController.assignWorker
)

router.delete(
  "/:jobId",
  verifyToken,
  validateJobId,
  JobController.deleteJob
)

export default router