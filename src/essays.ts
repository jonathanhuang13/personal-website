import { getCollection } from "astro:content";

export function getVisibleEssays() {
  return getCollection("essays", ({ data }) => import.meta.env.DEV || !data.draft);
}
