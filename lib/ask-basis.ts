/**
 * Reads the BASIS line the Ask model is asked to put first.
 *
 * "workspace" means the answer came from the reports in this workspace;
 * anything else, including a missing or garbled line, is "general" so an
 * answer is never labelled as workspace-backed without the model saying so.
 */
export function splitBasis(raw: string): { text: string; basis: "workspace" | "general" } {
  const match = raw.match(/^\s*BASIS:\s*(workspace|general)\s*\n?/i);
  if (!match) return { text: raw.trim(), basis: "general" };
  return {
    text: raw.slice(match[0].length).trim(),
    basis: match[1].toLowerCase() === "workspace" ? "workspace" : "general",
  };
}
