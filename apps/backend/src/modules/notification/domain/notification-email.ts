import {
  EventChange,
  Notification,
  NotificationType,
} from '@/modules/notification/domain/notification';

// ADR-0018: what the e-mail of a notification says. The visibility
// matrix (docs/visibility-matrix/README.md, "Notifikace a e-mail nesou jen
// důvod a odkaz") keeps it to the reason and a link: an e-mail lives outside
// the login, can be forwarded and nobody can take it back. So it names no
// person and no event or group, not even a public one: the e-mail cannot
// know whether it stays public. The detail is behind the button, where the
// matrix applies. Czech only for now. The one exception is EVENT_PROMOTED
// (ADR-0034): a paid invitation to a public event names the event, its
// activity, time and city, and says that it is paid for.

export type NotificationForEmail = Notification & {
  recipient: {
    email: string;
    emailVerified: boolean;
    // The types the recipient switched off for e-mail. The bell
    // shows them all the same (ADR-0015), except promotions (ADR-0060).
    disabledNotifications: readonly NotificationType[];
  };
};

export type NotificationEmailContent = {
  subject: string;
  heading: string;
  body?: string;
  buttonLabel: string;
  // Where the button leads in the frontend, the same page as the bell's link.
  path: string;
  critical: boolean;
  // An invitation is worth nothing once the event has started.
  validUntil?: Date;
};

// Someone who goes would come for nothing without these, so they go first
// and may use the reserve of the daily budget. A reminder is worth
// nothing once it is late, so it goes first too (ADR-0021). So does a free
// seat: it goes to whoever signs up first, so a late e-mail is a seat
// already taken (ADR-0030, dodatek).
export const CRITICAL_NOTIFICATION_TYPES: readonly NotificationType[] = [
  'EVENT_CHANGED',
  'EVENT_CANCELLED',
  'EVENT_HIDDEN',
  'EVENT_REMINDER',
  'HOSTED_EVENT_REMINDER',
  'SPOT_AVAILABLE',
  // ADR-0051: the seat is theirs at once, maybe just before the start.
  'SUBSTITUTE_PROMOTED',
];

const changedHeading = (changes: EventChange[]): string => {
  const time = changes.includes('TIME');
  const place = changes.includes('PLACE');
  if (time && !place) return 'Akce, na kterou jdeš, má nový čas';
  if (place && !time) return 'Akce, na kterou jdeš, má nové místo';
  return 'Akce, na kterou jdeš, má nový čas i místo';
};

const changedBody = (changes: EventChange[]): string => {
  const time = changes.includes('TIME');
  const place = changes.includes('PLACE');
  if (time && !place) {
    return 'Podívej se na nový termín a zkontroluj, jestli ti vyhovuje.';
  }
  if (place && !time) return 'Podívej se, kde se akce nově koná.';
  return 'Podívej se na nový termín i místo akce.';
};

type Draft = Omit<NotificationEmailContent, 'subject' | 'critical'>;

// The e-mails are in Czech and the events are read in Prague time.
const startFormat = new Intl.DateTimeFormat('cs-CZ', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Europe/Prague',
});

// ADR-0034: the paid invitation. Neither the organizer's name nor more
// of the address than the city; "Propagovaná akce" is the label the matrix
// asks for. The title is one line, as the subject must be.
const promotionDraft = (
  notification: Notification,
  event: { id: string; title: string },
): Draft | null => {
  const { promotion, startsAt } = notification.payload;
  if (!promotion || !startsAt) return null;
  const start = new Date(startsAt);
  const facts = [
    promotion.activity,
    startFormat.format(start),
    promotion.city ?? 'online',
  ].join(' · ');
  return {
    heading: `Propagovaná akce: ${event.title.replace(/\s+/g, ' ').trim()}`,
    body: `${facts}. Pozvánku dostáváš, protože máš tuhle aktivitu mezi oblíbenými. Organizátor za propagaci platí.`,
    buttonLabel: 'Zobrazit akci',
    path: `/events/${event.id}`,
    validUntil: start,
  };
};

const eventDraft = (
  notification: Notification,
  event: { id: string; title: string },
): Draft | null => {
  const { type, payload } = notification;
  const eventId = event.id;
  const eventPath = `/events/${eventId}`;
  switch (type) {
    case 'NEW_REQUESTS':
      return {
        heading: 'Máš novou žádost o účast na své akci',
        body: 'Žádost čeká na tvoje rozhodnutí. Schválit nebo zamítnout ji můžeš ve správě účastníků.',
        buttonLabel: 'Zobrazit žádosti',
        path: `${eventPath}/participants?tab=requests`,
      };
    case 'REQUEST_DECIDED':
      return payload.decision === 'REJECTED'
        ? {
            heading: 'Tvoje žádost o účast na akci byla zamítnuta',
            body: 'Podrobnosti najdeš v detailu akce.',
            buttonLabel: 'Zobrazit akci',
            path: eventPath,
          }
        : payload.asSubstitute
          ? {
              heading: 'Jsi náhradníkem na akci',
              body: 'Akce je plná. Jakmile se uvolní místo, dostaneš ho a dáme ti vědět. Své pořadí najdeš v detailu akce.',
              buttonLabel: 'Zobrazit akci',
              path: eventPath,
            }
          : {
              heading: 'Tvoje žádost o účast na akci byla schválena',
              body: 'Máš místo. Podrobnosti najdeš v detailu akce.',
              buttonLabel: 'Zobrazit akci',
              path: eventPath,
            };
    // ADR-0051: the seat is already theirs; whoever cannot come any more
    // gives it back like any participant.
    case 'SUBSTITUTE_PROMOTED':
      return {
        heading: 'Uvolnilo se místo a je tvoje',
        body: 'Na akci, kde čekáš jako náhradník, máš teď místo. Pokud už nemůžeš, odhlas se v detailu akce, ať ho dostane další.',
        buttonLabel: 'Zobrazit akci',
        path: eventPath,
      };
    // To every organizer; like a cancellation, who it was is behind the
    // button.
    case 'SUBSTITUTE_TOOK_SEAT':
      return {
        heading: 'Na uvolněné místo tvé akce postoupil náhradník',
        body: 'Kdo to je, najdeš v přehledu účastníků akce.',
        buttonLabel: 'Zobrazit akci',
        path: eventPath,
      };
    case 'EVENT_CHANGED': {
      const changes = payload.changes ?? [];
      return {
        heading: changedHeading(changes),
        body: changedBody(changes),
        buttonLabel: 'Zobrazit akci',
        path: eventPath,
      };
    }
    // No title, time or place; they are behind the button. Nor "zítra"
    // or "za 2 hodiny": a late reminder may go after an outage, and the
    // e-mail may be read later still (ADR-0021).
    case 'EVENT_REMINDER':
      return {
        heading: 'Akce, na kterou jdeš, se blíží',
        body: 'Kdy a kde se akce koná, najdeš v jejím detailu.',
        buttonLabel: 'Zobrazit akci',
        path: eventPath,
      };
    // The organizers; how full it is stays in the app, like the names.
    case 'HOSTED_EVENT_REMINDER':
      return {
        heading: 'Tvoje akce se blíží',
        body: 'Kolik lidí přijde, najdeš v přehledu účastníků akce.',
        buttonLabel: 'Zobrazit účastníky',
        path: `${eventPath}/participants?tab=participants`,
      };
    // ADR-0027: no title and no date; the deadline is behind the
    // button, and the e-mail may be read later than it went out.
    case 'RATING_PROMPT':
      return payload.prompt === 'LAST_CALL'
        ? {
            heading: 'Poslední den na ohodnocení organizátora',
            body: 'Zítra už hodnotit nepůjde. Organizátor tvoje hodnocení uvidí, až lhůta skončí.',
            buttonLabel: 'Ohodnotit',
            path: `${eventPath}/ratings`,
          }
        : {
            heading: 'Jak se ti akce líbila? Ohodnoť organizátora',
            body: 'Hodnotit můžeš týden od konce akce. Organizátor tvoje hodnocení uvidí, až lhůta skončí.',
            buttonLabel: 'Ohodnotit',
            path: `${eventPath}/ratings`,
          };
    case 'HOSTED_RATING_PROMPT':
      return payload.prompt === 'LAST_CALL'
        ? {
            heading: 'Poslední den na ohodnocení účastníků tvé akce',
            body: 'Zítra už hodnotit nepůjde. Účastníci tvoje hodnocení uvidí, až lhůta skončí.',
            buttonLabel: 'Ohodnotit účastníky',
            path: `${eventPath}/ratings`,
          }
        : {
            heading: 'Jací byli spoluhráči? Ohodnoť účastníky své akce',
            body: 'Hodnotit můžeš týden od konce akce, i ty, kdo nepřišli. Účastníci tvoje hodnocení uvidí, až lhůta skončí.',
            buttonLabel: 'Ohodnotit účastníky',
            path: `${eventPath}/ratings`,
          };
    case 'EVENT_CANCELLED':
      return {
        heading: 'Akce, na kterou jdeš, byla zrušena',
        body: 'Organizátor akci zrušil. Podrobnosti najdeš v detailu akce.',
        buttonLabel: 'Zobrazit akci',
        path: eventPath,
      };
    // ADR-0022: the organizers' copy carries the reason (not in the
    // e-mail, only behind the button); the others' copy does not, and their
    // button leads to their own events, since the event does not exist for
    // them any more.
    case 'EVENT_HIDDEN':
      return payload.reason !== undefined
        ? {
            heading: 'Tvoji akci skryl správce',
            body: 'Akci teď nikdo jiný nevidí. Důvod najdeš v detailu akce.',
            buttonLabel: 'Zobrazit akci',
            path: eventPath,
          }
        : {
            heading: 'Akce, kterou máš v přehledu, byla odstraněna',
            body: 'Akci odstranil správce HobbyHubu. Přehled svých akcí najdeš v aplikaci.',
            buttonLabel: 'Moje akce',
            path: '/my-events',
          };
    case 'EVENT_RESTORED':
      return {
        heading: 'Akce, kterou máš v přehledu, je zpět',
        body: 'Správce akci znovu zveřejnil. Podrobnosti najdeš v detailu akce.',
        buttonLabel: 'Zobrazit akci',
        path: eventPath,
      };
    // To every organizer. The participant's words stay out like
    // their name: the organizers read both on the participants page, under
    // "Odhlášení", which the event detail links to.
    case 'PARTICIPANT_CANCELLED':
      return {
        heading: 'Účastník se odhlásil z tvé akce',
        body: 'Uvolnilo se místo. Kdo to byl a proč, najdeš v přehledu účastníků akce.',
        buttonLabel: 'Zobrazit akci',
        path: eventPath,
      };
    // To the people watching the full event. No title and no count of
    // seats; whether one is still free is behind the button.
    // Nothing about the head start either: a forwarded e-mail would tell who
    // has premium. The bell and the detail say it.
    case 'SPOT_AVAILABLE':
      return {
        heading: 'Na akci, kterou hlídáš, se uvolnilo místo',
        body: 'Místo ti nedržíme: dostane ho, kdo se přihlásí první. Přihlásit se můžeš v detailu akce.',
        buttonLabel: 'Zobrazit akci',
        path: eventPath,
      };
    case 'EVENT_PROMOTED':
      return promotionDraft(notification, event);
    // ADR-0040: an organizer's message. Neither the words, nor the
    // event, nor who wrote: the organizer may write anything, and the e-mail
    // lives outside the login. The bell shows it whole, so the button leads
    // there, not to the event, which does not show it.
    case 'EVENT_MESSAGE':
      return {
        heading: 'Máš novou zprávu od organizátora akce',
        body: 'Organizátor akce, na kterou jdeš, poslal zprávu účastníkům. Co píše, uvidíš v upozorněních v aplikaci.',
        buttonLabel: 'Zobrazit zprávu',
        path: '/notifications',
      };
    default:
      return null;
  }
};

const groupDraft = (
  notification: Notification,
  groupId: string,
): Draft | null => {
  const { type, payload } = notification;
  const groupPath = `/groups/${groupId}`;
  switch (type) {
    case 'NEW_REQUESTS':
      return {
        heading: 'Máš novou žádost o členství ve své skupině',
        body: 'Žádost čeká na rozhodnutí zakladatele nebo správce skupiny.',
        buttonLabel: 'Zobrazit žádosti',
        path: `${groupPath}/members?tab=requests`,
      };
    case 'REQUEST_DECIDED':
      return payload.decision === 'REJECTED'
        ? {
            heading: 'Tvoje žádost o členství ve skupině byla zamítnuta',
            body: 'Podrobnosti najdeš v detailu skupiny.',
            buttonLabel: 'Zobrazit skupinu',
            path: groupPath,
          }
        : {
            heading: 'Tvoje žádost o členství ve skupině byla schválena',
            body: 'Teď jsi členem skupiny.',
            buttonLabel: 'Zobrazit skupinu',
            path: groupPath,
          };
    default:
      return null;
  }
};

// A friend request. Like every e-mail it does not say who asks; the
// name is behind the button. Its acceptance has no e-mail, only the bell.
const friendRequestDraft = (notification: Notification): Draft | null =>
  notification.type === 'FRIEND_REQUEST'
    ? {
        heading: 'Máš novou žádost o přátelství',
        body: 'Kdo tě žádá, uvidíš v aplikaci. Žádost můžeš přijmout nebo zamítnout v sekci Přátelé.',
        buttonLabel: 'Zobrazit žádosti',
        path: '/friends?tab=requests',
      }
    : null;

/**
 * The e-mail of a notification, or null when it has none: a type nothing
 * creates yet, or the event or group is gone.
 */
// ADR-0023: about neither an event nor a group. Only that the report was
// dealt with: not what it was about, nor how.
const standaloneDraft = (notification: Notification): Draft | null => {
  switch (notification.type) {
    case 'REPORT_RESOLVED':
      return {
        heading: 'Tvoje nahlášení jsme vyřídili',
        body: 'Děkujeme, že pomáháš udržet HobbyHub bezpečný. Správce tvoje nahlášení prošel a vyřídil.',
        buttonLabel: 'Zobrazit upozornění',
        path: '/notifications',
      };
    // ADR-0042: only the reason and the way to /premium: neither the
    // amount, the card nor the period. A purchase has no e-mail: the page
    // showed it as it happened.
    case 'PREMIUM_RENEWED':
      return {
        heading: 'Předplatné HobbyHub Premium se obnovilo',
        body: 'Zaplatili jsme další měsíc z tvojí uložené karty. Podrobnosti platby najdeš na stránce Premium.',
        buttonLabel: 'Zobrazit Premium',
        path: '/premium',
      };
    case 'PREMIUM_RENEWAL_FAILED':
      return {
        heading: 'Platba za HobbyHub Premium se nepovedla',
        body: 'Další měsíc se nám nepodařilo zaplatit. Premium ti zůstane do konce zaplaceného období, pak skončí. Předplatit si ho můžeš znovu na stránce Premium.',
        buttonLabel: 'Zobrazit Premium',
        path: '/premium',
      };
    case 'PREMIUM_ENDING':
      return {
        heading: 'HobbyHub Premium ti brzy skončí',
        body: 'Tvoje předplatné je zrušené, takže se další měsíc už nezaplatí. Do konce období můžeš zrušení vzít zpět na stránce Premium.',
        buttonLabel: 'Zobrazit Premium',
        path: '/premium',
      };
    case 'PREMIUM_CARD_CHANGED':
      return {
        heading: 'Karta pro HobbyHub Premium se změnila',
        body: 'Další měsíce budeme strhávat z nově ověřené karty. Pokud změna nebyla od tebe, podívej se na stránku Premium a změň si heslo.',
        buttonLabel: 'Zobrazit Premium',
        path: '/premium',
      };
    default:
      return null;
  }
};

export const notificationEmailOf = (
  notification: Notification,
): NotificationEmailContent | null => {
  const draft = notification.friendRequest
    ? friendRequestDraft(notification)
    : notification.event
      ? eventDraft(notification, notification.event)
      : notification.group
        ? groupDraft(notification, notification.group.id)
        : standaloneDraft(notification);
  if (!draft) return null;
  return {
    ...draft,
    subject: draft.heading,
    critical: CRITICAL_NOTIFICATION_TYPES.includes(notification.type),
  };
};
