import ui from "../ui.module.css";

export default function Loading() {
  return (
    <section className={ui.page} aria-busy="true" aria-label="Loading sample requests">
      <div className={ui.skeleton} style={{ height: 32, width: 240 }} />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className={ui.skeleton} style={{ height: 72, marginTop: 14 }} />
      ))}
    </section>
  );
}
