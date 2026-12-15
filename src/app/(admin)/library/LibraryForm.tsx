"use client";

import { useActionState, useState } from "react";
import { saveLibrary, type LibrarySaveState } from "@/lib/library-actions";
import type { LibraryItem } from "@/lib/libraries-data";
import { FormActions, StatusToggle, TextField } from "../_components/FormParts";
import ui from "../ui.module.css";

export default function LibraryForm({ library }: { library?: LibraryItem }) {
  const [state, action, pending] = useActionState<LibrarySaveState, FormData>(
    saveLibrary.bind(null, library?.id ?? null),
    { status: "idle" }
  );
  const [name, setName] = useState(library?.name ?? "");
  const [active, setActive] = useState(library?.active ?? true);

  return (
    <div className={ui.formWrap}>
      <form className={ui.formCard} action={action} noValidate>
        <h1 className={ui.formTitle}>{library ? "Edit Library" : "Add Library"}</h1>
        <TextField
          id="name"
          name="name"
          label="Name"
          value={name}
          onChange={setName}
          placeholder="Enter Name"
          error={state.fieldErrors?.name}
        />
        <StatusToggle checked={active} onChange={setActive} />
        {state.message && (
          <p className={ui.errorBanner} role="alert">
            {state.message}
          </p>
        )}
        <FormActions cancelHref="/library" pending={pending} />
      </form>
    </div>
  );
}
