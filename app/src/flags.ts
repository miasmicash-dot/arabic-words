// Features that are only switched on in the staging build (and while developing), so the live app stays as it is
// until they are approved. Build staging with `npm run build:staging` (it loads .env.staging).
export const ECONOMY = import.meta.env.VITE_ECONOMY === '1' || import.meta.env.DEV
