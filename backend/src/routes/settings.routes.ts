import { Router } from "express"
import * as settingsController from "../controllers/settings.controller"
import {
  validateGSTMiddleware,
  validateInvoiceMiddleware,
  validateLanguageMiddleware,
  validateBackupMiddleware,
  validateNotificationMiddleware
} from "../middleware/settings.validator"

import {
  verifyToken,
  requireOwner
} from "../middleware/auth.middleware"

const router = Router()

router.get("/", verifyToken, requireOwner, settingsController.getAllSettings)
// GST Settings
router.get("/gst", verifyToken, requireOwner, settingsController.getGST)
router.put("/gst", verifyToken, requireOwner, validateGSTMiddleware, settingsController.updateGST)

// Invoice Settings
router.get("/invoice", verifyToken, requireOwner, settingsController.getInvoice)
router.put("/invoice", verifyToken, requireOwner, validateInvoiceMiddleware, settingsController.updateInvoice)

// Language Settings
router.get("/language", verifyToken, settingsController.getLanguage)
router.put("/language", verifyToken, validateLanguageMiddleware, settingsController.updateLanguage)

// Backup Settings
router.get("/backup", verifyToken, requireOwner, settingsController.getBackup)
router.put("/backup", verifyToken, requireOwner, validateBackupMiddleware, settingsController.updateBackup)
router.post("/backup/run", verifyToken, requireOwner, settingsController.runBackup)

// Subscription / Plan
router.get("/plan", verifyToken, requireOwner, settingsController.getPlan)

// Notification / Service Reminder Settings
router.get(
  "/notifications",
  verifyToken,
  requireOwner,
  settingsController.getNotifications
)

router.put(
  "/notifications",
  verifyToken,
  requireOwner,
  validateNotificationMiddleware,
  settingsController.updateNotifications
)

export default router