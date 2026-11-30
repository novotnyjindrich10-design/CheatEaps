import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import RestaurantCard from '../components/RestaurantCard'
import { useAuth } from '../context/authSession'
import { useCatalog } from '../context/CatalogContext'
import { useLocationState } from '../context/LocationContext'
import { getRestaurantById } from '../data/restaurants'
import { loginPath } from '../utils/authReturn'
import { removeMissingLocalFavorites } from '../utils/localFavorites'
import { varyPixabayOnPage } from '../utils/pageIllustrations'
import { fetchWithTimeout } from '../utils/fetchTimeout'

function placeExists(id) {
  return Boolean(getRestaurantById(id))
}

export default function Favorites() {
  const { session, logout } = useAuth()
  const { catalogReady } = useCatalog()
  const { attachDistances } = useLocationState()
  const [ids, setIds] = useState([])
  const [missing, setMissing] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [source, setSource] = useState('local')
  const [confirmDelete, setConfirmDelete] = useState('')
  const [deleteState, setDeleteState] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordAgain, setNewPasswordAgain] = useState('')
  const [passwordState, setPasswordState] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [emailState, setEmailState] = useState('')
  const [accountPending, setAccountPending] = useState(false)

  useEffect(() => {
    if (!session.ready) return undefined

    if (!session.authenticated) {
      if (!catalogReady) {
        setLoading(true)
        return undefined
      }
      const cleaned = removeMissingLocalFavorites(placeExists)
      setIds(cleaned)
      setMissing(0)
      setSource('local')
      setError('')
      setLoading(false)
      return undefined
    }

    let cancelled = false
    setLoading(true)

    fetchWithTimeout('/api/favorites', { credentials: 'same-origin' })
      .then((response) => response.json().catch(() => ({})))
      .then(async (body) => {
        if (cancelled) return
        if (!body.ok || !Array.isArray(body.ids)) {
          setError(body.message || 'Oblíbené se nepodařilo načíst.')
          setLoading(false)
          return
        }
        // Katalog se načítá async — neoznačuj ID za chybějící dřív, než je ready.
        if (!catalogReady) {
          const { ensureRestaurantsLoaded } = await import('../data/restaurants')
          await ensureRestaurantsLoaded()
        }
        if (cancelled) return
        const places = body.ids.map((id) => getRestaurantById(id)).filter(Boolean)
        setIds(places.map((place) => place.id))
        setMissing(body.ids.length - places.length)
        setSource('account')
        setError('')
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setError('Oblíbené se nepodařilo načíst.')
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [session.authenticated, session.ready, catalogReady])

  const restaurants = useMemo(
    () => varyPixabayOnPage(attachDistances(ids.map((id) => getRestaurantById(id)).filter(Boolean))),
    [attachDistances, ids],
  )

  const login = loginPath('/oblibene')
  const signup = loginPath('/oblibene', 'signup')

  async function changePassword(event) {
    event.preventDefault()
    setPasswordState('')
    if (newPassword !== newPasswordAgain) {
      setPasswordState('Hesla se neshodují.')
      return
    }
    setAccountPending(true)
    try {
      const response = await fetchWithTimeout('/api/auth/change-password', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: newPassword }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || !body.ok) {
        setPasswordState(body.message || 'Heslo se nepodařilo změnit.')
        return
      }
      setNewPassword('')
      setNewPasswordAgain('')
      setPasswordState(body.message || 'Heslo je změněné.')
    } catch {
      setPasswordState('Heslo se nepodařilo změnit.')
    } finally {
      setAccountPending(false)
    }
  }

  async function changeEmail(event) {
    event.preventDefault()
    setEmailState('')
    setAccountPending(true)
    try {
      const response = await fetchWithTimeout('/api/auth/change-email', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: newEmail }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || !body.ok) {
        setEmailState(body.message || 'E-mail se nepodařilo změnit.')
        return
      }
      setNewEmail('')
      setEmailState(body.message || 'Poslali jsme potvrzovací odkaz.')
    } catch {
      setEmailState('E-mail se nepodařilo změnit.')
    } finally {
      setAccountPending(false)
    }
  }

  async function deleteAccount(event) {
    event.preventDefault()
    setDeleteState('Mažu účet…')
    try {
      const response = await fetchWithTimeout('/api/auth/delete-account', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ confirm: confirmDelete.trim() }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || !body.ok) {
        setDeleteState(body.message || 'Účet se nepodařilo smazat.')
        return
      }
      window.location.assign('/')
    } catch {
      setDeleteState('Účet se nepodařilo smazat.')
    }
  }

  return (
    <main className="page">
      <div className="page-head">
        <h1>Oblíbené</h1>
        <p className="page-subtitle">
          {source === 'account'
            ? 'Restaurace uložené k účtu FoodGou.'
            : 'Restaurace uložené v tomto prohlížeči. Po přihlášení je můžeš synchronizovat s účtem.'}
        </p>
      </div>

      {session.ready && session.authenticated ? (
        <div className="favorite-account" id="ucet">
          <p className="favorite-account-email" title={session.email}>
            {session.email}
          </p>
          <button type="button" className="btn btn-secondary" onClick={logout}>
            Odhlásit
          </button>
          <form className="account-settings" onSubmit={changePassword}>
            <p className="section-desc">Změna hesla u přihlášeného účtu.</p>
            <label>
              Nové heslo
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                required
                minLength={8}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </label>
            <label>
              Heslo znovu
              <input
                type="password"
                autoComplete="new-password"
                value={newPasswordAgain}
                required
                minLength={8}
                onChange={(event) => setNewPasswordAgain(event.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-secondary" disabled={accountPending}>
              Uložit heslo
            </button>
            {passwordState ? <p role="status">{passwordState}</p> : null}
          </form>
          <form className="account-settings" onSubmit={changeEmail}>
            <p className="section-desc">
              Změna e-mailu vyžaduje potvrzení odkazu na nové adrese. Stará adresa zůstane, dokud odkaz
              neotevřeš.
            </p>
            <label>
              Nový e-mail
              <input
                type="email"
                autoComplete="email"
                value={newEmail}
                required
                onChange={(event) => setNewEmail(event.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-secondary" disabled={accountPending}>
              Poslat potvrzení
            </button>
            {emailState ? <p role="status">{emailState}</p> : null}
          </form>
          <form className="account-delete" onSubmit={deleteAccount}>
            <p className="section-desc">
              Smazání účtu zruší přihlášení a účet ve FoodGou. Katalog podniků se tím nemění.
            </p>
            <label>
              Pro potvrzení napiš SMAZAT
              <input
                value={confirmDelete}
                onChange={(event) => setConfirmDelete(event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <button type="submit" className="btn btn-secondary" disabled={confirmDelete.trim() !== 'SMAZAT'}>
              Smazat účet natrvalo
            </button>
            {deleteState ? <p role="status">{deleteState}</p> : null}
          </form>
        </div>
      ) : null}

      {!session.ready || (session.authenticated && loading) || (!session.authenticated && !catalogReady) ? (
        <p className="page-subtitle">Načítám oblíbené…</p>
      ) : null}

      {session.ready && !session.authenticated ? (
        <div className="favorite-auth-cta" aria-label="Přihlášení a registrace">
          <Link to={login} className="btn btn-primary favorite-auth-login">
            Přihlásit se
          </Link>
          <Link to={signup} className="btn btn-secondary favorite-auth-register">
            Registrace
          </Link>
          <p className="favorite-auth-note">Po přihlášení se oblíbené uloží k účtu.</p>
        </div>
      ) : null}

      {error ? (
        <p className="page-subtitle" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && session.ready && restaurants.length === 0 && !error ? (
        <div className="empty-state">
          <p>Zatím tu nic není. Ulož podnik tlačítkem srdce v detailu.</p>
          {missing > 0 ? (
            <p className="section-desc" role="status">
              {missing} uložených ID už v katalogu není.
            </p>
          ) : null}
          <Link to="/results" className="btn btn-primary">
            Najít podnik
          </Link>
        </div>
      ) : null}

      {restaurants.length > 0 ? (
        <ul className="restaurant-list">
          {restaurants.map((restaurant, index) => (
            <li key={restaurant.id}>
              <RestaurantCard restaurant={restaurant} index={index} />
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  )
}
