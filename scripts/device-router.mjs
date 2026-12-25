/**
 * `next/navigation` in the device's worker (`scripts/device-worker.mjs`): the day drawn ahead to
 * HTML (`oggi/day-html.tsx`) goes nowhere, so its router does nothing.
 */
const none = () => {};
export const useRouter = () => ({ push: none, replace: none, refresh: none });
export const usePathname = () => "/oggi";
export const useSearchParams = () => new URLSearchParams();
