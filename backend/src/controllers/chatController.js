import { getChatMessages, parseChatLimit, sendChatMessage } from '../services/chatService.js';

export const getMatchChat = async (req, res) => {
  const limit = parseChatLimit(req.query.limit);
  const result = await getChatMessages({
    matchId: req.params.id,
    limit,
  });

  res.status(200).json(result);
};

export const postMatchChat = async (req, res) => {
  const saved = await sendChatMessage({
    user: req.user,
    matchId: req.params.id,
    message: req.body?.message,
    clientMessageId: req.body?.clientMessageId,
  });

  res.status(201).json({
    message: saved,
  });
};
