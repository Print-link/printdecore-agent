import { Navigate } from "react-router-dom";
import { WALK_IN_PATH } from "../../hooks/useBranchScope";

/** Walk-in sales had their own page before they moved into Orders */
export default function ToWalkInSales() {
  return <Navigate to={WALK_IN_PATH} replace />;
}
