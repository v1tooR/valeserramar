import React from "react";
import { Image } from "react-native";
import { assets } from "../assets";

export function BrandMark({
  size,
  radius,
  onLoadEnd,
}: {
  size: number;
  radius: number;
  onLoadEnd?: () => void;
}) {
  return (
    <Image
      accessible={false}
      source={assets.mark}
      resizeMode="cover"
      resizeMethod="resize"
      fadeDuration={0}
      onLoadEnd={onLoadEnd}
      style={{ width: size, height: size, borderRadius: radius }}
    />
  );
}
