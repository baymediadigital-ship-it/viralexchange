import { HEARD_FROM } from "./report";

// Cleans the lead-source fields forms send with a submission (see lib/analytics/client.ts).

export type LeadSource = { heardFrom?: string; firstTouch?: string };

export const cleanHeardFrom = (v?: string) => (HEARD_FROM.some((h) => h.value === v) ? v! : null);

export const cleanFirstTouch = (v?: string) => {
  const s = v?.trim().toLowerCase().slice(0, 80);
  return s && /^[a-z0-9:._-]+$/.test(s) ? s : null;
};
