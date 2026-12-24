/**
 * The app's one client of the backend. Every call goes through it: it names the viewer's time
 * zone, carries the CSRF token, and throws an `ApiProblem` for every failure.
 */
import { createApiClient } from '@oxneer/api';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8090';

export const api = createApiClient({ baseUrl: API_URL });
