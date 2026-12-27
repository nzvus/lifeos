"use client";
/**
 * The gym from held lists (DT-62, change 2026-12-13-send-changed task 4): a set changed sent the
 * whole session again (107 KB on his 12 Dec), of which the «+»'s exercises (50 KB) never change and
 * the exercises, the cube's parts and its past sessions change one piece at a time. Here they come
 * back as lists; `Gym` itself is untouched.
 */
import { useMemo, useState } from "react";
import { useHeld, type CubeData, type Held } from "@lifeos/kit";
import { Gym } from "./Gym";
import { asOpened } from "./gym-opened";
import { ordered } from "./gym-order";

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
  // the exercise on screen, proposed as the next one begun (W-221): no trip to the server
  const [open, setOpen] = useState<string | null>(null);
  const now = useMemo(() => asOpened(ex, parts, open), [ex, parts, open]);
  const whole = useMemo(
    () => ({
      ...session,
      cube: { ...session.cube, parts: now.parts, sessions: [...sessions] },
    }),
    [session, now, sessions],
  );
  const acts = useMemo(() => ordered(actions), [actions]);
  const catList = useMemo(() => [...cat], [cat]);
  return (
    <Gym
      session={whole}
      exercises={now.exercises}
      catalog={catList}
      actions={acts}
      onOpen={setOpen}
    />
  );
}
