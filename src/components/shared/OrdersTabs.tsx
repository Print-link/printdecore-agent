import { NavLink } from "react-router-dom";
import { usePermissions, PERMISSIONS } from "../../hooks/usePermissions";
import { WALK_IN_PATH } from "../../hooks/useBranchScope";
import { useThemeClasses } from "../../lib/theme";
import { cn } from "../../lib/utils";

/** Orders customers placed, and sales made at the counter. Nothing to switch for staff who have only one. */
export function OrdersTabs() {
  const t = useThemeClasses();
  const { hasPermission } = usePermissions();
  if (!hasPermission(PERMISSIONS.ORDERS_VIEW) || !hasPermission(PERMISSIONS.ORDERS_CREATE)) return null;
  return (
    <nav aria-label="Orders" className={cn("flex gap-6 border-b mb-4", t.border)}>
      {[
        { to: "/app/orders", label: "Orders" },
        { to: WALK_IN_PATH, label: "Walk-in sales" },
      ].map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end
          className={({ isActive }) =>
            cn("-mb-px pb-2.5 pt-1 text-sm border-b-2", isActive ? cn("border-amber-400 font-semibold", t.text) : cn("border-transparent", t.textSecondary))
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
