/** Sample sizes customers can order (feet). */
export const SAMPLE_SIZES = [
  { id: "1x2", width: 1, length: 2 },
  { id: "2x3", width: 2, length: 3 },
  { id: "3x4", width: 3, length: 4 },
] as const;

export type SampleSizeId = (typeof SAMPLE_SIZES)[number]["id"];

export const sampleSizeLabel = (id: string) => {
  const s = SAMPLE_SIZES.find((x) => x.id === id);
  return s ? `${s.width} × ${s.length} feet` : id;
};

export const SAMPLE_STATUSES = [
  { id: "new", label: "New" },
  { id: "in_progress", label: "In progress" },
  { id: "dispatched", label: "Dispatched" },
  { id: "cancelled", label: "Cancelled" },
] as const;

export type SampleStatus = (typeof SAMPLE_STATUSES)[number]["id"];

export const sampleStatusLabel = (id: string) => SAMPLE_STATUSES.find((s) => s.id === id)?.label ?? id;

/** How each status reads to the customer who ordered the sample. */
export const CUSTOMER_STATUS: Record<SampleStatus, { label: string; text: string }> = {
  new: { label: "Received", text: "We have received your request and will start on it soon." },
  in_progress: { label: "Being prepared", text: "Your sample is being prepared." },
  dispatched: { label: "Dispatched", text: "Your sample is on its way." },
  cancelled: { label: "Cancelled", text: "This request was cancelled. Please contact us if you have any questions." },
};

export const customerStatusLabel = (id: string) => CUSTOMER_STATUS[id as SampleStatus]?.label ?? id;

/** Short reference shown to people, from the request id. */
export const sampleRef = (id: string) => `SR-${id.slice(-6).toUpperCase()}`;
