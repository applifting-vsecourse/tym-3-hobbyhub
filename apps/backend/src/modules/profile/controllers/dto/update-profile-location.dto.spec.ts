import { profileValidationPipe } from '@/modules/profile/controllers/profile-validation.pipe';
import { UpdateProfileLocationDto } from './update-profile-location.dto';

const address = {
  street: 'Sokolovská 12',
  city: 'Praha 8',
  postalCode: '186 00',
  country: 'Česko',
  latitude: 50.0942,
  longitude: 14.4421,
};
const validate = (body: unknown): Promise<UpdateProfileLocationDto> =>
  profileValidationPipe.transform(body, {
    type: 'body',
    metatype: UpdateProfileLocationDto,
  }) as Promise<UpdateProfileLocationDto>;

describe('UpdateProfileLocationDto', () => {
  it.each([[address], [{ ...address, travelRadiusKm: 5 }]])(
    'takes an address with and without a travel radius',
    async (body) => {
      await expect(validate(body)).resolves.toMatchObject(body);
    },
  );

  it.each([
    ['a radius under 5 km', { ...address, travelRadiusKm: 4 }],
    ['a radius over 100 km', { ...address, travelRadiusKm: 101 }],
    ['a radius without an address', { travelRadiusKm: 25 }],
  ])('refuses %s', async (_name, body) => {
    await expect(validate(body)).rejects.toMatchObject({ status: 400 });
  });
});
