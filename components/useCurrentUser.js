"use client";

import { useEffect, useState } from "react";

// Who is logged in, for public pages (home, pricing).
//   undefined → still asking the server
//   null      → guest
//   { id, email, name, plan, … } → logged in
// The login cookie is httpOnly, so the browser can't read it: we ask
// GET /api/auth/me, which answers 401 for guests.
// skip = true when the parent already asked (avoids a second request).
export default function useCurrentUser({ skip = false } = {}) {
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    if (skip) return;
    let ignore = false;
    fetch("/api/auth/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => !ignore && setUser(body?.user ?? null))
      .catch(() => !ignore && setUser(null));
    return () => {
      ignore = true;
    };
  }, [skip]);

  return user;
}
