import { CommentModel, IComment } from '../models/commentModel';

const SENSITIVE_USER_FIELDS = '-password -otpCode -otpExpiresAt -tokenVersion -__v';

export const findCommentsByTaskId = async (taskId: string): Promise<IComment[]> => {
  return CommentModel.find({ taskId })
    .populate('userId', SENSITIVE_USER_FIELDS)
    .sort({ createdAt: 1 });
};

export const findCommentById = async (id: string): Promise<IComment | null> => {
  return CommentModel.findById(id).populate('userId', SENSITIVE_USER_FIELDS);
};

export const createComment = async (
  taskId: string,
  userId: string,
  content: string,
  extraData?: {
    replyTo?: { commentId: any; userName: string; textPreview: string };
    attachments?: Array<{ filename: string; url: string; fileSize: number; fileType: string }>;
  }
): Promise<IComment> => {
  const comment = await CommentModel.create({
    taskId,
    userId,
    content,
    ...(extraData?.replyTo && { replyTo: extraData.replyTo }),
    ...(extraData?.attachments && { attachments: extraData.attachments }),
  });

  return comment.populate('userId', SENSITIVE_USER_FIELDS);
};

export const toggleCommentReaction = async (
  commentId: string,
  userId: string,
  emoji: string
): Promise<IComment | null> => {
  const comment = await CommentModel.findById(commentId);
  if (!comment) return null;

  if (!comment.reactions) {
    comment.reactions = [];
  }

  const existingReactionIndex = comment.reactions.findIndex((r) => r.emoji === emoji);

  if (existingReactionIndex > -1) {
    const reaction = comment.reactions[existingReactionIndex];
    const userIndex = reaction.users.findIndex((u) => u.toString() === userId);

    if (userIndex > -1) {
      // Hapus user dari reaksi (toggle off)
      reaction.users.splice(userIndex, 1);
      if (reaction.users.length === 0) {
        comment.reactions.splice(existingReactionIndex, 1);
      }
    } else {
      // Tambah user ke reaksi (toggle on)
      reaction.users.push(userId as any);
    }
  } else {
    // Tambahkan reaksi baru
    comment.reactions.push({
      emoji,
      users: [userId as any],
    });
  }

  await comment.save();
  return comment.populate('userId', SENSITIVE_USER_FIELDS);
};

export const deleteComment = async (id: string): Promise<IComment | null> => {
  return CommentModel.findByIdAndDelete(id);
};

export const deleteCommentsByTaskId = async (taskId: string): Promise<void> => {
  await CommentModel.deleteMany({ taskId });
};

