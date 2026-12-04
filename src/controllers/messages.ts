import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import Chat from '../models/chat.js';
import Message from '../models/message.js';
import { answerQuestion } from '../utils/rag.js';
import { isNonEmptyString, sendError } from '../utils/http.js';

// POST /chats/:id/messages → 201
export const createMessage = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { question } = req.body ?? {};
  const chatId = req.params.id;
  const userId = req.user!.userId;

  if (!isNonEmptyString(question)) {
    sendError(res, 400, 'question is required');
    return;
  }

  const chat = mongoose.isValidObjectId(chatId)
    ? await Chat.findOne({ _id: chatId, userId })
    : null;
  if (!chat) {
    sendError(res, 404, 'Chat not found');
    return;
  }

  const { answer } = await answerQuestion(userId, question);

  const userMessage = await Message.create({
    chatId: chat._id,
    role: 'user',
    content: question,
  });
  const assistantMessage = await Message.create({
    chatId: chat._id,
    role: 'assistant',
    content: answer,
  });

  res.status(201).json({
    success: true,
    data: [userMessage, assistantMessage],
    error: null,
  });
};
