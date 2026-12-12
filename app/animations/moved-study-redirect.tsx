"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Only these studies had links on /animations. Silk lift kept Silk iris’s ID.
const movedStudies = new Set([
  "#silk-iris-animation",
  "#clockwork-butterfly-animation",
  "#veiltail-animation",
  "#pantheon-animation",
]);

export function MovedStudyRedirect() {
  const router = useRouter();
  useEffect(() => {
    // URL fragments never reach the server.
    function redirect() {
      const { hash, search } = window.location;
      if (movedStudies.has(hash)) router.replace(`/3d${search}${hash}`);
    }

    redirect();
    window.addEventListener("hashchange", redirect);
    return () => window.removeEventListener("hashchange", redirect);
  }, [router]);

  return null;
}
