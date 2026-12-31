import "@fontsource-variable/inter";
import "./style.css";
import { Theme } from "./theme";
export const metadata = {
  title: "ORUVI Admin",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="shell">
          <header>
            <div className="brand" aria-label="ORUVI Admin">
              <svg
                viewBox="0 0 66 38"
                width="66"
                height="38"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.7"
                strokeLinejoin="round"
              >
                <path d="M19 24H6Q1 24 3 19L8 5Q9 2 13 2H38Q43 2 41 7L37 20Q36 24 32 24H26" />
                <path d="M46 13H60Q65 13 63 18L58 32Q57 36 53 36H24Q20 36 22 31L26 17Q27 13 31 13H36" />
              </svg>
              <strong>ORUVI</strong>
              <span>Admin</span>
            </div>
            <Theme />
          </header>
          <aside aria-label="ORUVI">
            <p>
              Mídia que acompanha
              <br />
              <em>a cidade em movimento.</em>
            </p>
          </aside>
          <main>{children}</main>
          <footer>© 2026 ORUVI</footer>
        </div>
      </body>
    </html>
  );
}
