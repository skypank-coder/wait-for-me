import { createRoot } from "react-dom/client";
import "@fontsource-variable/familjen-grotesk";
import "./styles.css";
import { App } from "./ui/App.tsx"; import { Oops } from "./ui/Oops.tsx";
createRoot(document.getElementById("root")!).render(<Oops><App /></Oops>);
