import { Request, Response, NextFunction } from "express"

export const validateNotificationId = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const notificationId = req.params.notificationId
  if (
    typeof notificationId !== "string" ||
    !notificationId.trim() ||
    notificationId.trim().length > 128
  ) {
    return res.status(400).json({
      success: false,
      message: "Notification ID is invalid"
    })
  }

  req.params.notificationId = notificationId.trim()
  return next()
}
