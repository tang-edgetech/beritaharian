"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { PlaceSearch } from "./place-search";

/** The Business finder's search box: suggestions as you type, and Enter opens Places with the words. */
export function NeedSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");
  return (
    <PlaceSearch
      value={value}
      onChange={setValue}
      onSearch={(q) =>
        router.push(q ? `/places?q=${encodeURIComponent(q)}` : "/places")
      }
    />
  );
}
