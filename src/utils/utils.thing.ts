import { WoTThing } from "types/wot.types";

export const filterThings = (things: WoTThing[], query: string): WoTThing[] => {
  if (!query) {return things;}
  const lowerQuery = query.toLowerCase();
  return things.filter(
    (t) =>
      t.title.toLowerCase().includes(lowerQuery) ||
      (t.description && t.description.toLowerCase().includes(lowerQuery)) ||
      (t.tags && t.tags.some((tag) => tag.toLowerCase().includes(lowerQuery)))
  );
};
