import Document from '../models/document.js';
import Chunk from '../models/chunk.js';
import { createEmbedding } from './embeddings.js';
import { rankBySimilarity } from './vector-search.js';
import { getClient, LLM_MODEL, buildContext } from './openai-client.js';

// Full RAG pipeline, shared by queryDocuments and createMessage:
// embed the question, rank only this user's chunks, ask the LLM.
export const answerQuestion = async (userId: string, question: string) => {
  const userDocs = await Document.find({ userId }, '_id');
  const docIds = userDocs.map((d) => d._id);

  const chunkRecords = await Chunk.find({ documentId: { $in: docIds } });
  const chunks = chunkRecords.map((c) => ({
    id: String(c._id),
    documentId: String(c.documentId),
    text: c.text,
    embedding: c.embedding,
  }));

  const queryEmbedding = await createEmbedding(question);
  const ranked = rankBySimilarity(queryEmbedding, chunks, 5);
  const context = buildContext(ranked);

  const completion = await getClient().chat.completions.create({
    model: LLM_MODEL,
    messages: [
      {
        role: 'system',
        content:
          'Answer the question using only the provided context. ' +
          "If the context doesn't contain the answer, say you don't know.",
      },
      {
        role: 'user',
        content: `Context:\n${context}\n\nQuestion: ${question}`,
      },
    ],
  });

  // Qwen3 can emit a <think>…</think> reasoning block before the answer; drop it.
  const raw = completion.choices[0]?.message?.content ?? '';
  const answer = raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

  return { answer, sources: ranked };
};
