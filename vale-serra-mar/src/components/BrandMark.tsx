import React from "react";
import { Image } from "react-native";
import { assets } from "../assets";

export function BrandMark({ size, radius }: { size: number; radius: number }) {
  return (
    <Image
      accessible={false}
      source={assets.mark}
      resizeMode="cover"
      fadeDuration={0}
      style={{ width: size, height: size, borderRadius: radius }}
    />
  );
}
