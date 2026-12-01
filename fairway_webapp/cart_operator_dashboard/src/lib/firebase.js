import { initializeApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from "firebase/auth";
import { firebaseConfig, localEmulators } from "./environment";

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
if (localEmulators) {
  connectFirestoreEmulator(db, localEmulators.firestoreHost, localEmulators.firestorePort);
  connectAuthEmulator(auth, localEmulators.authUrl);
}
export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  hd: "fairwayrefresh.com"
});