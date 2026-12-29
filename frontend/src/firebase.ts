import { initializeApp } from "firebase/app"
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from "firebase/auth"

// These values are public by design; the server verifies every token.
const app = initializeApp({
  apiKey: "AIzaSyBunAuqhsxpWWIc8cdGPvz1nmsJHhmz1Vw",
  authDomain: "internq-7b393.firebaseapp.com",
  projectId: "internq-7b393",
  appId: "1:1042754325401:web:b9c72a433bdb37b0f82108"
})

export async function googleIdToken() {
  const auth = getAuth(app)
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: "select_account" })
  const { user } = await signInWithPopup(auth, provider)
  const token = await user.getIdToken()
  // The Django session keeps the user signed in, Firebase does not need to.
  await signOut(auth)
  return token
}

export function googleError(error: unknown) {
  const code = (error as { code?: string }).code
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "The Google window was closed."
  if (code === "auth/popup-blocked") return "Allow pop-ups for this site and try again."
  if (code === "auth/operation-not-allowed") return "Turn on Google in Firebase: Authentication, Sign-in method."
  if (code === "auth/unauthorized-domain") return "Add this domain in Firebase: Authentication, Settings, Authorized domains."
  return "Google sign-in failed. Try again."
}
