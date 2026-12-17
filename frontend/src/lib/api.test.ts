import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, UNREACHABLE, api } from './api';

function respond(status: number, body?: unknown, contentType = 'application/json') {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body), {
          status,
          headers: { 'content-type': contentType },
        }),
    ),
  );
}

/** The error a request fails with. */
async function failure(request: Promise<unknown>): Promise<ApiError> {
  try {
    await request;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('The request did not fail');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api', () => {
  it('sends and reads JSON under /api', async () => {
    respond(201, { id: 7 });
    await expect(api.post('/organizations', { name: 'Northwind' })).resolves.toEqual({ id: 7 });
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/organizations');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(JSON.stringify({ name: 'Northwind' }));
  });

  it('leaves out empty parameters', async () => {
    respond(200, { items: [] });
    await api.get('/contacts', { q: '', status: 'lead', page: 2, sort: undefined });
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe('/api/contacts?status=lead&page=2');
  });

  it('turns a 422 into field errors', async () => {
    respond(422, { errors: { name: 'Enter a name', email: 'Enter an email address like name@company.com' } });
    const error = await failure(api.post('/contacts', {}));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.fieldErrors).toEqual({ name: 'Enter a name', email: 'Enter an email address like name@company.com' });
    expect(error.message).toBe('Enter a name');
  });

  it('turns a network failure into the "Couldn\'t reach Accountable" message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))),
    );
    const error = await failure(api.get('/dashboard'));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe(UNREACHABLE);
    expect(error.unreachable).toBe(true);
  });

  it('treats a bare 5xx from the dev proxy as unreachable', async () => {
    respond(502, '', 'text/plain');
    await expect(api.get('/dashboard')).rejects.toThrow(UNREACHABLE);
  });

  it('passes on the message for a missing record', async () => {
    respond(404, { detail: 'Deal not found' });
    const error = await failure(api.get('/deals/9'));
    expect(error.status).toBe(404);
    expect(error.message).toBe('Deal not found');
  });

  it('reads nothing from a 204', async () => {
    respond(204);
    await expect(api.delete('/deals/9')).resolves.toBeUndefined();
  });
});
