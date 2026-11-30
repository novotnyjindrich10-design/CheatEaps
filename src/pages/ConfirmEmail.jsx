import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/authSession'
import { CONTACT_EMAIL } from '../constants/brand'
import {
  confirmFailureMessage,
  confirmPrepareBody,
  parseConfirmLink,
  stripRecoveryParams,
} from '../utils/authCallback'

export default function ConfirmEmail() {
  const { refresh } = useAuth()
  const [link] = useState(() => parseConfirmLink(window.location.href))
  const [prepareBody] = useState(() => confirmPrepareBody(link))
  const [phase, setPhase] = useState(() => {
    if (link.status !== 'ready') return link.status
    return prepareBody ? 'loading' : 'missing'
  })
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')

  useEffect(() => {
    const next = stripRecoveryParams(window.location.href)
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== next) {
      window.history.replaceState(null, '', next)
    }
  }, [])

  useEffect(() => {
    if (!prepareBody) return undefined
    let cancelled = false
    fetch('/api/auth/confirm-email', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(prepareBody),
    })
      .then((response) => response.json().catch(() => ({})))
      .then(async (payload) => {
        if (cancelled) return
        if (!payload.ok || payload.confirmed !== true) {
          setPhase('invalid')
          setMessage(payload.message || confirmFailureMessage('invalid', payload.error || ''))
          return
        }
        setEmail(payload.email || '')
        setMessage(payload.message || 'E-mail je potvrzený.')
        setPhase('ready')
        await refresh()
      })
      .catch(() => {
        if (cancelled) return
        setPhase('invalid')
        setMessage('Služba přihlášení teď neodpovídá.')
      })
    return () => {
      cancelled = true
    }
  }, [prepareBody, refresh])

  const contactMailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('FOODGOU — potvrzení e-mailu')}`

  return (
    <main className="page auth-page">
      <h1>Potvrzení e-mailu</h1>

      {phase === 'loading' ? <p className="page-subtitle">Ověřuju odkaz z e-mailu…</p> : null}

      {phase === 'ready' ? (
        <section className="deal-panel">
          <p role="status">{message}</p>
          {email ? <p className="detail-metric-note">{email}</p> : null}
          <Link to="/prihlaseni" className="btn btn-primary">
            Přihlásit se
          </Link>
          <Link to="/oblibene" className="btn btn-secondary">
            Pokračovat do FoodGou
          </Link>
        </section>
      ) : null}

      {phase !== 'ready' && phase !== 'loading' ? (
        <section className="deal-panel">
          <p className="deal-warning" role="alert">
            {message || confirmFailureMessage(phase, link.error || '')}
          </p>
          <Link to="/registrace" className="btn btn-primary">
            Znovu registrovat
          </Link>
          <Link to="/prihlaseni" className="btn btn-secondary">
            Přihlášení
          </Link>
          <a className="btn btn-secondary" href={contactMailto}>
            Napsat na {CONTACT_EMAIL}
          </a>
        </section>
      ) : null}
    </main>
  )
}
