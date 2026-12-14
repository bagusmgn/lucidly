import App from "./App";
import { LockScreen } from "./components/LockScreen";
import { useAppLock } from "./lib/lock";

// Saat terkunci, isi aplikasi tidak dirender sama sekali (hanya layar PIN).
export default function Root() {
  const lock = useAppLock();
  return lock.locked ? <LockScreen lock={lock} /> : <App lock={lock} />;
}
