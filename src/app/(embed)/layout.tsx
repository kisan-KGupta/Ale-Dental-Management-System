import "../(public)/public-ui.css";

export default function EmbedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="public-site" style={{ minHeight: "100vh", background: "var(--canvas, #F5F7FC)" }}>
      <main id="main-content">{children}</main>
    </div>
  );
}
