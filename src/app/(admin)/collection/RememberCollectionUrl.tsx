"use client";

import { useEffect } from "react";
import { rememberCollectionUrl } from "@/lib/collection-return";

/** Records the current Collection view each time it is shown. Renders nothing. */
export default function RememberCollectionUrl() {
  useEffect(() => {
    rememberCollectionUrl();
  });
  return null;
}
