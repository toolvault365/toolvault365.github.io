import {initializeApp} from 'firebase/app'
import {getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut} from 'firebase/auth'
import {getFirestore} from 'firebase/firestore'

const app = initializeApp({
  apiKey: 'AIzaSyBwFiYMedIgRaP9e6UoB6AHmkrLqHmbNRY',
  authDomain: 'toolvault365-e2150.firebaseapp.com',
  projectId: 'toolvault365-e2150',
  storageBucket: 'toolvault365-e2150.firebasestorage.app',
  messagingSenderId: '606615429433',
  appId: '1:606615429433:web:6bd54edea2f26827ab48e8'
})
export const db = getFirestore(app)
const auth = getAuth(app)
const provider = new GoogleAuthProvider()
provider.setCustomParameters({prompt: 'select_account'})
export const login = () => signInWithPopup(auth,provider)
export const logout = () => signOut(auth)
export const watchAuth = callback => onAuthStateChanged(auth,callback)

export async function allowed(user) {
  const token = await user.getIdTokenResult()
  if (token.signInProvider !== 'google.com' || !user.emailVerified) return false
  // Keep the administrator's email out of the public site. Firestore rules enforce access.
  const bytes = new TextEncoder().encode(user.email.trim().toLowerCase())
  const digest = await crypto.subtle.digest('SHA-256',bytes)
  const hash = Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
  return hash === '5a912927b2a8d55f4183134146b23de017877db611bb132e39e16f0c6557d606'
}
