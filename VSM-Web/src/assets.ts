export const assets = {
  mark: require("../assets/leves/icon.webp"),
  logoFull: require("../assets/leves/logo-full.webp"),
  landscape: require("../assets/leves/landscape.webp"),
  mountain: require("../assets/mountain.png"),
  valley: require("../assets/asset-01.png"),
  regionValley: require("../assets/leves/regiao-vale.webp"),
  regionMountain: require("../assets/leves/regiao-serra.webp"),
  regionCoast: require("../assets/leves/regiao-litoral.webp"),
};
export const photoSource = (photo: number | string) =>
  typeof photo === "number" ? photo : photo ? { uri: photo } : undefined;
