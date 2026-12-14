// Set this to false for the krypticvault.app deployment.
export const is_local_dev = true;
export const API_BASE = is_local_dev
  ? "/api"
  : "https://api.krypticvault.app/api";
