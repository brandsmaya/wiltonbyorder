import ui from "../ui.module.css";

export default function Loading() {
  return (
    <section className={ui.page} aria-busy="true" aria-label="Loading colour categories">
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Color Category</h1>
      </div>
      <div style={{ marginTop: 26, display: "grid", gap: 14 }}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={ui.skeleton} style={{ height: 34 }} />
        ))}
      </div>
    </section>
  );
}
