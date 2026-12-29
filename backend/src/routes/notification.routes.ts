import { Router } from "express"

import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} from "../controllers/notification.controller"

import {
  verifyToken,
  requireOwner
} from "../middleware/auth.middleware"
import { validateNotificationId } from "../validators/notification.validator"

const router = Router()

// Get owner's notifications
router.get(
  "/",
  verifyToken,
  requireOwner,
  getNotifications
)

// Get unread count
router.get(
  "/unread-count",
  verifyToken,
  requireOwner,
  getUnreadCount
)

// Mark all as read
router.patch(
  "/read-all",
  verifyToken,
  requireOwner,
  markAllAsRead
)

// Mark one as read
router.patch(
  "/:notificationId/read",
  verifyToken,
  requireOwner,
  validateNotificationId,
  markAsRead
)

export default router