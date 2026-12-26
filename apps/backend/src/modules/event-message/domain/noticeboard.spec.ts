import { boardMessageOf, BoardMessageRecord, isBoardOpen } from './noticeboard';

const record: BoardMessageRecord = {
  id: 'm1',
  createdAt: new Date('2030-01-01T10:00:00Z'),
  editedAt: null,
  body: 'Kdy se sejdeme?',
  isForEveryone: false,
  mainOrganizerId: 'org',
  sender: { id: 'org', name: 'Tomáš', image: null },
  reactions: [
    { userId: 'p1', emoji: '👍' },
    { userId: 'p2', emoji: '👍' },
  ],
  pollOptions: [
    { id: 'a', label: '18:00' },
    { id: 'b', label: '19:00' },
  ],
  pollVotes: [{ userId: 'p2', optionId: 'b' }],
};

describe('boardMessageOf', () => {
  it('counts, marks the own choice and says nobody else', () => {
    const message = boardMessageOf(record, {
      userId: 'p2',
      isOrganizer: false,
    });

    expect(message.reactions[0]).toEqual({
      emoji: '👍',
      count: 2,
      isMine: true,
    });
    expect(message.poll).toEqual({
      options: [
        { id: 'a', label: '18:00', count: 0 },
        { id: 'b', label: '19:00', count: 1 },
      ],
      myOptionId: 'b',
    });
    expect(message).toMatchObject({
      isForPicked: false,
      canEdit: false,
      canDelete: false,
    });
    expect(JSON.stringify(message)).not.toContain('p1');
  });

  it.each([
    ['org', true],
    ['co', false],
  ])('lets %s edit: %s, and delete either way', (userId, canEdit) => {
    expect(
      boardMessageOf(
        { ...record, pollOptions: [] },
        { userId, isOrganizer: true },
      ),
    ).toMatchObject({ canEdit, canDelete: true, isForPicked: true });
  });
});

it('never offers to edit the question of a poll', () => {
  expect(
    boardMessageOf(record, { userId: 'org', isOrganizer: true }).canEdit,
  ).toBe(false);
});

describe('isBoardOpen', () => {
  const now = new Date('2030-01-01T12:00:00Z');
  const event = {
    status: 'PUBLISHED' as const,
    endAt: new Date('2030-01-01T13:00:00Z'),
  };

  it('takes reactions until the event ends', () => {
    expect(isBoardOpen(event, now)).toBe(true);
    expect(isBoardOpen(event, event.endAt)).toBe(false);
    expect(isBoardOpen({ ...event, status: 'CANCELLED' }, now)).toBe(false);
  });
});
