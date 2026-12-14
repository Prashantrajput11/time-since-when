import { createDrive } from '../drive';

jest.mock('expo-file-system', () => ({ File: class {} }));

const answer = (body: unknown, { status = 200, headers = {} }: { status?: number; headers?: Record<string, string> } = {}) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => headers[name] ?? null },
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  }) as unknown as Response;

const request = jest.fn<Promise<Response>, [string, RequestInit]>();
const drive = createDrive('token');

beforeEach(() => {
  request.mockReset();
  globalThis.fetch = request as unknown as typeof fetch;
});

it('lists every page of the app’s own folder', async () => {
  request.mockResolvedValueOnce(answer({ files: [{ id: '1' }], nextPageToken: 'a/b' })).mockResolvedValueOnce(answer({ files: [{ id: '2' }] }));
  expect((await drive.list()).map(({ id }) => id)).toEqual(['1', '2']);
  expect(request.mock.calls[0][0]).toContain('spaces=appDataFolder');
  expect(request.mock.calls[1][0]).toContain('pageToken=a%2Fb');
  expect(request.mock.calls[0][1].headers).toMatchObject({ Authorization: 'Bearer token' });
});

it('makes a new file in the hidden folder, and replaces one that exists', async () => {
  request.mockImplementation(async (_url, { method }) => answer('', { headers: method === 'PUT' ? {} : { Location: 'https://upload.example/1' } }));
  await drive.writeText('data-a.json', '{"a":1}');
  expect(request.mock.calls[0][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ name: 'data-a.json', parents: ['appDataFolder'] }) });
  expect(request.mock.calls[1]).toEqual(['https://upload.example/1', expect.objectContaining({ method: 'PUT', body: '{"a":1}' })]);

  await drive.writeText('data-a.json', '{"a":2}', 'file-1');
  expect(request.mock.calls[2][0]).toContain('/files/file-1?uploadType=resumable');
  expect(request.mock.calls[2][1]).toMatchObject({ method: 'PATCH', body: '{}' });
});

it('tells failures apart', async () => {
  request.mockRejectedValueOnce(new TypeError('Network request failed'));
  await expect(drive.list()).rejects.toMatchObject({ kind: 'offline' });
  request.mockResolvedValueOnce(answer('', { status: 503 }));
  await expect(drive.list()).rejects.toMatchObject({ kind: 'offline' });
  request.mockResolvedValueOnce(answer('', { status: 401 }));
  await expect(drive.list()).rejects.toMatchObject({ kind: 'unauthorised' });
  request.mockResolvedValueOnce(answer({ error: { errors: [{ reason: 'storageQuotaExceeded' }] } }, { status: 403 }));
  await expect(drive.writeText('data-a.json', '{}')).rejects.toMatchObject({ kind: 'full' });
  request.mockResolvedValueOnce(answer('No such file', { status: 404 }));
  await expect(drive.readText('1')).rejects.toMatchObject({ kind: 'other' });
});

it('gives up on a connection that hangs', async () => {
  jest.useFakeTimers();
  request.mockImplementation((_url, { signal }) => new Promise((_resolve, reject) => signal?.addEventListener('abort', () => reject(new Error('aborted')))));
  const listing = expect(drive.list()).rejects.toMatchObject({ kind: 'offline' });
  jest.advanceTimersByTime(60_000);
  await listing;
  jest.useRealTimers();
});
