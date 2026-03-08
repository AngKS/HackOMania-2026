import { z } from "zod";

export const CommentFormSchema = z.object({
  articleId: z.string().uuid(),
  content: z
    .string()
    .min(1, "Comment cannot be empty")
    .max(500, "Comment must be under 500 characters"),
});

export type CommentFormValues = z.infer<typeof CommentFormSchema>;
