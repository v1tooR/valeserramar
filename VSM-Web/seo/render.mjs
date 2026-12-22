import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "node:fs";
import ts from "typescript";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const glyphs = require("@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Feather.json");

// Compile local UI modules only; catalog values enter the React tree as text.
export function ui(file, imports = {}) {
  const source = fs.readFileSync(file, "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.React,
      esModuleInterop: true,
    },
  });
  const result = {};
  const dependencies = { react: React, ...imports };
  Function(
    "exports",
    "require",
    outputText,
  )(result, (key) => {
    if (!Object.hasOwn(dependencies, key))
      throw Error("Dependência de renderização desconhecida: " + key);
    return dependencies[key];
  });
  return result;
}
const catalog = ui("src/domain/catalog.ts", { "../assets": { assets: {} } });
const legal = ui("src/legal.ts");
const Feather = ({ name, size }) =>
  React.createElement(
    "span",
    {
      "aria-hidden": true,
      style: { fontFamily: "VsmIcons", fontSize: size, lineHeight: 1 },
    },
    String.fromCodePoint(glyphs[name]),
  );
const shared = {
  "../domain/catalog": catalog,
  "../legal": legal,
  "@expo/vector-icons": { Feather },
};
const portal = ui("src/components/Portal.tsx", shared);
const { PublicPage } = ui("seo/PublicPage.jsx", {
  ...shared,
  "./Portal": portal,
});
export function render(page, data) {
  const tree =
    page === "home"
      ? React.createElement(portal.Portal, { first: true })
      : React.createElement(PublicPage, { page, ...data });
  return renderToStaticMarkup(tree);
}
export const regions = catalog.regions;
