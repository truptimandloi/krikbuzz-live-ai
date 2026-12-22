const listeners = new Set();

export const onBallCommentary = (listener) => {
  if (typeof listener !== 'function') {
    throw new TypeError('Ball commentary listener must be a function.');
  }

  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const emitBallCommentary = (commentaryEvent) => {
  for (const listener of listeners) {
    try {
      listener(commentaryEvent);
    } catch (error) {
      console.error('[commentary-events] Listener error:', error.message);
    }
  }
};
