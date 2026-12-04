import type { Request, Response } from 'express';
import { answerQuestion } from '../utils/rag.js';
import { isNonEmptyString, sendError } from '../utils/http.js';

// POST /query → 200
export const queryDocuments = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { question } = req.body ?? {};

  if (!isNonEmptyString(question)) {
    sendError(res, 400, 'question is required');
    return;
  }

  const { answer, sources } = await answerQuestion(req.user!.userId, question);

  res.status(200).json({
    success: true,
    data: { question, answer, sources },
    error: null,
  });
};
