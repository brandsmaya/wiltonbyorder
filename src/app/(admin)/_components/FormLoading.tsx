import ui from "../ui.module.css";

/** Placeholder shown while an add/edit form loads. */
export default function FormLoading() {
  return (
    <div className={ui.formWrap} aria-busy="true" aria-label="Loading form">
      <div className={ui.formCard}>
        <div className={ui.skeleton} style={{ height: 38, width: "45%" }} />
        <div className={`${ui.preview} ${ui.skeleton}`} />
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className={ui.field}>
            <div className={ui.skeleton} style={{ height: 16, width: 140, marginBottom: 14 }} />
            <div className={ui.skeleton} style={{ height: 48 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
