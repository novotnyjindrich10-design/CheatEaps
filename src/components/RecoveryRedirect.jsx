import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  CONFIRM_EMAIL_PATH,
  authEmailCallbackLocation,
  hasAuthEmailCallback,
} from '../utils/authCallback'
import { NEW_PASSWORD_PATH } from '../utils/recoveryLink'

/** Když Supabase pošle tokeny na Site URL, přesměruj na /nove-heslo nebo /potvrzeni-emailu. */
export default function RecoveryRedirect() {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (location.pathname === NEW_PASSWORD_PATH || location.pathname === CONFIRM_EMAIL_PATH) {
      return undefined
    }
    const hash = location.hash || window.location.hash || ''
    const href = `${window.location.origin}${location.pathname}${location.search}${hash}`
    if (!hasAuthEmailCallback(href)) return undefined
    navigate(authEmailCallbackLocation(href), { replace: true })
    return undefined
  }, [location.hash, location.pathname, location.search, navigate])

  return null
}
