const listeners = new Set();

export const onBallPersisted = (listener) => {
  if (typeof listener !== 'function') {
    throw new TypeError('Ball persisted listener must be a function.');
  }

  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const emitBallPersisted = (ball) => {
  for (const listener of listeners) {
    try {
      listener(ball);
    } catch (error) {
      // Never allow downstream listeners (e.g. WebSocket broadcast) to break persistence or simulator
      console.error('[ball-events] Listener error:', error.message);
    }
  }
};
