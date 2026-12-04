import { AnimationSwitches } from "./AnimationSwitches";
import { saveHomeAnimationsAction } from "@/lib/admin/home-animation-actions";
import type { HomeAnimations } from "@/lib/home/animations";

const OPTIONS: { key: keyof HomeAnimations; label: string; description: string }[] = [
  { key: "fairyLights", label: "Fairy lights", description: "Lights form the GiftPing name in the homepage hero." },
  { key: "ribbon", label: "Ribbon reveal", description: "A ribbon reveals the GiftPing name." },
  { key: "centerPop", label: "Center fairy lights", description: "Fairy lights illuminate the GiftPing name at the center of the homepage." },
  { key: "giftUnfold", label: "The Gift Unfolds", description: "A gift opens to reveal a warm welcome in the homepage hero." },
  { key: "robin", label: "Flying robin", description: "The robin flies across the homepage hero." },
];

export function HomeAnimationSettings({ initial, loadError }: { initial: HomeAnimations; loadError: boolean }) {
  return <AnimationSwitches initial={initial} loadError={loadError} options={OPTIONS}
    title="Homepage animations" description="Choose which animations visitors see. If both centre entrances are on, The Gift Unfolds plays first."
    savedMessage="Saved. The homepage now uses these settings." saveAction={saveHomeAnimationsAction} />;
}
