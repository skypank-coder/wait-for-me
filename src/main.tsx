import { createRoot } from "react-dom/client";
import "@fontsource-variable/familjen-grotesk";
import "./styles.css";
import { App } from "./ui/App.tsx";
createRoot(document.getElementById("root")!).render(<App />);
