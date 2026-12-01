export interface HealthStatus {
  status: 'ok';
  timestamp: string;
  uptime: number;
}

export const getHealthStatus = (): HealthStatus => ({
  status: 'ok',
  timestamp: new Date().toISOString(),
  uptime: process.uptime(),
});

