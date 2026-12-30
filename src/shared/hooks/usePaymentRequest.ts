import { useLocation, useNavigate, useSearchParams } from 'react-router'

export function usePaymentRequest() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const fromNotifications = searchParams.get('from') === 'notifications'
  const createRequested = searchParams.get('create') === '1'
    && !searchParams.has('pay') && !searchParams.has('payment') && !searchParams.has('repayment')

  const closeRequest = () => {
    if (state?.fromPaymentOverview) {
      void navigate(-1)
    } else if (fromNotifications) {
      void navigate('/notifications', { replace: true })
    } else {
      const next = new URLSearchParams(searchParams)
      for (const key of ['create', 'pay', 'payment', 'from']) next.delete(key)
      setSearchParams(next, { replace: true })
    }
  }

  return { searchParams, setSearchParams, fromNotifications, createRequested, closeRequest }
}
