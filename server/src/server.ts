import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { deleteExpiredSessions } from './modules/auth/auth.service.js';

const app = createApp();

const onListening = () => {
  logger.info(
    { host: env.HOST ?? 'all', port: env.PORT, env: env.NODE_ENV },
    'OROLOGIO API listening',
  );
};
if (env.HOST) app.listen(env.PORT, env.HOST, onListening);
else app.listen(env.PORT, onListening);

// Expired sessions are already refused on every request; this only removes their rows.
const SESSION_SWEEP_MS = 60 * 60 * 1000;
function sweepSessions() {
  deleteExpiredSessions()
    .then((count) => count > 0 && logger.info({ count }, 'Deleted expired sessions'))
    .catch((err: unknown) => logger.error({ err }, 'Expired session cleanup failed'));
}
sweepSessions();
setInterval(sweepSessions, SESSION_SWEEP_MS).unref();
