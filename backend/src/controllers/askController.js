import { askTheMatch } from '../services/askMatchService.js';

export const postAskMatch = async (req, res) => {
  const answer = await askTheMatch({
    user: req.user,
    matchId: req.params.id,
    question: req.body?.question,
  });

  res.status(200).json({
    answer,
  });
};
