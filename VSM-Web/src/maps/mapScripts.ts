import { leafletJS, leafletCSS } from "./leafletBundle";
import { leafletMarkerClusterJS } from "./leafletMarkerCluster";
export { leafletCSS };
export const mapScripts =
  "<script>" + leafletJS + "\n" + leafletMarkerClusterJS + "\n</script>";
