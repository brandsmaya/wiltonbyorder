"use client";

import { useState, useTransition } from "react";
import { deleteSampleRequest, setSampleRequestStatus } from "@/lib/sample-request-actions";
import { SAMPLE_STATUSES, type SampleStatus } from "@/lib/sample-sizes";
import styles from "../samples.module.css";

export default function StatusControls({ id, status }: { id: string; status: SampleStatus }) {
  const [value, setValue] = useState<string>(status);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <div className={styles.statusBox}>
      <label htmlFor="status" className={styles.statusLabel}>
        Status
      </label>
      <div className={styles.statusRow}>
        <select
          id="status"
          className={styles.select}
          value={value}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.value;
            const prev = value;
            setValue(next);
            setMessage(null);
            start(async () => {
              const res = await setSampleRequestStatus(id, next);
              if (res.ok) setMessage({ ok: true, text: "Status updated." });
              else {
                setValue(prev);
                setMessage({ ok: false, text: res.message ?? "Couldn't update the status." });
              }
            });
          }}
        >
          {SAMPLE_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={styles.deleteLink}
          disabled={pending}
          onClick={() => {
            if (!window.confirm("Delete this sample request? This can't be undone.")) return;
            start(async () => {
              const res = await deleteSampleRequest(id);
              if (res && !res.ok) setMessage({ ok: false, text: res.message ?? "Couldn't delete the request." });
            });
          }}
        >
          Delete request
        </button>
      </div>
      {message && (
        <p className={message.ok ? styles.ok : styles.err} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
    </div>
  );
}
