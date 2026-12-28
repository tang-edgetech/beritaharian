"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { pageAddress } from "@/lib/place-links";
import { PlaceSearch } from "./place-search";

/** The Business finder's search box: suggestions as you type, and Enter opens the directory with the words. */
export function NeedSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");
  return (
    <PlaceSearch
      onColor
      value={value}
      onChange={setValue}
      onSearch={(q) =>
        router.push(pageAddress("business", { q: q || undefined }))
      }
    />
  );
}
