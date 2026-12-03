import { Schema, model, Document, Types } from 'mongoose';

export interface ICommentReaction {
  emoji: string;
  users: Types.ObjectId[];
}

export interface ICommentReplyTo {
  commentId: Types.ObjectId;
  userName: string;
  textPreview: string;
}

export interface ICommentAttachment {
  filename: string;
  url: string;
  fileSize: number;
  fileType: string;
}

export interface IComment extends Document {
  taskId: Types.ObjectId;
  userId: Types.ObjectId;
  content: string;
  reactions?: ICommentReaction[];
  replyTo?: ICommentReplyTo;
  attachments?: ICommentAttachment[];
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<IComment>(
  {
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true },
    reactions: [
      {
        emoji: { type: String, required: true },
        users: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      },
    ],
    replyTo: {
      commentId: { type: Schema.Types.ObjectId, ref: 'Comment' },
      userName: { type: String },
      textPreview: { type: String },
    },
    attachments: [
      {
        filename: { type: String, required: true },
        url: { type: String, required: true },
        fileSize: { type: Number, required: true },
        fileType: { type: String, required: true },
      },
    ],
  },
  {
    timestamps: true,
  }
);

commentSchema.index({ taskId: 1, createdAt: 1 });

export const CommentModel = model<IComment>('Comment', commentSchema);
