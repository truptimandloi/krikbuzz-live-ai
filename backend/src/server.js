import http from 'node:http';
import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env, validateEnv } from './config/env.js';
import {
  startDemoBallSimulator,
  stopDemoBallSimulator,
} from './services/ballSimulator.js';
import {
  initializeAiCommentary,
  stopAiCommentary,
} from './services/commentaryService.js';
import {
  initializePredictionScoring,
  stopPredictionScoring,
} from './services/predictionService.js';
import {
  closeSocketServer,
  initializeSocketServer,
} from './services/socketService.js';

const startServer = async () => {
  validateEnv();

  await connectDatabase();
  await initializePredictionScoring();
  initializeAiCommentary();

  const server = http.createServer(app);
  initializeSocketServer(server);

  server.listen(env.port, () => {
    console.log(
      `[server] Krikbuzz Live backend running in ${env.nodeEnv} mode on http://localhost:${env.port}`
    );

    if (env.simulatorEnabled) {
      startDemoBallSimulator({ intervalMs: env.simulatorIntervalMs }).catch((error) => {
        console.error('[simulator] Startup error:', error.message);
      });
    }
  });

  let isShuttingDown = false;

  const shutdown = (signal) => {
    if (isShuttingDown) {
      return;
    }

    isShuttingDown = true;
    console.log(`[server] Received ${signal}. Shutting down gracefully...`);

    stopDemoBallSimulator();
    stopPredictionScoring();
    stopAiCommentary();

    server.close(async (closeError) => {
      if (closeError) {
        console.error('[server] Error closing HTTP server:', closeError);
        process.exit(1);
      }

      try {
        await closeSocketServer();
        await disconnectDatabase();
        console.log('[server] Shutdown complete.');
        process.exit(0);
      } catch (dbError) {
        console.error('[server] Error disconnecting from MongoDB:', dbError);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer().catch((error) => {
  console.error('[server] Failed to start server:', error.message);
  process.exit(1);
});
