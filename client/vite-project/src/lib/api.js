import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

export function getApiError(error, fallback = 'Something went wrong. Please try again.') {
  return error.response?.data?.message || fallback
}

export default api
