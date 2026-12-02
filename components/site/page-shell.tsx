import { CookieNotice } from "@/components/site/cookie-notice";
import { MobileCta } from "@/components/site/mobile-cta";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

/**
 * The frame every content page sits in: skip link, header, main, footer, the
 * sticky mobile call to action and the cookie notice. The workspace routes use
 * their own frame, with the sidebar instead of the header.
 */
export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      {/* The bottom padding keeps the sticky mobile bar from covering content. */}
      <main id="main" className="flex-1 pb-20 md:pb-0">
        {children}
      </main>
      <SiteFooter />
      <MobileCta />
      <CookieNotice raised />
    </div>
  );
}
