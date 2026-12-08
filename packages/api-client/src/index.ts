export type Service = 'school-core' | 'communication' | 'digital-agenda' | 'billing';
export * from './core';
export * from './management';
export type ServiceStatus = 'checking' | 'available' | 'unavailable';

export async function fetchServiceStatus(
  service: Service,
  baseUrl = '',
  signal?: AbortSignal,
): Promise<ServiceStatus> {
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/${service}/health`, { signal });
    if (!response.ok) return 'unavailable';
    const health: { status?: string } = await response.json();
    return health.status === 'UP' ? 'available' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
