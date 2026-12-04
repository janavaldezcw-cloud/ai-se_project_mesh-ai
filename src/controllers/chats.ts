import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import Chat from '../models/chat.js';
import Message from '../models/message.js';
import { isNonEmptyString, sendError } from '../utils/http.js';

// POST /chats → 201
export const createChat = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { title } = req.body ?? {};

  if (!isNonEmptyString(title)) {
    sendError(res, 400, 'title is required');
    return;
  }

  const chat = await Chat.create({ title, userId: req.user!.userId });

  res.status(201).json({ success: true, data: chat, error: null });
};

// GET /chats → 200
export const getChats = async (req: Request, res: Response): Promise<void> => {
  const chats = await Chat.find({ userId: req.user!.userId }).sort({
    createdAt: -1,
  });

  res.status(200).json({ success: true, data: chats, error: null });
};

// GET /chats/:id → 200
export const getChat = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.userId;

  // A malformed id would make Mongoose throw a CastError (500); treat it as not found.
  if (!mongoose.isValidObjectId(req.params.id)) {
    sendError(res, 404, 'Chat not found');
    return;
  }

  const chat = await Chat.findOne({ _id: req.params.id, userId });
  if (!chat) {
    sendError(res, 404, 'Chat not found');
    return;
  }

  const messages = await Message.find({ chatId: chat._id }).sort({
    createdAt: 1,
  });

  res.status(200).json({ success: true, data: { chat, messages }, error: null });
};

// DELETE /chats/:id → 204
export const deleteChat = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const userId = req.user!.userId;

  if (!mongoose.isValidObjectId(req.params.id)) {
    sendError(res, 404, 'Chat not found');
    return;
  }

  const chat = await Chat.findOneAndDelete({ _id: req.params.id, userId });
  if (!chat) {
    sendError(res, 404, 'Chat not found');
    return;
  }

  await Message.deleteMany({ chatId: chat._id });
  res.status(204).send();
};
