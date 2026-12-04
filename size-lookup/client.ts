import { createRoot } from "react-dom/client";
import { createElement } from "react";
import { SizeLookupTool } from "./Tool";
import { strings } from "./strings";

const root = document.getElementById("size-lookup");
if (root) createRoot(root).render(createElement(SizeLookupTool, { t: strings }));
