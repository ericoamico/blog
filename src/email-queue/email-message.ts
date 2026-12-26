// The contract with the email job, which validates it in
// ../blog-email-jobs/src/messages.ts. Change both together.

interface CommentData {
  postTitle: string;
  postSlug: string;
  authorName: string;
  content: string;
}

interface EmailData {
  'user.created': { username: string };
  'comment.created': CommentData;
  'comment.replied': CommentData;
  'magic-link.requested': { token: string; expiresAt: string };
}

export type EmailMessage = {
  [Type in keyof EmailData]: {
    type: Type;
    to: { email: string; name: string };
    data: EmailData[Type];
  };
}[keyof EmailData];
