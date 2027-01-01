import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

export const collections = {
  essays: defineCollection({
    loader: glob({ pattern: "**/*.mdx", base: "./src/essays" }),
    schema: z.object({
      title: z.string(),
      description: z.string(),
      date: z.iso.date(),
      draft: z.boolean().default(false),
    }),
  }),
};
