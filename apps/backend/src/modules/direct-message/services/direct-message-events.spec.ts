import { interval, merge, Observable } from 'rxjs';
import { DirectMessageEvents } from './direct-message-events';

// Whether the stream ended, and what it heard until then.
type Watched<T> = { heard: T[]; hasEnded: boolean };

const watch = <T>(stream: Observable<T>): Watched<T> => {
  const heard: T[] = [];
  const state: Watched<T> = { heard, hasEnded: false };
  stream.subscribe({
    next: (value) => heard.push(value),
    complete: () => (state.hasEnded = true),
  });
  return state;
};

describe('DirectMessageEvents', () => {
  const read = { type: 'read' as const, friendId: 'f1' };

  it('gives each user only what concerns them', () => {
    const events = new DirectMessageEvents();
    const jana = watch(events.for('jana'));

    events.publish('libor', read);
    events.publish('jana', read);

    expect(jana.heard).toEqual([read]);
  });

  describe('when the backend stops', () => {
    afterEach(() => jest.useRealTimers());

    it('ends an open stream, even one kept open by a ping', () => {
      jest.useFakeTimers();
      const events = new DirectMessageEvents();
      const stream = watch(
        events.untilStopped(merge(events.for('jana'), interval(1000))),
      );

      events.onModuleDestroy();

      expect(stream.hasEnded).toBe(true);
    });

    it('ends a stream opened after the stop began', () => {
      jest.useFakeTimers();
      const events = new DirectMessageEvents();
      events.onModuleDestroy();

      const stream = watch(events.untilStopped(interval(1000)));

      expect(stream.hasEnded).toBe(true);
    });
  });
});
