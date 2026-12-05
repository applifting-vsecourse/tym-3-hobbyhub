// The similar groups under a group's detail (#305) against a real PostgreSQL,
// because the rules of what is offered and the order by distance live in SQL.
// Like group-list.spec.ts it only runs on request:
//   DB_TESTS=1 pnpm backend test group-similar
// Every case runs in a transaction that is rolled back.
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  GroupRole,
  GroupStatus,
  GroupVisibility,
  Prisma,
  User,
} from '@/generated/prisma/client';
import { GeoPoint, SIMILAR_GROUPS_LIMIT } from './domain/group';
import { GroupRepository } from './repositories/group.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

class Rollback extends Error {}

const unique = (): string => Math.random().toString(36).slice(2);

const NOW = new Date('2030-01-10T12:00:00Z');
const PRAHA: GeoPoint = { latitude: 50.0755, longitude: 14.4378 };
const KLADNO: GeoPoint = { latitude: 50.1473, longitude: 14.1028 };
const BRNO: GeoPoint = { latitude: 49.1951, longitude: 16.6068 };
const OSTRAVA: GeoPoint = { latitude: 49.8209, longitude: 18.2625 };

describeDb('similar groups', () => {
  const prisma = new PrismaService();

  afterAll(async () => {
    await prisma.$disconnect();
  });

  type Fixture = {
    repository: GroupRepository;
    createUser: (data?: Partial<Prisma.UserCreateInput>) => Promise<User>;
    // `activity`: 0 and 1 share a category, 2 is in another one.
    createGroup: (options?: {
      activity?: 0 | 1 | 2;
      at?: GeoPoint;
      data?: Partial<Prisma.GroupUncheckedCreateInput>;
      members?: { user: User; role?: GroupRole }[];
    }) => Promise<string>;
  };

  const inRolledBackTransaction = async (
    work: (fixture: Fixture) => Promise<void>,
  ): Promise<void> => {
    try {
      await prisma.$transaction(async (tx) => {
        const createCategory = async (): Promise<string> => {
          const name = `cat-${unique()}`;
          const category = await tx.activityCategory.create({
            data: {
              name,
              icon: name,
              order: Math.floor(Math.random() * 2_000_000_000),
            },
          });
          return category.id;
        };
        const same = await createCategory();
        const other = await createCategory();
        const activityIds: string[] = [];
        for (const categoryId of [same, same, other]) {
          const activity = await tx.activity.create({
            data: {
              name: `act-${unique()}`,
              icon: 'florbal',
              categoryId,
              defaultMinParticipants: 2,
              defaultMaxParticipants: 10,
            },
          });
          activityIds.push(activity.id);
        }
        const createUser: Fixture['createUser'] = (data = {}) =>
          tx.user.create({
            data: {
              id: `test-${unique()}`,
              name: 'Test User',
              email: `test-${unique()}@example.com`,
              emailVerified: true,
              createdAt: NOW,
              updatedAt: NOW,
              ...data,
            },
          });
        const createGroup: Fixture['createGroup'] = async ({
          activity = 0,
          at,
          data = {},
          members = [],
        } = {}) => {
          const group = await tx.group.create({
            data: {
              name: `group-${unique()}`,
              description: 'Test',
              activityId: activityIds[activity],
              ...(at
                ? {
                    locationName: 'Někde',
                    locationLatitude: at.latitude,
                    locationLongitude: at.longitude,
                  }
                : {}),
              ...data,
              memberships: {
                create: members.map(({ user, role }) => ({
                  userId: user.id,
                  role: role ?? GroupRole.MEMBER,
                })),
              },
            },
          });
          return group.id;
        };
        await work({
          repository: new GroupRepository(tx as unknown as PrismaService),
          createUser,
          createGroup,
        });
        throw new Rollback();
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }
  };

  const similar = (
    repository: GroupRepository,
    groupId: string,
    userId?: string,
    from: GeoPoint | null = null,
    hiddenManagerIds: string[] = [],
  ): Promise<string[]> =>
    repository
      .listSimilarGroups(
        groupId,
        userId,
        from,
        SIMILAR_GROUPS_LIMIT,
        hiddenManagerIds,
      )
      .then((groups) => groups.map((group) => group.id));

  it('offers groups of the same category, nearest first, those without a place last', async () => {
    await inRolledBackTransaction(async ({ repository, createGroup }) => {
      const viewed = await createGroup({ at: PRAHA });
      const brno = await createGroup({ activity: 1, at: BRNO });
      const noPlace = await createGroup();
      const kladno = await createGroup({ at: KLADNO });
      await createGroup({ activity: 2, at: PRAHA }); // other category

      expect(await similar(repository, viewed, undefined, PRAHA)).toEqual([
        kladno,
        brno,
        noPlace,
      ]);
    });
  });

  it('orders by the member count without a place to start from', async () => {
    await inRolledBackTransaction(
      async ({ repository, createUser, createGroup }) => {
        const [a, b, c] = [
          await createUser(),
          await createUser(),
          await createUser(),
        ];
        const viewed = await createGroup();
        const small = await createGroup({ at: PRAHA, members: [{ user: a }] });
        const big = await createGroup({
          at: OSTRAVA,
          members: [{ user: a }, { user: b }, { user: c }],
        });

        expect(await similar(repository, viewed)).toEqual([big, small]);
      },
    );
  });

  it('offers at most four, never the viewed group', async () => {
    await inRolledBackTransaction(async ({ repository, createGroup }) => {
      const viewed = await createGroup();
      for (let i = 0; i < 6; i += 1) await createGroup();

      const found = await similar(repository, viewed);
      expect(found).toHaveLength(SIMILAR_GROUPS_LIMIT);
      expect(found).not.toContain(viewed);
    });
  });

  it('leaves out private and cancelled groups and those the viewer is in', async () => {
    await inRolledBackTransaction(
      async ({ repository, createUser, createGroup }) => {
        const me = await createUser();
        const viewed = await createGroup();
        await createGroup({ data: { visibility: GroupVisibility.PRIVATE } });
        await createGroup({ data: { status: GroupStatus.CANCELLED } });
        await createGroup({ members: [{ user: me }] });
        const fine = await createGroup();

        expect(await similar(repository, viewed, me.id)).toEqual([fine]);
        // A visitor is in none of them.
        expect(await similar(repository, viewed)).toHaveLength(2);
      },
    );
  });

  it('leaves out groups run by people blocked from the viewer', async () => {
    await inRolledBackTransaction(
      async ({ repository, createUser, createGroup }) => {
        const blocked = await createUser();
        const viewed = await createGroup();
        await createGroup({
          members: [{ user: blocked, role: GroupRole.OWNER }],
        });

        expect(
          await similar(repository, viewed, undefined, null, [blocked.id]),
        ).toEqual([]);
      },
    );
  });

  it('reads where the user is now: the valid temporary place, else home', async () => {
    await inRolledBackTransaction(async ({ repository, createUser }) => {
      // CHECK user_home/temporary_location_all_or_nothing: a place is the
      // whole address with its coordinates, or nothing.
      const livesIn = (
        city: string,
        at: GeoPoint,
      ): Partial<Prisma.UserCreateInput> => ({
        homeStreet: 'Ulice 1',
        homeCity: city,
        homePostalCode: '11000',
        homeCountry: 'Česko',
        homeLatitude: at.latitude,
        homeLongitude: at.longitude,
      });
      const home = await createUser(livesIn('Praha', PRAHA));
      const away = await createUser({
        ...livesIn('Praha', PRAHA),
        temporaryStreet: 'Ulice 2',
        temporaryCity: 'Brno',
        temporaryPostalCode: '60200',
        temporaryCountry: 'Česko',
        temporaryLatitude: BRNO.latitude,
        temporaryLongitude: BRNO.longitude,
        temporaryLocationValidUntil: new Date('2030-01-11T00:00:00Z'),
      });
      const nowhere = await createUser();

      expect(await repository.getUserPosition(home.id, NOW)).toEqual(PRAHA);
      expect(await repository.getUserPosition(away.id, NOW)).toEqual(BRNO);
      expect(await repository.getUserPosition(nowhere.id, NOW)).toBeNull();
    });
  });
});
