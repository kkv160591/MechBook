import { Router } from "express"

import {
  addCustomer,
  listCustomers,
  customerDetail,
  editCustomer,
  removeCustomer
} from "../controllers/customer.controller"

import {
  createCustomerValidationRules,
  updateCustomerValidationRules,
  customerIdParamValidation
} from "../validators/customer.validator"

import {
  verifyToken,
  requireOwner
} from "../middleware/auth.middleware"

const router = Router()

/*
|--------------------------------------------------------------------------
| CREATE CUSTOMER
|--------------------------------------------------------------------------
*/

router.post(
  "/",
  verifyToken,
  requireOwner,
  createCustomerValidationRules,
  addCustomer
)

/*
|--------------------------------------------------------------------------
| LIST CUSTOMERS
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  verifyToken,
  requireOwner,
  listCustomers
)

/*
|--------------------------------------------------------------------------
| GET CUSTOMER
|--------------------------------------------------------------------------
*/

router.get(
  "/:customerId",
  verifyToken,
  requireOwner,
  customerIdParamValidation,
  customerDetail
)

/*
|--------------------------------------------------------------------------
| UPDATE CUSTOMER
|--------------------------------------------------------------------------
*/

router.put(
  "/:customerId",
  verifyToken,
  requireOwner,
  customerIdParamValidation,
  updateCustomerValidationRules,
  editCustomer
)

/*
|--------------------------------------------------------------------------
| DELETE CUSTOMER
|--------------------------------------------------------------------------
*/

router.delete(
  "/:customerId",
  verifyToken,
  requireOwner,
  customerIdParamValidation,
  removeCustomer
)

export default router