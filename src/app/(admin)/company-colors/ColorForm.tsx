"use client";

import { useActionState, useState } from "react";
import { saveColor, type SaveState } from "@/lib/color-actions";
import type { ColorCategoryItem, ColorItem } from "@/lib/colors-data";
import CategoryMultiSelect from "../_components/CategoryMultiSelect";
import { ColorPreview, FormActions, HexField, StatusToggle, TextField } from "../_components/FormParts";
import ui from "../ui.module.css";

type Props = {
  color?: ColorItem;
  categories: ColorCategoryItem[];
  /** The list to go back to (keeps the admin's search). */
  returnTo?: string;
};

export default function ColorForm({ color, categories, returnTo = "/company-colors" }: Props) {
  const isEdit = !!color;
  const [state, action, pending] = useActionState<SaveState, FormData>(
    saveColor.bind(null, color?.id ?? null),
    { status: "idle" }
  );
  const [hex, setHex] = useState(color?.hex ?? "");
  const [name, setName] = useState(color?.name ?? "");
  const [code, setCode] = useState(color?.code ?? "");
  const [categoryIds, setCategoryIds] = useState<string[]>(color?.categoryIds ?? []);
  const [active, setActive] = useState(color?.active ?? true);

  return (
    <div className={ui.formWrap}>
      <form className={ui.formCard} action={action} noValidate>
        <input type="hidden" name="returnTo" value={returnTo} />
        <h1 className={ui.formTitle}>{isEdit ? "Edit Color" : "Add Color"}</h1>
        <ColorPreview hex={hex} />
        <HexField
          id="hex"
          label="Hex Color code"
          value={hex}
          onChange={setHex}
          placeholder="#C47E5A"
          error={state.fieldErrors?.hex}
        />
        <TextField
          id="name"
          name="name"
          label="Name"
          value={name}
          onChange={setName}
          placeholder="Copper"
          error={state.fieldErrors?.name}
        />
        <TextField
          id="code"
          name="code"
          label="Code"
          value={code}
          onChange={setCode}
          placeholder="16-1325 TCX"
          error={state.fieldErrors?.code}
        />
        <CategoryMultiSelect
          label="Color Category"
          name="categories"
          options={categories}
          value={categoryIds}
          onChange={setCategoryIds}
          error={state.fieldErrors?.categories}
        />
        {isEdit && <StatusToggle checked={active} onChange={setActive} />}
        {state.message && (
          <p className={ui.errorBanner} role="alert">
            {state.message}
          </p>
        )}
        <FormActions cancelHref={returnTo} pending={pending} />
      </form>
    </div>
  );
}
