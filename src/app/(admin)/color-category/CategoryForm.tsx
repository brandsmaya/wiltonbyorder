"use client";

import { useActionState, useState } from "react";
import { saveColorCategory, type SaveState } from "@/lib/color-actions";
import type { ColorCategoryItem } from "@/lib/colors-data";
import { ColorPreview, FormActions, HexField, StatusToggle, TextField } from "../_components/FormParts";
import ui from "../ui.module.css";

export default function CategoryForm({ category }: { category?: ColorCategoryItem }) {
  const isEdit = !!category;
  const [state, action, pending] = useActionState<SaveState, FormData>(
    saveColorCategory.bind(null, category?.id ?? null),
    { status: "idle" }
  );
  const [hex, setHex] = useState(category?.hex ?? "");
  const [name, setName] = useState(category?.name ?? "");
  const [active, setActive] = useState(category?.active ?? true);

  return (
    <div className={ui.formWrap}>
      <form className={ui.formCard} action={action} noValidate>
        <h1 className={ui.formTitle}>{isEdit ? "Edit Color Category" : "Add Color Category"}</h1>
        <ColorPreview hex={hex} />
        <HexField
          id="hex"
          label="Color Icon / Hex Color code"
          value={hex}
          onChange={setHex}
          error={state.fieldErrors?.hex}
        />
        <TextField
          id="name"
          name="name"
          label="Name"
          value={name}
          onChange={setName}
          placeholder="Reds"
          error={state.fieldErrors?.name}
        />
        {isEdit && <StatusToggle checked={active} onChange={setActive} />}
        {state.message && (
          <p className={ui.errorBanner} role="alert">
            {state.message}
          </p>
        )}
        <FormActions cancelHref="/color-category" pending={pending} />
      </form>
    </div>
  );
}
