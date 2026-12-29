import { requireRole } from "@/lib/auth/session";
import { getGameSettings, gameEnabled } from "@/lib/membership/game-server";
import { GameSettingsPanel } from "@/components/admin/GameSettingsPanel";
export const metadata = { title: "Member games — GiftPing Admin" };
export default async function MemberGamesPage() {
  await requireRole("admin");
  const settings = await getGameSettings();
  return <GameSettingsPanel initial={settings} deploymentEnabled={gameEnabled()} />;
}
