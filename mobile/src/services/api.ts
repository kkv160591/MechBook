import axios from "axios"
import AsyncStorage from "@react-native-async-storage/async-storage"

const unauthorizedListeners = new Set<() => void>()

const createRequestId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const api = axios.create({

  baseURL:
    `${process.env.EXPO_PUBLIC_API_URL}`

})

api.interceptors.request.use(
  async (config) => {
    config.headers["x-request-id"] = createRequestId()

    const token =
      await AsyncStorage.getItem("token")

    if (token) {

      config.headers.Authorization =
        `Bearer ${token}`

    }

    return config
  }
)

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status

    if (
      status === 401 &&
      error.config?.headers?.Authorization
    ) {
      unauthorizedListeners.forEach((listener) => {
        try {
          listener()
        } catch {
          console.error("[API] An unauthorized-session listener failed.")
        }
      })

      try {
        await AsyncStorage.multiRemove(["user", "token"])
      } catch {
        console.error("[API] Failed to clear the expired session.")
      }
    }

    if (!error.response || status >= 500) {
      console.error("[API] Request failed", {
        method: error.config?.method,
        url: error.config?.url,
        status,
        requestId: error.response?.headers?.["x-request-id"],
        message: error.message,
      })
    }

    return Promise.reject(error)
  }
)

export const onUnauthorized = (
  listener: () => void
) => {
  unauthorizedListeners.add(listener)
  return () => {
    unauthorizedListeners.delete(listener)
  }
}

export default api