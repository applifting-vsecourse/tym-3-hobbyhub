// #307, ADR-0033: the person's own data as CSV files, one per area. Only what
// is theirs: no other person's name, e-mail or words, only the titles of the
// events and groups their rows are about.

export type CsvValue = string | number | boolean | Date | null | undefined;

export type AccountExport = {
  profile: { field: string; value: CsvValue }[];
  groups: {
    group: string;
    kind: 'MEMBERSHIP' | 'MEMBERSHIP_REQUEST';
    /** The role for a membership, the status for a request. */
    state: string;
    date: Date;
  }[];
  events: {
    event: string;
    eventStartAt: Date;
    kind:
      | 'ORGANIZER'
      | 'CO_ORGANIZER'
      | 'PARTICIPATION'
      | 'PARTICIPATION_REQUEST'
      | 'INTEREST';
    /** The participation's or request's status; empty where there is none. */
    state: string | null;
    date: Date;
  }[];
  texts: {
    kind:
      | 'BIO'
      | 'EVENT_DESCRIPTION'
      | 'EVENT_EQUIPMENT'
      | 'EVENT_NOTES'
      | 'EVENT_CANCELLATION_NOTE'
      | 'GROUP_DESCRIPTION'
      | 'GROUP_TAGLINE'
      | 'PARTICIPATION_REQUEST_MESSAGE'
      | 'PARTICIPATION_CANCELLATION_MESSAGE'
      | 'MEMBERSHIP_REQUEST_MESSAGE'
      | 'RATING_COMMENT'
      | 'REPORT';
    /** The event or group the text belongs to; empty for the bio. */
    about: string | null;
    date: Date | null;
    text: string;
  }[];
};

const cell = (value: CsvValue): string => {
  if (value === null || value === undefined) return '';
  const text = value instanceof Date ? value.toISOString() : String(value);
  // A cell a spreadsheet would run as a formula is kept as text.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/**
 * RFC 4180 CSV with a BOM, so a spreadsheet opens the Czech letters right.
 */
export const toCsv = (header: string[], rows: CsvValue[][]): string =>
  '\uFEFF' +
  [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') +
  '\r\n';

/** The files of the ZIP, by name. */
export const accountExportFiles = (
  data: AccountExport,
): Record<string, string> => ({
  'profile.csv': toCsv(
    ['field', 'value'],
    data.profile.map((row) => [row.field, row.value]),
  ),
  'groups.csv': toCsv(
    ['group', 'kind', 'state', 'date'],
    data.groups.map((row) => [row.group, row.kind, row.state, row.date]),
  ),
  'events.csv': toCsv(
    ['event', 'event_start', 'kind', 'state', 'date'],
    data.events.map((row) => [
      row.event,
      row.eventStartAt,
      row.kind,
      row.state,
      row.date,
    ]),
  ),
  'texts.csv': toCsv(
    ['kind', 'about', 'date', 'text'],
    data.texts.map((row) => [row.kind, row.about, row.date, row.text]),
  ),
});
