import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

/** If a password-reset link lands on any page other than /reset-password, send the person there. */
export default function RecoveryRedirect() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.location.hash.includes("type=recovery") && window.location.pathname !== "/reset-password") {
      navigate("/reset-password?recovery=1", { replace: true });
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && window.location.pathname !== "/reset-password") {
        navigate("/reset-password?recovery=1", { replace: true });
      }
    });
    return () => subscription.unsubscribe();
  }, [navigate, pathname]);
  return null;
}
