import type { APIRequest, APIRequestContext } from '@playwright/test';
import { environment } from '../environment/config.ts';

/**
 * A client of the app's own HTTP API, for preparing data. The rules of the
 * app apply to what it makes, and a change of a table does not reach the tests.
 */
export class Api {
  private readonly http: APIRequestContext;

  private constructor(http: APIRequestContext) {
    this.http = http;
  }

  static async open(
    request: APIRequest,
    headers: Record<string, string>,
  ): Promise<Api> {
    return new Api(
      await request.newContext({
        baseURL: environment.backend.url,
        extraHTTPHeaders: { ...headers, origin: environment.frontend.url },
      }),
    );
  }

  async get<T>(path: string): Promise<T> {
    return this.send<T>('GET', path);
  }

  async post<T>(path: string, data: unknown = {}): Promise<T> {
    return this.send<T>('POST', path, data);
  }

  async put<T>(path: string, data: unknown): Promise<T> {
    return this.send<T>('PUT', path, data);
  }

  storageState(): ReturnType<APIRequestContext['storageState']> {
    return this.http.storageState();
  }

  close(): Promise<void> {
    return this.http.dispose();
  }

  private async send<T>(
    method: string,
    path: string,
    data?: unknown,
  ): Promise<T> {
    const response = await this.http.fetch(`/api/${path}`, { method, data });
    if (!response.ok()) {
      throw new Error(
        `Preparing data failed: ${method} /api/${path} answered ${response.status()} ${await response.text()}`,
      );
    }
    return (await response.json()) as T;
  }
}
