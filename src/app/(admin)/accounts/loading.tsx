import ui from "../ui.module.css";

export default function Loading() {
  return (
    <section className={ui.page} aria-busy="true" aria-label="Loading accounts">
      <div className={ui.pageHeader}>
        <div className={ui.skeleton} style={{ height: 32, width: 180 }} />
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className={ui.skeleton} style={{ height: 52, marginTop: 14 }} />
      ))}
    </section>
  );
}
