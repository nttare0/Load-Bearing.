import { AgentScreen } from "@/components/AgentScreen";

export const metadata = {
  // The layout's template appends the brand, so this stays the bare page name.
  title: "Act",
  description: "A bounded harness over your connected apps: the model proposes, you approve the exact call, then it runs.",
};

/**
 * Act is a page, not part of the analysis thread.
 *
 * The screen is a client component (`AgentScreen`) because the goal, the
 * transcript and the visitor's own Composio key all live in this browser;
 * this file only names the route and its title, as /settings does.
 */
export default function Act() {
  return <AgentScreen />;
}
