import { useNavigate } from "react-router";
import { PAGE_PATHS, type PageId } from "./paths";

// Pages still call setPage("c-cart"); this maps those ids onto real URLs.
export function usePageNav(): (id: string) => void {
  const navigate = useNavigate();
  return (id: string) => {
    const path = PAGE_PATHS[id as PageId];
    if (path) navigate(path);
  };
}
