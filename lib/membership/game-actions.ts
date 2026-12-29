"use server";
import { randomInt } from "node:crypto";
import { getServerUser } from "@/lib/auth/session";
import { checkRateLimit, memberGameRateLimit } from "@/lib/auth/rate-limit";
import { getRequestIp } from "@/lib/auth/request-ip";
import { createAdminClient } from "@/lib/db/admin";
import { memberGameState, parseGameSession, type GameSession } from "./game-server";
import { rewardFromRoll } from "./robin-reward";

async function authorised() {
  const user = await getServerUser();
  if (!user || !(await checkRateLimit(memberGameRateLimit, `${user.id}:${await getRequestIp()}`)).success) return null;
  const state = await memberGameState(user.id);
  return state ? { user, state } : null;
}
export async function startMemberGame(): Promise<{ session?: GameSession; error?: string }> {
  try {
    const auth = await authorised();
    if (!auth) return { error: "An active membership is required." };
    if (auth.state.session) return { session: auth.state.session };
    const s = auth.state.settings;
    const games = [...(s.robinEnabled ? ["robin"] : []), ...(s.memoryEnabled ? ["memory"] : []), ...(s.catchEnabled ? ["catch"] : [])];
    if (!s.enabled || games.length === 0) return { error: "Member games are currently unavailable." };
    const game = games[randomInt(games.length)];
    if (game === "catch") {
      const { data, error } = await createAdminClient().rpc("start_member_catch", { p_user_id: auth.user.id, p_mode: auth.state.mode, p_lanes: Array.from({ length: 6 }, () => randomInt(3)) });
      const session = error ? null : parseGameSession(data);
      return session ? { session } : { error: "Your game is temporarily unavailable. Please try again." };
    }
    const board = [0, 0, 1, 1, 2, 2];
    for (let i = board.length - 1; i > 0; i--) { const j = randomInt(i + 1); [board[i], board[j]] = [board[j], board[i]]; }
    const secret = game === "memory" ? { board } : { reward: rewardFromRoll(randomInt(100), { five: s.robinFive, ten: s.robinTen, fifteen: s.robinFifteen }), odds: { five: s.robinFive, ten: s.robinTen, fifteen: s.robinFifteen } };
    const { data, error } = await createAdminClient().rpc("start_member_game", { p_user_id: auth.user.id, p_mode: auth.state.mode, p_game: game, p_secret: secret, p_limit: s.memoryAttempts });
    const session = error ? null : parseGameSession(data);
    return session ? { session } : { error: "Your game is temporarily unavailable. Please try again." };
  } catch { return { error: "Your game is temporarily unavailable. Please try again." }; }
}
export async function playMemberGame(index: number): Promise<{ session?: GameSession; error?: string }> {
  if (!Number.isInteger(index) || index < 0 || index > 5) return { error: "Please choose a valid card." };
  try {
    const auth = await authorised();
    if (!auth?.state.session) return { error: "Your game is unavailable. Refresh checkout and try again." };
    const { data, error } = await createAdminClient().rpc("play_member_game", { p_user_id: auth.user.id, p_mode: auth.state.mode, p_index: index });
    const session = error ? null : parseGameSession(data);
    return session ? { session } : { error: "That move could not be saved. Please try again." };
  } catch { return { error: "That move could not be saved. Please try again." }; }
}

export async function playCatchGame(round: number, lane: number | null): Promise<{ session?: GameSession; error?: string }> {
  if (!Number.isInteger(round) || round < 0 || round > 6 || (lane !== null && (!Number.isInteger(lane) || lane < -1 || lane > 2))) return { error: "Invalid game move." };
  try {
    const auth = await authorised();
    if (auth?.state.session?.game !== "catch") return { error: "Your game is unavailable. Refresh checkout and try again." };
    const { data, error } = await createAdminClient().rpc("play_member_catch", { p_user_id: auth.user.id, p_mode: auth.state.mode, p_round: round, p_lane: lane });
    const session = error ? null : parseGameSession(data);
    return session ? { session } : { error: "That move could not be saved. Please try again." };
  } catch { return { error: "That move could not be saved. Please try again." }; }
}
