type P = { size?: number };

export function PlusCircleIcon({ size = 26 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="13" cy="13" r="12" />
      <path d="M13 8v10M8 13h10" strokeLinecap="round" />
    </svg>
  );
}

export function PencilIcon({ size = 28 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M19.5 3.5 24.5 8.5 9 24 3 25l1-6Z" strokeLinejoin="round" />
      <path d="M16.5 6.5l5 5" />
    </svg>
  );
}

export function TrashIcon({ size = 28 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M5 7h18M11 7V4h6v3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 7l1.2 17h11.6L21 7" strokeLinejoin="round" />
      <path d="M11.5 13.5l5 5M16.5 13.5l-5 5" strokeLinecap="round" />
    </svg>
  );
}

export function CheckIcon({ size = 24 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M2 12.5 8.5 19 22 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon({ size = 16 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M2 2l12 12M14 2 2 14" strokeLinecap="round" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 18 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M3 6.5l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
