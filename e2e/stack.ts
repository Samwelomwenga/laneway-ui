// These match compose.e2e.yaml. The app runs on localhost:3000 because the API's Development config
// allows that origin and builds its email links from it. Next calls the API by IP: `localhost` can
// resolve to ::1, which the API doesn't trust as a proxy.
export const APP_URL = "http://localhost:3000"

export const API_URL = "http://127.0.0.1:8080"

export const UNSERVED_STORAGE_ORIGIN = "http://127.0.0.1:54321"

export const DATABASE_URL = "postgresql://laneway:laneway@127.0.0.1:55432/laneway"
