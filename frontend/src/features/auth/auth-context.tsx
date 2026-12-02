import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import api from "@/lib/api"
import type { User } from "@/types/api"

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem("access_token")
    if (!token) {
      setLoading(false)
      return
    }
    api
      .get<User>("/users/me")
      .then((response) => setUser(response.data))
      .catch(() => {
        localStorage.removeItem("access_token")
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const form = new URLSearchParams()
    form.set("username", email.trim())
    form.set("password", password)
    const response = await api.post<{ access_token: string }>(
      "/login/access-token",
      form,
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } },
    )
    localStorage.setItem("access_token", response.data.access_token)
    const me = await api.get<User>("/users/me")
    setUser(me.data)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem("access_token")
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, logout }),
    [user, loading, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider")
  }
  return context
}
