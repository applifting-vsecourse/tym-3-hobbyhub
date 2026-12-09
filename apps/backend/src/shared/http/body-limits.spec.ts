import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import * as express from 'express';
import { configureBodyLimits } from './body-limits';

describe('configureBodyLimits', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = express();
    configureBodyLimits(app);
    app.post('/{*splat}', (_req, res) => {
      res.json({ ok: true });
    });
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  const post = (path: string, bytes: number): Promise<number> =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ imageUrl: 'A'.repeat(bytes) }),
    }).then((response) => response.status);

  it('takes a photo of a real size on the event routes (#319)', async () => {
    expect(await post('/api/events', 500_000)).toBe(200);
    expect(await post('/api/events', 2_800_000)).toBe(200);
  });

  it('refuses a body over 4 MB on the event routes', async () => {
    expect(await post('/api/events', 4_200_000)).toBe(413);
  });

  it('keeps the profile limit and the default limit elsewhere', async () => {
    expect(await post('/api/profile', 5_000_000)).toBe(200);
    expect(await post('/api/groups', 500_000)).toBe(413);
  });
});
