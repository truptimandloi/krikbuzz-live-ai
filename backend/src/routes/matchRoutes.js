import { Router } from 'express';
import { postAskMatch } from '../controllers/askController.js';
import { getMatchChat, postMatchChat } from '../controllers/chatController.js';
import {
  getMatchBalls,
  getMatchById,
  getMatches,
  getMatchRewind,
} from '../controllers/matchController.js';
import { getLeaderboard, submitPrediction } from '../controllers/predictionController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { requireDatabase } from '../middlewares/requireDatabase.js';

const router = Router();

router.use(requireDatabase);

router.get('/', getMatches);
router.get('/:id', getMatchById);
router.get('/:id/balls', getMatchBalls);
router.get('/:id/rewind', getMatchRewind);
router.post('/:id/predictions', protect, submitPrediction);
router.get('/:id/leaderboard', getLeaderboard);
router.get('/:id/chat', getMatchChat);
router.post('/:id/chat', protect, postMatchChat);
router.post('/:id/ask', protect, postAskMatch);

export default router;
