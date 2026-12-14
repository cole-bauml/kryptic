// Keep this flag aligned with web/config.js and extension/config.js.
export const is_local_dev = true;
export const CLIENT_ORIGIN = is_local_dev
  ? "http://localhost:5173"
  : "https://krypticvault.app";
export const WEBAUTHN_RP_ID = is_local_dev ? "localhost" : "krypticvault.app";
