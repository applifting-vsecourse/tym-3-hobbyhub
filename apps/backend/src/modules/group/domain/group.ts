import { Activity } from '@/modules/activity/domain/activity';
import { FriendRelation } from '@/modules/friendship/domain/friendship';

export const GROUP_NAME_MIN_LENGTH = 3;
export const GROUP_NAME_MAX_LENGTH = 80;
export const GROUP_DESCRIPTION_MAX_LENGTH = 2000;
export const GROUP_LOCATION_MAX_LENGTH = 100;
export const GROUP_SCHEDULE_MAX_LENGTH = 100;
export const GROUP_TAGLINE_MAX_LENGTH = 120;

export type GroupRole = 'OWNER' | 'ADMIN' | 'MEMBER';

// The founder (OWNER) is a superset of an ADMIN: anything an admin may do in a
// group, the owner may too. Use this for every admin check, never
// `role === 'ADMIN'`, or the founder loses rights they have.
export const hasGroupAdminRights = (role: GroupRole): boolean =>
  role === 'OWNER' || role === 'ADMIN';

// The roles an owner hands out (ADR-0007); OWNER moves only by a transfer.
export const ASSIGNABLE_GROUP_ROLES = ['ADMIN', 'MEMBER'] as const;
export type AssignableGroupRole = (typeof ASSIGNABLE_GROUP_ROLES)[number];

// F-07.3b: what one member does to another in member management.
export type MemberAction =
  | { kind: 'remove' }
  | { kind: 'setRole'; role: AssignableGroupRole }
  | { kind: 'transferOwnership' };

export type MemberActionViolation =
  // Leaving goes through DELETE /membership, not member management.
  'ACTING_ON_SELF' | 'NOT_ALLOWED';

// ADR-0007: an admin removes MEMBERs; only the owner names, demotes or
// removes admins and hands the group over; nobody touches the owner.
const isAllowed = (
  actorRole: GroupRole,
  targetRole: GroupRole,
  action: MemberAction,
): boolean => {
  if (targetRole === 'OWNER') return false;
  switch (action.kind) {
    case 'remove':
      return targetRole === 'MEMBER'
        ? hasGroupAdminRights(actorRole)
        : actorRole === 'OWNER';
    case 'setRole':
    case 'transferOwnership':
      return actorRole === 'OWNER';
  }
};

export const memberActionViolations = (
  actor: { userId: string; role: GroupRole },
  target: { userId: string; role: GroupRole },
  action: MemberAction,
): MemberActionViolation[] => {
  if (actor.userId === target.userId) return ['ACTING_ON_SELF'];
  return isAllowed(actor.role, target.role, action) ? [] : ['NOT_ALLOWED'];
};

// ADR-0028: OPEN lets anyone in at once, APPROVAL keeps the request the admins
// decide on (ADR-0008).
export type GroupApprovalMode = 'OPEN' | 'APPROVAL';
export const GROUP_APPROVAL_MODES = ['OPEN', 'APPROVAL'] as const;

// ISO weekdays, 1 = Monday .. 7 = Sunday.
export const GROUP_MEETING_DAYS = [1, 2, 3, 4, 5, 6, 7] as const;

// What the list says about a group's next event: when, and whether a seat is
// free. Public facts of a public event.
export type GroupNextEvent = {
  id: string;
  title: string;
  startAt: Date;
  hasFreeSeats: boolean;
};

export type GroupVisibility = 'PUBLIC' | 'PRIVATE';
export type GroupStatus = 'ACTIVE' | 'CANCELLED';

export type Group = {
  id: string;
  name: string;
  description: string;
  locationName: string | null;
  usualSchedule: string | null;
  // The group's own short line under its name; emoji welcome.
  tagline: string | null;
  visibility: GroupVisibility;
  status: GroupStatus;
  createdAt: Date;
  activity: Activity;
  memberCount: number;
  // #269: a public event upcoming or ended in the last 60 days.
  isActive: boolean;
  approvalMode: GroupApprovalMode;
  meetingDays: number[];
  // Where the group meets, for the map; both or none (CHECK in the migration).
  latitude: number | null;
  longitude: number | null;
  nextEvent: GroupNextEvent | null;
};

// F-02.5: who may see a group's public page. Anything else is shown as "not
// found" (or left out of an event), so nobody can tell it exists.
export const isPubliclyVisible = (
  group: Pick<Group, 'visibility' | 'status'>,
): boolean => group.visibility === 'PUBLIC' && group.status === 'ACTIVE';

export type CreateGroupData = {
  name: string;
  activityId: string;
  description: string;
  // ADR-0028: every group has a place, with its position.
  locationName: string;
  latitude: number;
  longitude: number;
  usualSchedule?: string;
  tagline?: string;
  approvalMode?: GroupApprovalMode;
  meetingDays?: number[];
};

// What a group's admins may change (ADR-0028); anything left out stays.
// `null` takes the tagline or the schedule away; a place cannot be taken away.
export type UpdateGroupData = Partial<
  Omit<CreateGroupData, 'tagline' | 'usualSchedule'>
> & { tagline?: string | null; usualSchedule?: string | null };

// Rules between the place fields of a change (ADR-0028): the name and both
// coordinates come together or not at all, so the pin never disagrees with the
// name.
export type GroupPlaceViolation = 'PLACE_INCOMPLETE';
export const groupPlaceViolations = (
  data: Pick<UpdateGroupData, 'locationName' | 'latitude' | 'longitude'>,
): GroupPlaceViolation[] => {
  const given = [data.locationName, data.latitude, data.longitude].filter(
    (value) => value !== undefined,
  ).length;
  return given === 0 || given === 3 ? [] : ['PLACE_INCOMPLETE'];
};

// `PartialType` lets `null` through where a field is left out, but only the
// tagline and the schedule can be taken away: the rest is required, and a
// `null` there would empty the place or crash the database.
const NULLABLE_UPDATE_FIELDS = ['tagline', 'usualSchedule'];
export const groupRequiredFieldsSetToNull = (data: UpdateGroupData): string[] =>
  Object.entries(data)
    .filter(
      ([field, value]) =>
        value === null && !NULLABLE_UPDATE_FIELDS.includes(field),
    )
    .map(([field]) => field);

// What a check of access needs of a group; the full group is for pages that show it.
export type GroupAccess = Pick<
  Group,
  'id' | 'visibility' | 'status' | 'approvalMode'
>;

// A group's numbers on its page, from its public events that have happened.
export type GroupStats = { playedEvents: number; averageParticipants: number };

export type GroupSort = 'newest' | 'nearest' | 'members';

// F-07.3: a member as the group's admins see them in member management.
export type GroupMember = {
  userId: string;
  name: string;
  image: string | null;
  role: GroupRole;
  joinedAt: Date;
};

/** #225: a member as another member sees them in the list, with their friendship. */
export type GroupMemberListItem = GroupMember & {
  /** The viewer's relation to the member; `none` for the viewer themselves. */
  relation: FriendRelation;
};

// How a hand-over ended when the roles changed between the check and the
// write: the actor was no longer the owner, or the new owner had left.
export type TransferOwnershipResult =
  'TRANSFERRED' | 'NOT_OWNER' | 'TARGET_NOT_MEMBER';

// A group seen by one of its members (F-07.8 "Moje skupiny").
export type MyGroup = Group & { myRole: GroupRole };

export const NEARBY_GROUPS_LIMIT = 6;

// #305 "Podobné skupiny" under a group's detail: at most this many.
export const SIMILAR_GROUPS_LIMIT = 4;

export type GeoPoint = { latitude: number; longitude: number };

// Where a person is now, for ordering by distance: the temporary place while
// it is valid and has its coordinates, else home. Null when neither is known.
export const currentPositionOf = (
  user: {
    home: GeoPoint | null;
    temporary: GeoPoint | null;
    temporaryValidUntil: Date | null;
  },
  now: Date,
): GeoPoint | null =>
  user.temporary &&
  user.temporaryValidUntil !== null &&
  user.temporaryValidUntil > now
    ? user.temporary
    : user.home;

// #215 "Trendy skupiny": a group with the members who joined lately.
export type TrendingGroup = Group & { recentMemberCount: number };
export const DISCOVER_PAGE_SIZE = 20;

export const GROUP_LIST_SEARCH_MAX_LENGTH = 100;
export const GROUP_LIST_LOCATION_MAX_LENGTH = 100;
export const GROUP_LIST_MAX_ACTIVITY_FILTERS = 50;

// What narrows the discover list, like the event list's filter. Nothing set is
// no condition.
export type GroupDiscoverFilter = {
  activityIds: string[];
  /** Part of the name, place or activity. */
  search?: string;
  /** Part of the place. */
  location?: string;
  approvalMode?: GroupApprovalMode;
  /** Has a public event that has not ended yet. */
  onlyWithUpcomingEvent?: boolean;
  /** Within `radiusKm` of a point; groups without a position are left out. */
  near?: { latitude: number; longitude: number; radiusKm: number };
  sort?: GroupSort;
};

export type NearbyGroups = {
  // The place the search used; null when the user has not set one.
  city: string | null;
  groups: Group[];
};

export type GroupPage = {
  items: Group[];
  nextCursor: string | null;
};

// #238: a group in the administration, with everyone in it. Private and
// cancelled groups too (visibility matrix: Superadmin).
export type AdminGroupDetail = {
  group: Group;
  members: GroupMember[];
};
