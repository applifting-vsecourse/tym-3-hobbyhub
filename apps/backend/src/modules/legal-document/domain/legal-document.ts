// #2, ADR-0047: the terms of use and the privacy policy. Each has its own
// versions; a version is valid from a day until a newer one takes over.
export const LEGAL_DOCUMENT_TYPES = ['TERMS', 'PRIVACY'] as const;
export type LegalDocumentType = (typeof LEGAL_DOCUMENT_TYPES)[number];

export const LEGAL_DOCUMENT_VERSION_MAX_LENGTH = 20;

export type LegalDocumentVersion = {
  version: string;
  /** The first calendar day (Europe/Prague) the version is valid, YYYY-MM-DD. */
  effectiveFrom: string;
};

export type LegalDocument = LegalDocumentVersion & {
  type: LegalDocumentType;
  contentCs: string;
  contentEn: string;
};

/** A document with every version valid so far, the one valid now first. */
export type LegalDocumentWithVersions = LegalDocument & {
  versions: LegalDocumentVersion[];
};

/** The versions someone signing up now agrees to and is informed by. */
export type CurrentLegalVersions = {
  termsVersion: string;
  privacyVersion: string;
};

/**
 * The calendar day of `at` in Prague, YYYY-MM-DD: a version starts at midnight
 * there, not an hour or two later when the server's UTC day changes.
 */
export function pragueDay(at: Date): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const part = (type: string): string =>
    parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
