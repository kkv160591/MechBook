import {
  Request,
  Response
} from "express"

import * as subscriptionService
from "../services/subscription.service"

import {
  verifyWebhookSignature
} from "../services/razorpay.service"


/*
|--------------------------------------------------------------------------
| AUTHENTICATED GARAGE
|--------------------------------------------------------------------------
*/

const getAuthenticatedGarageId =
(
  req: Request
): string => {

  const user =
    (req as any)?.user


  if (!user) {

    throw new Error(
      "Authentication required"
    )

  }


  const garageId =
    user.garageId


  if (
    !garageId ||
    typeof garageId !== "string"
  ) {

    throw new Error(
      "Authenticated user is not associated with a garage"
    )

  }


  return garageId

}


/*
|--------------------------------------------------------------------------
| GET PLAN USAGE
|--------------------------------------------------------------------------
*/

export const getPlanUsage =
async (
  req: Request,
  res: Response
) => {

  try {

    const garageId =
      getAuthenticatedGarageId(req)


    const data =
      await subscriptionService
        .getPlanInformation(
          garageId
        )


    return res.json(
      data
    )

  } catch (error) {

    console.error(
      "Get plan usage error:",
      error
    )


    const message =
      error instanceof Error
        ? error.message
        : "Unable to load subscription"


    if (
      message === "Authentication required" ||
      message ===
        "Authenticated user is not associated with a garage"
    ) {

      return res.status(401).json({
        success: false,
        message
      })

    }


    return res.status(500).json({

      success: false,

      message:
        "Unable to load subscription"

    })

  }

}


/*
|--------------------------------------------------------------------------
| CREATE PLAN PAYMENT ORDER
|--------------------------------------------------------------------------
*/

export const createPaymentOrder =
async (
  req: Request,
  res: Response
) => {

  try {

    const garageId =
      getAuthenticatedGarageId(req)


    const planCode =
      String(
        req.body?.planCode || ""
      )
        .trim()
        .toUpperCase()


    const billingCycle =
      String(
        req.body?.billingCycle || ""
      )
        .trim()
        .toUpperCase()


    if (
      !planCode ||
      !billingCycle
    ) {

      return res.status(400).json({

        success: false,

        message:
          "Plan code and billing cycle are required"

      })

    }


    const data =
      await subscriptionService
        .createPlanPaymentOrder(

          garageId,

          planCode,

          billingCycle as
            "MONTHLY" |
            "ANNUAL"

        )


    return res.json(
      data
    )

  } catch (error) {

    console.error(
      "Create payment order error:",
      error
    )


    const message =
      error instanceof Error
        ? error.message
        : "Unable to create payment order"


    if (
      message === "Authentication required" ||
      message ===
        "Authenticated user is not associated with a garage"
    ) {

      return res.status(401).json({
        success: false,
        message
      })

    }


    if (
      message === "Invalid billing cycle" ||
      message === "Invalid paid plan" ||
      message === "Invalid payment amount"
    ) {
      return res.status(400).json({
        success: false,
        message,
      })
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create payment order",
    })

  }

}


/*
|--------------------------------------------------------------------------
| VERIFY PLAN PAYMENT
|--------------------------------------------------------------------------
*/

export const verifyPayment =
async (
  req: Request,
  res: Response
) => {

  try {

    const garageId =
      getAuthenticatedGarageId(req)


    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body


    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {

      return res.status(400).json({

        success: false,

        message:
          "Missing payment verification details"

      })

    }


    const subscription =
      await subscriptionService
        .verifyPlanPayment(

          garageId,

          razorpay_order_id,

          razorpay_payment_id,

          razorpay_signature

        )


    return res.json({
      success: true,
      message: "Payment verified successfully",
      paymentStatus: "CAPTURED",
      subscription
    })

  } catch (error) {

    console.error(
      "Verify payment error:",
      error
    )


    const message =
      error instanceof Error
        ? error.message
        : "Payment verification failed"

    if (
      message === "Authentication required" ||
      message ===
        "Authenticated user is not associated with a garage"
    ) {
      return res.status(401).json({
        success: false,
        message,
      })
    }

    const clientErrors: Record<string, { status: number; message: string }> = {
      "Payment order not found": {
        status: 404,
        message: "Payment order not found",
      },
      "Payment order does not belong to this garage": {
        status: 403,
        message: "Payment order is invalid",
      },
      "This is not a plan payment order": {
        status: 400,
        message: "Payment order is invalid",
      },
      "Payment order is not awaiting verification": {
        status: 409,
        message: "Payment order cannot be verified",
      },
      "Invalid payment signature": {
        status: 400,
        message: "Payment verification failed",
      },
    }
    const clientError = clientErrors[message]

    return res.status(clientError?.status ?? 500).json({

      success: false,

      message: clientError?.message ?? "Payment verification failed"

    })

  }

}


/*
|--------------------------------------------------------------------------
| CREATE BOOSTER PAYMENT ORDER
|--------------------------------------------------------------------------
*/

export const createBoosterOrder =
async (
  req: Request,
  res: Response
) => {

  try {

    const garageId =
      getAuthenticatedGarageId(req)


    const boosterCode =
      String(
        req.body?.boosterCode || ""
      )
        .trim()
        .toUpperCase()


    if (!boosterCode) {

      return res.status(400).json({

        success: false,

        message:
          "Booster code is required"

      })

    }


    const data =
      await subscriptionService
        .createBoosterPaymentOrder(

          garageId,

          boosterCode

        )


    return res.json(
      data
    )

  } catch (error) {

    console.error(
      "Create booster order error:",
      error
    )


    const message =
      error instanceof Error
        ? error.message
        : "Unable to create booster order"

    if (
      message === "Authentication required" ||
      message ===
        "Authenticated user is not associated with a garage"
    ) {
      return res.status(401).json({
        success: false,
        message,
      })
    }

    if (message === "Invalid booster") {
      return res.status(400).json({
        success: false,
        message: "Invalid booster",
      })
    }

    return res.status(500).json({

      success: false,

      message: "Unable to create booster order"

    })

  }

}


/*
|--------------------------------------------------------------------------
| VERIFY BOOSTER PAYMENT
|--------------------------------------------------------------------------
*/

export const verifyBoosterPayment =
async (
  req: Request,
  res: Response
) => {

  try {

    const garageId =
      getAuthenticatedGarageId(req)


    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body


    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {

      return res.status(400).json({

        success: false,

        message:
          "Missing booster payment verification details"

      })

    }


    const subscription =
      await subscriptionService
        .verifyBoosterPayment(

          garageId,

          razorpay_order_id,

          razorpay_payment_id,

          razorpay_signature

        )


    return res.json({
      success: true,
      message: "Booster payment verified successfully",
      paymentStatus: "CAPTURED",
      subscription
    })

  } catch (error) {

    console.error(
      "Verify booster payment error:",
      error
    )


    const message =
      error instanceof Error
        ? error.message
        : "Booster payment verification failed"

    if (
      message === "Authentication required" ||
      message ===
        "Authenticated user is not associated with a garage"
    ) {
      return res.status(401).json({
        success: false,
        message,
      })
    }

    const clientErrors: Record<string, { status: number; message: string }> = {
      "Payment order not found": {
        status: 404,
        message: "Payment order not found",
      },
      "Payment order does not belong to this garage": {
        status: 403,
        message: "Payment order is invalid",
      },
      "This is not a booster payment order": {
        status: 400,
        message: "Payment order is invalid",
      },
      "Payment order is not awaiting verification": {
        status: 409,
        message: "Payment order cannot be verified",
      },
      "Invalid payment signature": {
        status: 400,
        message: "Payment verification failed",
      },
    }
    const clientError = clientErrors[message]

    return res.status(clientError?.status ?? 500).json({

      success: false,

      message: clientError?.message ?? "Booster payment verification failed"

    })

  }

}


/*
|--------------------------------------------------------------------------
| RAZORPAY WEBHOOK
|--------------------------------------------------------------------------
*/

export const razorpayWebhook =
async (
  req: Request,
  res: Response
) => {

  try {

    /*
     * IMPORTANT:
     *
     * Do not disable this in production.
     *
     * Signature verification is the security mechanism.
     */

    if (
      !Buffer.isBuffer(req.body)
    ) {

      return res.status(400).json({

        success: false,

        message:
          "Webhook raw body is required"

      })

    }


    const rawBody =
      req.body.toString("utf8")


    const signature =
      req.headers[
        "x-razorpay-signature"
      ] as string


    if (!signature) {

      return res.status(400).json({

        success: false,

        message:
          "Missing Razorpay webhook signature"

      })

    }


    const valid =
      verifyWebhookSignature(
        rawBody,
        signature
      )


    if (!valid) {

      return res.status(400).json({

        success: false,

        message:
          "Invalid webhook signature"

      })

    }


    let event: any

    try {

      event =
        JSON.parse(
          rawBody
        )

    } catch {

      return res.status(400).json({

        success: false,

        message:
          "Invalid webhook JSON"

      })

    }


    const eventId = req.headers[
      "x-razorpay-event-id"
    ] as string

    if (!eventId) {
      return res.status(400).json({
        success: false,
        message: "Missing Razorpay event ID"
      })
    }


    console.log(
      "Razorpay webhook:",
      {
        event:
          event.event,

        eventId

      }
    )

    const claim = await subscriptionService.claimWebhookEvent(
      eventId,
      event.event
    )

    if (claim.status === "PROCESSED") {
      return res.status(200).json({
        message: "Webhook event already processed",
      })
    }

    if (claim.status === "PROCESSING") {
      return res.status(503).json({
        message: "Webhook event is currently being processed",
      })
    }

    const leaseToken = claim.leaseToken


    /*
     * ---------------------------------------------------------------
     * PAYMENT CAPTURED
     * ---------------------------------------------------------------
     */

    if (
      event.event ===
      "payment.captured"
    ) {

      const payment =
        event
          ?.payload
          ?.payment
          ?.entity


      if (!payment) {

        return res.status(400).json({

          success: false,

          message:
            "Invalid payment payload"

        })

      }

      const orderId = payment.order_id
      const paymentId = payment.id
      const amount = Number(payment.amount)
      const currency = payment.currency

      if (
        !orderId ||
        !paymentId ||
        !Number.isInteger(amount) ||
        !currency
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid captured payment details"
        })
      }

      await subscriptionService.processRazorpayPaymentCaptured(
        orderId,
        paymentId,
        amount,
        currency
      )

      await subscriptionService.markWebhookEventProcessed(
        eventId,
        event.event,
        leaseToken
      )

      return res.status(200).json({

        success: true,

        message:
          "Payment captured",

        eventId

      })

    }


    /*
     * ---------------------------------------------------------------
     * PAYMENT FAILED
     * ---------------------------------------------------------------
     */

    if (
      event.event ===
      "payment.failed"
    ) {

      const payment =
        event
          ?.payload
          ?.payment
          ?.entity


      if (!payment) {
        return res.status(400).json({
          success: false,
          message: "Payment entity missing from payment.failed event",
        });
      }

      const orderId = payment.order_id

      if (!orderId || !payment.id) {
        return res.status(400).json({
          success: false,
          message: "Invalid failed payment payload"
        })
      }

      await subscriptionService.processRazorpayPaymentFailed(
        orderId,
        payment
      )

      await subscriptionService.markWebhookEventProcessed(
        eventId,
        event.event,
        leaseToken
      )

      return res.status(200).json({

        success: true,

        message:
          "Payment failed acknowledged",

        eventId

      })

    }

    await subscriptionService.markWebhookEventProcessed(
      eventId,
      event.event,
      leaseToken
    )


    return res.status(200).json({

      success: true,

      message:
        "Webhook ignored",

      eventId

    })

  } catch (error) {

    console.error(
      "Razorpay webhook error:",
      error
    )


    return res.status(500).json({

      success: false,

      message:
        "Webhook processing failed"

    })

  }

}