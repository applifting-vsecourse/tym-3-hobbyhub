// ADR-0036: the person's own data as CSV files, one per area. Only what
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
    /** ADR-0056: of a participation, whether an organizer marked them as there. */
    attended?: boolean | null;
    date: Date;
  }[];
  /** Every rating the person gave, with or without a comment. */
  ratings: {
    event: string;
    stars: number;
    comment: string | null;
    date: Date;
  }[];
  /** The subscription (one row) and the payments, as the person paid them. */
  subscription: {
    kind: 'SUBSCRIPTION' | 'PAYMENT';
    /** The payment's type; empty for the subscription. */
    type: string | null;
    status: string;
    amount: number | null;
    currency: string | null;
    cardLast4: string | null;
    periodStart: Date | null;
    periodEnd: Date | null;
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
      // ADR-0052: the noticeboard of an event.
      | 'EVENT_MESSAGE'
      | 'BOARD_REACTION'
      | 'BOARD_VOTE'
      | 'REPORT'
      | 'DIRECT_MESSAGE'
      | 'DIRECT_MESSAGE_REACTION';
    /**
     * The event or group the text belongs to; empty for the bio, reports,
     * direct messages and the reactions to them, which would name another person.
     */
    about: string | null;
    date: Date | null;
    text: string;
  }[];
};

const cell = (value: CsvValue): string => {
  if (value === null || value === undefined) return '';
  const text = value instanceof Date ? value.toISOString() : String(value);
  // A cell a spreadsheet would run as a formula is kept as text.
  // A plain number (a west longitude, a negative amount) is no formula.
  const isNumber = typeof value === 'number' || /^-?\d+(\.\d+)?$/.test(text);
  const safe = !isNumber && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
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
    ['event', 'event_start', 'kind', 'state', 'date', 'attended'],
    data.events.map((row) => [
      row.event,
      row.eventStartAt,
      row.kind,
      row.state,
      row.date,
      row.attended,
    ]),
  ),
  'ratings.csv': toCsv(
    ['event', 'stars', 'comment', 'date'],
    data.ratings.map((row) => [row.event, row.stars, row.comment, row.date]),
  ),
  'subscription.csv': toCsv(
    [
      'kind',
      'type',
      'status',
      'amount_heller',
      'currency',
      'card_last4',
      'period_start',
      'period_end',
      'date',
    ],
    data.subscription.map((row) => [
      row.kind,
      row.type,
      row.status,
      row.amount,
      row.currency,
      row.cardLast4,
      row.periodStart,
      row.periodEnd,
      row.date,
    ]),
  ),
  'texts.csv': toCsv(
    ['kind', 'about', 'date', 'text'],
    data.texts.map((row) => [row.kind, row.about, row.date, row.text]),
  ),
});
