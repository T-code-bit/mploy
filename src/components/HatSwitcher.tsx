import { useNavigate } from "react-router-dom";
import { Briefcase, GraduationCap, Shield, Store } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { hatHome, hatLabel, switchableHats, type Hat } from "@/lib/hats";
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

const ICONS: Record<Hat, typeof Briefcase> = {
  job_seeker: GraduationCap,
  employer: Briefcase,
  seller: Store,
  admin: Shield,
};

/** Role switcher for multi-hat accounts: one login, switch dashboards. */
export const HatSwitcherItems = () => {
  const { hats, activeHat, setActiveHat } = useAuth();
  const navigate = useNavigate();
  const list = switchableHats(hats);
  if (list.length < 2) return null;
  return (
    <>
      <DropdownMenuLabel className="text-xs text-muted-foreground">Switch role</DropdownMenuLabel>
      {list.map((hat) => {
        const Icon = ICONS[hat];
        return (
          <DropdownMenuItem
            key={hat}
            className="rounded-lg"
            onClick={() => { setActiveHat(hat); navigate(hatHome(hat)); }}
          >
            <Icon className="mr-2 h-4 w-4" /> {hatLabel(hat)}
            {activeHat === hat && <span className="ml-auto text-xs text-primary">Active</span>}
          </DropdownMenuItem>
        );
      })}
      <DropdownMenuSeparator />
    </>
  );
};
