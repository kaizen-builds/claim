// Generates the Kit-native TypeScript client for the `claim` program from its Anchor IDL.
import { createFromRoot } from "codama";
import { rootNodeFromAnchor } from "@codama/nodes-from-anchor";
import { renderVisitor } from "@codama/renderers-js";
import { readFileSync } from "node:fs";

const idl = JSON.parse(readFileSync(new URL("../../idl/claim.json", import.meta.url), "utf8"));
const codama = createFromRoot(rootNodeFromAnchor(idl));
await codama.accept(renderVisitor(new URL("../src/generated/claim", import.meta.url).pathname, { deleteFolderBeforeRendering: true, formatCode: true }));
// The renderer emits a package; keep only its generated sources.
import { renameSync, rmSync } from "node:fs";
const out = new URL("../src/generated/claim", import.meta.url).pathname;
rmSync(new URL("../src/claim-client", import.meta.url).pathname, { recursive: true, force: true });
renameSync(out + "/src/generated", new URL("../src/claim-client", import.meta.url).pathname);
rmSync(new URL("../src/generated", import.meta.url).pathname, { recursive: true, force: true });
console.log("generated src/claim-client");
