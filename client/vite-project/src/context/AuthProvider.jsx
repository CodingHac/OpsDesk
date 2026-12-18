import { useCallback, useEffect, useMemo, useState } from 'react'
import api from '../lib/api'
import AuthContext from './authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  const refreshUser = useCallback(async () => {
    setLoading(true)
    setAuthError('')
    try {
      const { data } = await api.get('/auth/me')
      setUser(data.user)
      return data.user
    } catch (error) {
      setUser(null)
      if (error.response?.status !== 401) {
        setAuthError(error.response?.data?.message || 'Unable to verify your session.')
      }
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    api.get('/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.user)
      })
      .catch((error) => {
        if (!active) return
        setUser(null)
        if (error.response?.status !== 401) {
          setAuthError(error.response?.data?.message || 'Unable to verify your session.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials)
    setUser(data.user)
    setAuthError('')
    return data.user
  }, [])

  const logout = useCallback(async () => {
    await api.post('/auth/logout')
    setUser(null)
    setAuthError('')
  }, [])

  const value = useMemo(
    () => ({ user, loading, authError, login, logout, refreshUser }),
    [user, loading, authError, login, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
