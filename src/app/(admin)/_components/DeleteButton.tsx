"use client";

import { useTransition } from "react";
import { TrashIcon } from "./icons";
import ui from "../ui.module.css";

type Props = {
  /** Server action that deletes the item. */
  action: () => Promise<{ ok: boolean; message?: string }>;
  confirmText: string;
  label: string;
  showText?: boolean;
  iconSize?: number;
};

export default function DeleteButton({ action, confirmText, label, showText, iconSize }: Props) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      className={ui.iconAction}
      aria-label={label}
      title={showText ? undefined : "Delete"}
      disabled={pending}
      onClick={() => {
        if (!window.confirm(confirmText)) return;
        startTransition(async () => {
          const res = await action();
          if (!res.ok) window.alert(res.message ?? "Couldn't delete. Please try again.");
        });
      }}
    >
      <TrashIcon size={iconSize} />
      {showText && (pending ? "Deleting…" : "Delete")}
    </button>
  );
}
