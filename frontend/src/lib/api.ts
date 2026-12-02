import axios from "axios"

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "/api/v1",
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token")
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    if (status === 401 && !window.location.pathname.startsWith("/login")) {
      localStorage.removeItem("access_token")
      window.location.assign("/login")
    }
    return Promise.reject(error)
  },
)

export function errorMessage(error: unknown): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })
    ?.response?.data?.detail
  if (typeof detail === "string") return detail
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (item as { msg?: string }).msg ?? "Invalid value")
      .join(". ")
  }
  return "Something went wrong. Nothing was changed."
}

export default api
