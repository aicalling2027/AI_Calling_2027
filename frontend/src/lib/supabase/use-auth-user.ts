"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DEMO_USER } from "@/lib/user";

export type AuthState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: User };

/**
 * Session state for client components. The first render is deterministic
 * (`loading` when configured, demo `signed-in` otherwise) so server and client
 * markup match; the real session arrives after hydration.
 */
export function useAuthUser(): AuthState {
  const [state, setState] = useState<AuthState>(() =>
    isSupabaseConfigured
      ? { status: "loading" }
      : { status: "signed-in", user: DEMO_USER },
  );

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    let active = true;

    void supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        setState(
          data.user
            ? { status: "signed-in", user: data.user }
            : { status: "signed-out" },
        );
      })
      .catch(() => {
        // A refresh token the project no longer recognises rejects here. Show
        // the visitor as signed out and drop the dead session, otherwise every
        // render retries the same rejected refresh.
        if (!active) return;
        setState({ status: "signed-out" });
        void supabase.auth.signOut({ scope: "local" }).catch(() => {});
      });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState(
        session?.user
          ? { status: "signed-in", user: session.user }
          : { status: "signed-out" },
      );
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return state;
}
