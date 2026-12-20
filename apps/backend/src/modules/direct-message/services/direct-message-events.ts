import { DirectMessageEvent } from '@/modules/direct-message/domain/direct-message';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { filter, map, Observable, Subject } from 'rxjs';

type Addressed = { userId: string; event: DirectMessageEvent };

// ADR-0049: who should hear what, within this process. Production runs one
// backend instance; with more, this moves to PostgreSQL LISTEN/NOTIFY and
// nothing that publishes or listens changes.
@Injectable()
export class DirectMessageEvents implements OnModuleDestroy {
  private readonly events = new Subject<Addressed>();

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

  // Ends every open stream, so shutting down does not wait for the browsers.
  onModuleDestroy(): void {
    this.events.complete();
  }
}
