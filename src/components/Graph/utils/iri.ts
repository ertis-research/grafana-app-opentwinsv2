/**
 * Local name of an IRI: the part after the last `#`, or after the last `/` (e.g.
 * `http://schema.org/Person` → `Person`). Kept dependency-free so pure modules can use it.
 */
export function labelFromId(id: string): string {
  const hash = id.lastIndexOf('#');
  if (hash !== -1) { return id.slice(hash + 1); }
  const slash = id.lastIndexOf('/');
  if (slash !== -1) { return id.slice(slash + 1); }
  return id;
}
