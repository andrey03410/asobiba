import { kanameEnabled } from "@kaname/service-client";
import type { Db } from "./db";
import { grantForUser } from "./kaname";

/** AI seats one ordinary account may hold at once in waiting and running lobbies. */
export const AI_PLAYER_LIMIT = 5;

export interface PlayerPolicy {
  /** null — no limit. */
  maxAiPlayers: number | null;
}

/** The single place where a role turns into rights of an account's AI players. */
export function policyForRole(role: string): PlayerPolicy {
  return { maxAiPlayers: role === "overlord" ? null : AI_PLAYER_LIMIT };
}

/** Kaname is the source of roles. Without it the local administrator owns the site. */
export async function playerPolicy(db: Db, userId: string): Promise<PlayerPolicy> {
  if (kanameEnabled()) return policyForRole((await grantForUser(db, userId))?.role ?? "user");
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  return policyForRole(user?.role === "admin" ? "overlord" : "user");
}
