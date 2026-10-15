import { RouterProvider } from "react-router";
import { AppStateProvider } from "@/app/state/AppState";
import { router } from "./router";

export default function App() {
  return (
    <AppStateProvider>
      <RouterProvider router={router} />
    </AppStateProvider>
  );
}
