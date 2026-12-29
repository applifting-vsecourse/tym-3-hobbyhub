// Reference data: what is the same for the whole run and no test changes. The
// lookups themselves come with the migrations; here are the ones the tests use.

export const activities = {
  football: 'Fotbal',
  tennis: 'Tenis',
  volleyball: 'Volejbal',
} as const;

export type ActivityName = (typeof activities)[keyof typeof activities];

/** The one address the simulated geocoder knows. */
export const address = {
  label: 'Chabařovická 1125/4, 182 00 Praha 8, Česko',
  street: 'Chabařovická 1125/4',
  city: 'Praha 8',
  postalCode: '182 00',
  country: 'Česko',
  latitude: 50.1297,
  longitude: 14.4421,
} as const;
