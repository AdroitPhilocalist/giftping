import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ user: vi.fn(), state: vi.fn(), rpc: vi.fn(), parse: vi.fn(), random: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("node:crypto", () => ({ randomInt: m.random }));
vi.mock("@/lib/auth/session", () => ({ getServerUser: m.user }));
vi.mock("@/lib/auth/rate-limit", () => ({ checkRateLimit: async () => ({ success: true }), memberGameRateLimit: null }));
vi.mock("@/lib/auth/request-ip", () => ({ getRequestIp: async () => "test" }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ rpc: m.rpc }) }));
vi.mock("./game-server", () => ({ memberGameState: m.state, parseGameSession: m.parse }));
import { playCatchGame, playMemberGame, startMemberGame } from "./game-actions";
const settings={enabled:true,robinEnabled:true,memoryEnabled:true,catchEnabled:false,robinFive:60,robinTen:30,robinFifteen:10,memoryAttempts:5};
describe("member games", () => {
  beforeEach(() => { vi.clearAllMocks(); m.user.mockResolvedValue({id:"buyer"}); m.state.mockResolvedValue({mode:"test",session:null,settings}); m.random.mockReturnValue(0); m.rpc.mockResolvedValue({data:{id:"one"},error:null}); m.parse.mockReturnValue({id:"one",game:"robin",reward_percent:null,envelope:null}); });
  it("assigns and stores a game with server-selected reward and odds", async () => {
    expect((await startMemberGame()).session?.game).toBe("robin");
    expect(m.rpc).toHaveBeenCalledWith("start_member_game", expect.objectContaining({p_user_id:"buyer",p_game:"robin",p_limit:5,p_secret:{reward:5,odds:{five:60,ten:30,fifteen:10}}}));
  });
  it("returns an existing game without drawing again", async () => {
    m.state.mockResolvedValue({mode:"test",session:{id:"existing"},settings});
    expect((await startMemberGame()).session?.id).toBe("existing"); expect(m.random).not.toHaveBeenCalled(); expect(m.rpc).not.toHaveBeenCalled();
  });
  it("rejects invalid moves and nonmembers", async () => {
    expect((await playMemberGame(8)).error).toMatch(/valid/i); m.state.mockResolvedValue(null);
    expect((await startMemberGame()).error).toMatch(/membership/i); expect(m.rpc).not.toHaveBeenCalled();
  });
  it("uses server randomness for every falling gift and never accepts a client score", async () => {
    m.state.mockResolvedValue({mode:"test",session:null,settings:{...settings,robinEnabled:false,memoryEnabled:false,catchEnabled:true}});
    m.parse.mockReturnValue({id:"one",game:"catch",reward_percent:null,envelope:null});
    await startMemberGame();
    expect(m.rpc).toHaveBeenCalledWith("start_member_catch",{p_user_id:"buyer",p_mode:"test",p_lanes:[0,0,0,0,0,0]});
    m.state.mockResolvedValue({mode:"test",session:{id:"one",game:"catch"},settings});
    await playCatchGame(2,1);
    expect(m.rpc).toHaveBeenCalledWith("play_member_catch",{p_user_id:"buyer",p_mode:"test",p_round:2,p_lane:1});
    expect((await playCatchGame(0,3)).error).toMatch(/invalid/i);
  });
  it("submits only the card index, never a client-selected reward", async () => {
    m.state.mockResolvedValue({mode:"test",session:{id:"existing"},settings});
    await playMemberGame(2); expect(m.rpc).toHaveBeenCalledWith("play_member_game",{p_user_id:"buyer",p_mode:"test",p_index:2});
  });
});
