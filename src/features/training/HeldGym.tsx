"use client";
/**
 * The gym from held lists (DT-62, change 2026-12-13-send-changed task 4): a serie changed sent the
 * whole sessione again (107 KB on his 12 Dec), of which the «+»'s esercizi (50 KB) never change and
 * the esercizi, the cube's parts and its past sessioni change one piece at a time. Here they come
 * back as lists; `Gym` itself is untouched.
 */
import { useMemo } from "react";
import { useHeld, type CubeData, type Held } from "@lifeos/kit";
import { Gym } from "./Gym";

type GymProps = Parameters<typeof Gym>[0];
type Session = GymProps["session"];

export type HeldGymProps = Omit<GymProps, "session" | "exercises" | "catalog"> & {
  session: Omit<Session, "cube"> & {
    cube: Omit<CubeData, "parts" | "sessions"> & {
      parts: Held<CubeData["parts"][number]>;
      sessions: Held<CubeData["sessions"][number]>;
    };
  };
  exercises: Held<GymProps["exercises"][number]>;
  catalog: Held<GymProps["catalog"][number]>;
};

export function HeldGym({ session, exercises, catalog, actions }: HeldGymProps) {
  const parts = useHeld(session.cube.parts);
  const sessions = useHeld(session.cube.sessions);
  const ex = useHeld(exercises);
  const cat = useHeld(catalog);
  const whole = useMemo(
    () => ({
      ...session,
      cube: { ...session.cube, parts: [...parts], sessions: [...sessions] },
    }),
    [session, parts, sessions],
  );
  const exList = useMemo(() => [...ex], [ex]);
  const catList = useMemo(() => [...cat], [cat]);
  return <Gym session={whole} exercises={exList} catalog={catList} actions={actions} />;
}
