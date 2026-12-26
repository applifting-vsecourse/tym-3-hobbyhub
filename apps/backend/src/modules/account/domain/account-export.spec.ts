import { AccountExport, accountExportFiles, toCsv } from './account-export';

const BOM = '\uFEFF';

describe('toCsv', () => {
  it('writes a header and rows with a BOM and CRLF', () => {
    expect(toCsv(['a', 'b'], [['x', 1]])).toBe(`${BOM}a,b\r\nx,1\r\n`);
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(toCsv(['text'], [['Ahoj, "kluci"\nzítra']])).toBe(
      `${BOM}text\r\n"Ahoj, ""kluci""\nzítra"\r\n`,
    );
  });

  it('keeps a would-be formula as text', () => {
    expect(toCsv(['text'], [['=HYPERLINK("x")'], ['-1+1'], ['@SUM']])).toBe(
      `${BOM}text\r\n"'=HYPERLINK(""x"")"\r\n'-1+1\r\n'@SUM\r\n`,
    );
  });

  it('leaves a negative number a number, such as a longitude west of Greenwich', () => {
    expect(toCsv(['n'], [['-0.1278'], [-3], ['-12']])).toBe(
      `${BOM}n\r\n-0.1278\r\n-3\r\n-12\r\n`,
    );
  });

  it('leaves null and undefined empty and writes dates as ISO', () => {
    expect(
      toCsv(
        ['a', 'b', 'c'],
        [[null, undefined, new Date('2030-01-01T10:00:00Z')]],
      ),
    ).toBe(`${BOM}a,b,c\r\n,,2030-01-01T10:00:00.000Z\r\n`);
  });
});

describe('accountExportFiles', () => {
  const data: AccountExport = {
    profile: [{ field: 'nickname', value: 'jana' }],
    groups: [
      {
        group: 'Florbalisté',
        kind: 'MEMBERSHIP',
        state: 'MEMBER',
        date: new Date('2030-01-01T00:00:00Z'),
      },
    ],
    events: [],
    ratings: [
      {
        event: 'Florbal',
        stars: 4,
        comment: null,
        date: new Date('2030-01-02T00:00:00Z'),
      },
    ],
    subscription: [],
    texts: [{ kind: 'BIO', about: null, date: null, text: 'Hraju rád.' }],
  };

  it('makes one CSV per area', () => {
    expect(Object.keys(accountExportFiles(data)).sort()).toEqual([
      'events.csv',
      'groups.csv',
      'profile.csv',
      'ratings.csv',
      'subscription.csv',
      'texts.csv',
    ]);
  });

  it('puts the rows under their header', () => {
    const files = accountExportFiles(data);
    expect(files['profile.csv']).toBe(`${BOM}field,value\r\nnickname,jana\r\n`);
    expect(files['groups.csv']).toBe(
      `${BOM}group,kind,state,date\r\nFlorbalisté,MEMBERSHIP,MEMBER,2030-01-01T00:00:00.000Z\r\n`,
    );
    expect(files['events.csv']).toBe(
      `${BOM}event,event_start,kind,state,date,attended\r\n`,
    );
    expect(files['ratings.csv']).toBe(
      `${BOM}event,stars,comment,date\r\nFlorbal,4,,2030-01-02T00:00:00.000Z\r\n`,
    );
    expect(files['texts.csv']).toBe(
      `${BOM}kind,about,date,text\r\nBIO,,,Hraju rád.\r\n`,
    );
  });
});
