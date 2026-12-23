import { check, finish } from "./helpers/fight.mjs";
import { ringsToRestore } from "../scripts/engine/token-color-plan.js";

check("a ring coloured by an older version goes back to its colour", ringsToRestore([{ id: "a", saved: { value: "#111111" } }]), [{ id: "a", value: "#111111" }]);
check("a ring that had no colour goes back to none", ringsToRestore([{ id: "a", saved: { value: null } }, { id: "b", saved: {} }]), [{ id: "a", value: null }, { id: "b", value: null }]);
check("a ring never touched stays as it is", ringsToRestore([{ id: "a" }, { id: "b", saved: null }]), []);
let threw = false;
try { ringsToRestore(null); } catch { threw = true; }
check("tokens must be an array", threw, true);
finish("rings to restore");
