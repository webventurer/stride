import { deepStrictEqual, strictEqual } from "node:assert";
import { describe, it } from "node:test";
import { deepMerge, STRIDE_SETTINGS } from "../bin/install.mjs";
import {
  removeStrideHooks as removeHooks,
  removeStrideSettings,
} from "../bin/uninstall.mjs";

function cloneConfig() {
  return structuredClone(STRIDE_SETTINGS);
}

describe("install → uninstall round-trip", () => {
  it("leaves nothing of stride's in settings it created", () => {
    const settings = deepMerge({}, cloneConfig());

    removeStrideSettings(settings);

    deepStrictEqual(settings, {});
  });

  it("keeps the person's own deny rules", () => {
    const own = { permissions: { deny: ["Bash(rm -rf :*)"] } };
    const settings = deepMerge(structuredClone(own), cloneConfig());

    removeStrideSettings(settings);

    deepStrictEqual(settings, own);
  });

  it("fresh install then uninstall leaves empty hooks", () => {
    const settings = {};

    deepMerge(settings, cloneConfig());
    strictEqual(settings.hooks.UserPromptSubmit.length, 1);
    strictEqual(settings.hooks.PreToolUse.length, 1);

    removeHooks(settings);
    strictEqual(settings.hooks.UserPromptSubmit, undefined);
    strictEqual(settings.hooks.PreToolUse, undefined);
  });

  it("install with existing user hooks then uninstall preserves user hooks", () => {
    const userHook = { hooks: [{ type: "command", command: "my_custom.sh" }] };
    const settings = {
      includeCoAuthoredBy: false,
      hooks: {
        UserPromptSubmit: [JSON.parse(JSON.stringify(userHook))],
        PostToolUse: [],
      },
      permissions: { deny: ["Bash(rm -rf :*)"] },
    };

    deepMerge(settings, cloneConfig());
    strictEqual(settings.hooks.UserPromptSubmit.length, 2);
    strictEqual(settings.hooks.PreToolUse.length, 1);
    strictEqual(settings.includeCoAuthoredBy, false);
    deepStrictEqual(settings.permissions.deny, [
      "Bash(rm -rf :*)",
      ...STRIDE_SETTINGS.permissions.deny,
    ]);

    removeHooks(settings);
    strictEqual(settings.hooks.UserPromptSubmit.length, 1);
    strictEqual(
      settings.hooks.UserPromptSubmit[0].hooks[0].command,
      "my_custom.sh",
    );
    strictEqual(settings.hooks.PreToolUse, undefined);
    strictEqual(settings.includeCoAuthoredBy, false);
  });

  it("re-install then uninstall still cleans up correctly", () => {
    const settings = {};

    deepMerge(settings, cloneConfig());
    deepMerge(settings, cloneConfig());
    deepMerge(settings, cloneConfig());
    strictEqual(settings.hooks.UserPromptSubmit.length, 1);
    strictEqual(settings.hooks.PreToolUse.length, 1);

    removeHooks(settings);
    strictEqual(settings.hooks.UserPromptSubmit, undefined);
    strictEqual(settings.hooks.PreToolUse, undefined);
  });
});
