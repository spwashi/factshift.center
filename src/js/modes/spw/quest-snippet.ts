export interface QuestSnippet {
  id: string;
  exercise: string;
}

/** A Quest snippet can carry an observation in a leading Spw comment. */
export function readQuestSnippet(text: string): { source: string; snippet?: QuestSnippet } {
  const prefix = '// quest-snippet ';
  const end = text.indexOf('\n');
  if (!text.startsWith(prefix) || end < 0 || end > 1024) return { source: text };
  try {
    const context = JSON.parse(text.slice(prefix.length, end));
    if (typeof context?.id === 'string' && /^[a-z0-9-]{1,64}$/.test(context.id)
      && typeof context.exercise === 'string' && context.exercise.trim()) {
      const { id, exercise } = context;
      return { source: text.slice(end + 1), snippet: { id, exercise } };
    }
  } catch {
    // Other comments remain ordinary script text.
  }
  return { source: text };
}
