import { DirectMessageEvent } from '@/modules/direct-message/domain/direct-message';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import {
  filter,
  map,
  Observable,
  ReplaySubject,
  Subject,
  takeUntil,
} from 'rxjs';

type Addressed = { userId: string; event: DirectMessageEvent };

// ADR-0049: who should hear what, within this process. Production runs one
// backend instance; with more, this moves to PostgreSQL LISTEN/NOTIFY and
// nothing that publishes or listens changes.
@Injectable()
export class DirectMessageEvents implements OnModuleDestroy {
  private readonly events = new Subject<Addressed>();
  // Replayed, so a stream opened while the backend is already stopping ends
  // at once too.
  private readonly stopped = new ReplaySubject<void>(1);

  publish(userId: string, event: DirectMessageEvent): void {
    this.events.next({ userId, event });
  }

  /** What concerns this one user, as long as they listen. */
  for(userId: string): Observable<DirectMessageEvent> {
    return this.events.pipe(
      filter((addressed) => addressed.userId === userId),
      map((addressed) => addressed.event),
    );
  }

  /**
   * Ends `stream` when the backend stops. A stop waits for every open
   * connection, and the ping keeps a stream open for as long as the browser
   * listens: without this a deploy would wait until the container is killed.
   */
  untilStopped<T>(stream: Observable<T>): Observable<T> {
    return stream.pipe(takeUntil(this.stopped));
  }

  onModuleDestroy(): void {
    this.stopped.next();
    this.stopped.complete();
    this.events.complete();
  }
}
