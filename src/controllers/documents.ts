import type { Request, Response } from 'express';
import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import { PDFParse } from 'pdf-parse';
import Document from '../models/document.js';
import Chunk from '../models/chunk.js';
import { chunkText } from '../utils/chunk.js';
import { createEmbedding } from '../utils/embeddings.js';
import { sendError } from '../utils/http.js';

const extractPdfText = async (path: string): Promise<string> => {
  const parser = new PDFParse({ data: await readFile(path) });
  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy();
  }
};

// POST /documents → 201
export const uploadDocument = async (
  req: Request,
  res: Response,
): Promise<void> => {
  if (!req.file) {
    sendError(res, 400, 'File is required');
    return;
  }

  if (req.file.mimetype !== 'application/pdf') {
    sendError(res, 400, 'Only PDF files are supported');
    return;
  }

  const title = req.body?.title || req.file.originalname;

  const document = await Document.create({
    title,
    fileName: req.file.originalname,
    userId: req.user!.userId,
  });

  try {
    const text = await extractPdfText(req.file.path);
    const chunks = chunkText(text);

    await Promise.all(
      chunks.map(async (chunk) => {
        const embedding = await createEmbedding(chunk);
        return Chunk.create({ documentId: document._id, text: chunk, embedding });
      }),
    );
  } catch (err) {
    // Don't leave a document behind with missing or partial chunks.
    await Chunk.deleteMany({ documentId: document._id });
    await Document.deleteOne({ _id: document._id });
    throw err;
  }

  res.status(201).json({ success: true, data: document, error: null });
};

// GET /documents → 200
export const getDocuments = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const documents = await Document.find({ userId: req.user!.userId }).sort({
    createdAt: -1,
  });

  res.status(200).json({ success: true, data: documents, error: null });
};

// GET /documents/:id → 200
export const getDocumentById = async (
  req: Request,
  res: Response,
): Promise<void> => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    sendError(res, 404, 'Document not found');
    return;
  }

  const document = await Document.findOne({
    _id: req.params.id,
    userId: req.user!.userId,
  });
  if (!document) {
    sendError(res, 404, 'Document not found');
    return;
  }

  res.status(200).json({ success: true, data: document, error: null });
};

// DELETE /documents/:id → 204
export const deleteDocument = async (
  req: Request,
  res: Response,
): Promise<void> => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    sendError(res, 404, 'Document not found');
    return;
  }

  const document = await Document.findOneAndDelete({
    _id: req.params.id,
    userId: req.user!.userId,
  });
  if (!document) {
    sendError(res, 404, 'Document not found');
    return;
  }

  await Chunk.deleteMany({ documentId: document._id });
  res.status(204).send();
};
