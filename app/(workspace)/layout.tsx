import { WorkspaceShell } from "@/components/workspace/workspace-shell";

/**
 * The app shell's frame. The routes inside it share the sidebar and the slim
 * top bar; each page renders the same composer screen with its own mode.
 */
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
