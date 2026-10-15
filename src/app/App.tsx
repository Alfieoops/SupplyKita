import { RouterProvider } from "react-router";
import { AppStateProvider } from "@/app/state/AppState";
import { router } from "./router";
import { Toaster } from "./components/ui/sonner";

export default function App() {
  return (
    <AppStateProvider>
      <RouterProvider router={router} />
      <Toaster position="top-right" richColors={false} />
    </AppStateProvider>
  );
}
