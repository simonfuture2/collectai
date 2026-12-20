import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { readHidden, shouldAutoShow, writeHidden, type ProfileStore, type TutorialMode } from "@/lib/scanTutorial";

export const tutorialProfile: ProfileStore = {
  async read(userId) {
    const { data, error } = await supabase.from("profiles").select("tutorial_price_check_hidden, tutorial_collect_hidden").eq("id", userId).maybeSingle();
    return error ? null : data;
  },
  async write(userId, patch) {
    const { data, error } = await supabase.from("profiles").update(patch).eq("id", userId).select("id");
    return !error && !!data?.length;
  },
};
export const tutorialDevice = () => window.localStorage;

/** One scan screen's tutorial: opens by itself the first time, remembers "Don't show this again". */
export function useScanTutorial(userId: string | null, mode: TutorialMode) {
  const [open, setOpen] = useState(false);
  const [hidden, setHiddenState] = useState(false);
  const checked = useRef(false);

  useEffect(() => {
    if (!userId || checked.current) return;
    checked.current = true;
    let alive = true;
    readHidden(tutorialProfile, tutorialDevice, userId, mode).then(h => {
      if (!alive) return;
      setHiddenState(h);
      if (shouldAutoShow(h)) setOpen(true);
    });
    return () => { alive = false; };
  }, [userId, mode]);

  const setHidden = useCallback((h: boolean) => {
    setHiddenState(h);
    void writeHidden(tutorialProfile, tutorialDevice, userId, [mode], h);
  }, [userId, mode]);

  return { open, setOpen, hidden, setHidden };
}
