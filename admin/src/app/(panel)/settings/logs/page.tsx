"use client";

import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** /settings/logs opens the first log this person may see. */
export default function LogsIndexPage() {
  const { can, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user) router.replace(can("logs.view") || !can("audit.view") ? "/settings/logs/sign-ins" : "/settings/logs/changes");
  }, [user, can, router]);

  return null;
}
