import app from './app';
import { config } from './config';

const server = app.listen(config.port, () => {
  console.log(
    `Server is running on http://localhost:${config.port} (${config.nodeEnv})`,
  );
});

const shutdown = (signal: string) => {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
