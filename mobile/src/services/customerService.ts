import api from "./api"

/*
|--------------------------------------------------------------------------
| GET CUSTOMERS
|--------------------------------------------------------------------------
*/

export const getCustomers =
async () => {

  const response =
    await api.get("/api/customers")

  return response.data
}


/*
|--------------------------------------------------------------------------
| GET CUSTOMER
|--------------------------------------------------------------------------
*/

export const getCustomer =
async (
  customerId: string
) => {

  const response =
    await api.get(`/api/customers/${customerId}`)

  return response.data
}


/*
|--------------------------------------------------------------------------
| CREATE CUSTOMER
|--------------------------------------------------------------------------
*/

export const createCustomer =
async (
  customerData: any
) => {

  const response =
    await api.post("/api/customers", customerData)

  return response.data
}


/*
|--------------------------------------------------------------------------
| UPDATE CUSTOMER
|--------------------------------------------------------------------------
*/

export const updateCustomer =
async (
  customerId: string,
  customerData: any
) => {

  const response =
    await api.put(
      `/api/customers/${customerId}`,
      customerData
    )

  return response.data
}


/*
|--------------------------------------------------------------------------
| DELETE CUSTOMER
|--------------------------------------------------------------------------
*/

export const deleteCustomer =
async (
  customerId: string
) => {

  const response =
    await api.delete(`/api/customers/${customerId}`)

  return response.data
}