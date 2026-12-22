const listeners = new Set();

export const onChatMessage = (listener) => {
  if (typeof listener !== 'function') {
    throw new TypeError('Chat message listener must be a function.');
  }

  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const emitChatMessage = (chatMessage) => {
  for (const listener of listeners) {
    try {
      listener(chatMessage);
    } catch (error) {
      console.error('[chat-events] Listener error:', error.message);
    }
  }
};
