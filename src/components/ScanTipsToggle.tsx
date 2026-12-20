import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { tutorialDevice, tutorialProfile } from "@/hooks/use-scan-tutorial";
import { readHidden, scanTipsOn, TUTORIAL_MODES, writeHidden } from "@/lib/scanTutorial";

/** Account setting: "Show scan tips". Turning it on brings both scan tutorials back. */
export default function ScanTipsToggle({ userId }: { userId: string }) {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    Promise.all(TUTORIAL_MODES.map(m => readHidden(tutorialProfile, tutorialDevice, userId, m)))
      .then(([price, collect]) => setOn(scanTipsOn({ price, collect })));
  }, [userId]);
  const change = async (v: boolean) => {
    setOn(v);
    const where = await writeHidden(tutorialProfile, tutorialDevice, userId, TUTORIAL_MODES, !v);
    if (where === "profile") toast.success(v ? "Scan tips will show again" : "Scan tips are off");
    else toast.message(v ? "Scan tips will show again on this device" : "Scan tips are off on this device", { description: "We couldn't save this to your account." });
  };
  if (on === null) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
      <div>
        <Label htmlFor="scan-tips" className="font-medium">Show scan tips</Label>
        <p className="text-xs text-muted-foreground">Short how-to cards when you open Price Check or Add to Collection.</p>
      </div>
      <Switch id="scan-tips" checked={on} onCheckedChange={change} />
    </div>
  );
}
