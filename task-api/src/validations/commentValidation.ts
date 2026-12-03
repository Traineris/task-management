import { z } from 'zod';

export const createCommentSchema = z.object({
  content: z.string().min(1, 'Komentar tidak boleh kosong'),
  replyTo: z
    .object({
      commentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'ID Comment tidak valid'),
      userName: z.string(),
      textPreview: z.string(),
    })
    .optional(),
  attachments: z
    .array(
      z.object({
        filename: z.string(),
        url: z.string(),
        fileSize: z.number(),
        fileType: z.string(),
      })
    )
    .optional(),
});

export const toggleReactionSchema = z.object({
  emoji: z.string().min(1, 'Emoji wajib diisi'),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type ToggleReactionInput = z.infer<typeof toggleReactionSchema>;
