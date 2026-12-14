// Keep this flag aligned with web/config.js and server/src/config.js.
const is_local_dev = true;
const KRYPTIC_WEB_ORIGIN = is_local_dev
  ? "http://localhost:5173"
  : "https://krypticvault.app";
const KRYPTIC_API_ORIGIN = is_local_dev
  ? "http://localhost:5173"
  : "https://api.krypticvault.app";
