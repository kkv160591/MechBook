import {
  Router
} from "express"

import * as subscriptionController
from "../controllers/subscription.controller"

import {
  verifyToken,
  requireOwner
} from "../middleware/auth.middleware"

import {
  validatePlanOrder,
  validateBoosterOrder,
  validatePaymentVerification,
  validateBoosterPaymentVerification
} from "../validators/subscription.validator"


const router =
  Router()


/*
|--------------------------------------------------------------------------
| PLAN & USAGE
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  verifyToken,
  requireOwner,
  subscriptionController.getPlanUsage
)


/*
|--------------------------------------------------------------------------
| PLAN PAYMENT
|--------------------------------------------------------------------------
*/

router.post(
  "/payment/order",
  verifyToken,
  requireOwner,
  validatePlanOrder,
  subscriptionController.createPaymentOrder
)


router.post(
  "/payment/verify",
  verifyToken,
  requireOwner,
  validatePaymentVerification,
  subscriptionController.verifyPayment
)


/*
|--------------------------------------------------------------------------
| BOOSTER PAYMENT
|--------------------------------------------------------------------------
*/

router.post(
  "/booster/order",
  verifyToken,
  requireOwner,
  validateBoosterOrder,
  subscriptionController.createBoosterOrder
)


router.post(
  "/booster/verify",
  verifyToken,
  requireOwner,
  validateBoosterPaymentVerification,
  subscriptionController.verifyBoosterPayment
)


/*
|--------------------------------------------------------------------------
| RAZORPAY WEBHOOK
|--------------------------------------------------------------------------
|
| DO NOT add verifyToken.
|
*/

router.post(
  "/payment/webhook",
  subscriptionController.razorpayWebhook
)


export default router