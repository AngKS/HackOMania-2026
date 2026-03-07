import { z } from "zod";

// Schema for the 3-step vote flow
export const VoteFormSchema = z.object({
  roundId: z.string().uuid(),
  articleId: z.string().uuid(),
  voteChoice: z.enum(["credible", "not_credible"]),
  creditsStaked: z
    .number()
    .int()
    .min(1, "Minimum stake is 1 credit")
    .max(10000, "Maximum stake is 10,000 credits"),
});

export type VoteFormValues = z.infer<typeof VoteFormSchema>;

export const voteFormDefaults: VoteFormValues = {
  roundId: "",
  articleId: "",
  voteChoice: "credible",
  creditsStaked: 50,
};
