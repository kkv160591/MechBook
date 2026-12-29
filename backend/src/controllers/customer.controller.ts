import {
  Request,
  Response
} from "express"

import {
  createCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer
} from "../services/customer.service"

const respondWithCustomerError = (
  res: Response,
  error: any,
  fallbackMessage: string
) => {
  const errorStatus = Number(error?.statusCode)
  const statusCode =
    Number.isInteger(errorStatus) &&
    errorStatus >= 400 &&
    errorStatus < 500
      ? errorStatus
      : 500
  const requestId = res.locals.requestId

  if (statusCode >= 500) {
    console.error(JSON.stringify({
      level: "error",
      event: "customer.request_failed",
      requestId,
      statusCode,
      errorName:
        error instanceof Error ? error.name : "UnknownError",
      errorMessage:
        error instanceof Error ? error.message : "Unknown error",
    }))
  }

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode < 500 && typeof error?.message === "string"
        ? error.message
        : fallbackMessage,
    requestId,
  })
}

/*
|--------------------------------------------------------------------------
| CREATE CUSTOMER
|--------------------------------------------------------------------------
*/

export const addCustomer =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const garageId =
        (req as any).user.garageId

      const customer =
        await createCustomer(
          garageId,
          req.body
        )

      return res.status(201).json({

        success: true,

        customer

      })

    } catch (error: any) {
      return respondWithCustomerError(
        res,
        error,
        "Failed to create customer"
      )
    }
  }


/*
|--------------------------------------------------------------------------
| LIST CUSTOMERS
|--------------------------------------------------------------------------
*/

export const listCustomers =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const garageId =
        (req as any).user.garageId

      const customers =
        await getCustomers(
          garageId
        )

      return res.json({

        success: true,

        customers

      })

    } catch (error: any) {
      return respondWithCustomerError(
        res,
        error,
        "Failed to get customers"
      )
    }
  }


/*
|--------------------------------------------------------------------------
| GET CUSTOMER BY ID
|--------------------------------------------------------------------------
*/

export const customerDetail =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const garageId =
        (req as any).user.garageId

      const customer =
        await getCustomerById(
          garageId,
          req.params.customerId as string
        )

      if (!customer) {

        return res.status(404).json({

          success: false,

          message:
            "Customer not found"

        })
      }

      return res.json({

        success: true,

        customer

      })

    } catch (error: any) {
      return respondWithCustomerError(
        res,
        error,
        "Failed to get customer"
      )
    }
  }


/*
|--------------------------------------------------------------------------
| UPDATE CUSTOMER
|--------------------------------------------------------------------------
*/

export const editCustomer =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const garageId =
        (req as any).user.garageId

      const customer =
        await updateCustomer(
          garageId,
          req.params.customerId as string,
          req.body
        )

      return res.json({

        success: true,

        message:
          "Customer updated successfully",

        customer

      })

    } catch (error: any) {
      return respondWithCustomerError(
        res,
        error,
        "Failed to update customer"
      )
    }
  }


/*
|--------------------------------------------------------------------------
| DELETE CUSTOMER
|--------------------------------------------------------------------------
*/

export const removeCustomer =
  async (
    req: Request,
    res: Response
  ) => {

    try {

      const garageId =
        (req as any).user.garageId

      await deleteCustomer(
        garageId,
        req.params.customerId as string
      )

      return res.json({

        success: true,

        message:
          "Customer deleted successfully"

      })

    } catch (error: any) {
      return respondWithCustomerError(
        res,
        error,
        "Failed to delete customer"
      )
    }
  }