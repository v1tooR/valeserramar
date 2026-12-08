import React, { useCallback, useEffect, useRef } from "react";
import {
  Image,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Asset } from "expo-asset";
import { Feather } from "@expo/vector-icons";
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  interpolate,
  measure,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import splash from "../../splash.config.json";
import { assets } from "../assets";
import {
  headerMarkRadius,
  headerMarkSize,
  type SplashHandoff,
} from "../splash/handoff";
import { revealAnimatedSplash, startupBeganAt } from "../splash/nativeSplash";
import { canExitSplash, splashDeadline, splashTiming } from "../splash/timing";

const dimensions = {
  mark: 108,
  textLift: 16,
  sunLift: 8,
  mountains: 8,
  hills: 17,
  sea: 26,
  waves: 5,
  landscapeRatio: 0.31,
  exitScale: 1.05,
} as const;

const cubicOut = Easing.out(Easing.cubic);
const logoEase = Easing.out(Easing.back(1.13));
const travelEase = Easing.inOut(Easing.cubic);
const fadeEase = Easing.inOut(Easing.quad);

const art = {
  logo: require("../../assets/splash/logo.png") as number,
  logoBase: require("../../assets/splash/logo-base.png") as number,
  sun: require("../../assets/splash/sun.png") as number,
  mountains: require("../../assets/splash/mountains.png") as number,
  hills: require("../../assets/splash/hills.png") as number,
  sea: require("../../assets/splash/sea.png") as number,
  waves: require("../../assets/splash/waves.png") as number,
  headerMark: assets.mark as number,
};
type ArtName = keyof typeof art;
type LogoPosition = { x: number; y: number; scale: number };
const artNames = Object.keys(art) as ArtName[];

function span(ms: number, delay: number, duration: number) {
  "worklet";
  return Math.min(1, Math.max(0, (ms - delay) / duration));
}

export function AnimatedSplash({
  handoff,
  onFinish,
}: {
  handoff: SplashHandoff;
  onFinish: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const compact = useWindowDimensions().height < 650;
  const stage = useAnimatedRef<View>();
  const logoSlot = useAnimatedRef<View>();
  const elapsed = useSharedValue(0);
  const deadline = useSharedValue(-1);
  const wave = useSharedValue(0);
  const startedExit = useSharedValue(false);
  const origin = useSharedValue({ x: 0, y: 0, scale: 1 });
  const destination = useSharedValue<LogoPosition | null>(null);
  const landscapeTravel = useSharedValue(0);
  const { ready, exit, flying, headerMark, headerLaidOut } = handoff;
  const layoutReady = useRef(false);
  const delayed = useRef(false);
  const preloaded = useRef(false);
  const started = useRef(false);
  const decoded = useRef(new Set<ArtName>());
  const frame = useRef<number | null>(null);
  const active = useRef(true);

  const start = useCallback(
    (limit: number) => {
      "worklet";
      const bounds = reduceMotion ? null : measure(stage);
      const slot = bounds && measure(logoSlot);
      if (bounds) {
        landscapeTravel.set(bounds.height * dimensions.landscapeRatio);
        if (slot) {
          origin.set({
            x: slot.pageX - bounds.pageX + slot.width / 2 - bounds.width / 2,
            y: slot.pageY - bounds.pageY + slot.height / 2 - bounds.height / 2,
            scale: 1,
          });
        }
      }
      deadline.set(limit);
      if (limit > 0) {
        elapsed.set(
          withTiming(limit, {
            duration: limit,
            easing: Easing.linear,
            reduceMotion: ReduceMotion.Never,
          }),
        );
      }
      if (!reduceMotion) {
        wave.set(
          withDelay(
            splashTiming.idleDelay,
            withRepeat(
              withTiming(1, {
                duration: splashTiming.waveDuration,
                easing: fadeEase,
                reduceMotion: ReduceMotion.Never,
              }),
              -1,
              true,
              undefined,
              ReduceMotion.Never,
            ),
            ReduceMotion.Never,
          ),
        );
      }
    },
    [
      deadline,
      elapsed,
      landscapeTravel,
      logoSlot,
      origin,
      reduceMotion,
      stage,
      wave,
    ],
  );

  const maybeStart = useCallback(() => {
    const readyToPaint = reduceMotion
      ? decoded.current.has("logo")
      : decoded.current.size === artNames.length;
    const prepared = preloaded.current && readyToPaint;
    if (
      !layoutReady.current ||
      started.current ||
      (!prepared && !delayed.current)
    )
      return;
    started.current = true;
    // Give the mounted React frame time to paint its matching logo beneath the system splash.
    frame.current = requestAnimationFrame(() => {
      frame.current = requestAnimationFrame(() => {
        void revealAnimatedSplash().then(() => {
          if (active.current) {
            scheduleOnUI(
              start,
              splashDeadline(Date.now() - startupBeganAt, reduceMotion),
            );
          }
        });
      });
    });
  }, [reduceMotion, start]);

  useEffect(() => {
    active.current = true;
    const timeout = setTimeout(() => {
      delayed.current = true;
      maybeStart();
    }, splashTiming.assetLimit);
    const images = reduceMotion
      ? [art.logo, art.headerMark]
      : Object.values(art);
    void Promise.allSettled([Asset.loadAsync(images), Feather.loadFont()]).then(
      () => {
        if (!active.current) return;
        preloaded.current = true;
        maybeStart();
      },
    );
    return () => {
      active.current = false;
      clearTimeout(timeout);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      cancelAnimation(elapsed);
      cancelAnimation(wave);
      cancelAnimation(exit);
    };
  }, [elapsed, exit, maybeStart, reduceMotion, wave]);

  function imageReady(name: ArtName) {
    decoded.current.add(name);
    maybeStart();
  }

  useAnimatedReaction(
    () => ({ ms: elapsed.get(), limit: deadline.get(), ready: ready.get() }),
    ({ ms, limit, ready: contentReady }) => {
      if (
        startedExit.get() ||
        !canExitSplash(ms, limit, contentReady, reduceMotion)
      )
        return;
      startedExit.set(true);
      cancelAnimation(elapsed);
      cancelAnimation(wave);

      const bounds =
        !reduceMotion && headerLaidOut.get() ? measure(stage) : null;
      const header = bounds && measure(headerMark);
      if (bounds && header && header.width > 0 && header.height > 0) {
        destination.set({
          x: header.pageX - bounds.pageX + header.width / 2 - bounds.width / 2,
          y:
            header.pageY - bounds.pageY + header.height / 2 - bounds.height / 2,
          scale: header.width / dimensions.mark,
        });
        flying.set(true);
      }

      exit.set(
        withTiming(
          1,
          {
            duration: reduceMotion
              ? splashTiming.reducedExit
              : splashTiming.exit,
            easing: reduceMotion ? fadeEase : travelEase,
            reduceMotion: ReduceMotion.Never,
          },
          (finished) => {
            if (!finished) return;
            flying.set(false);
            scheduleOnRN(onFinish);
          },
        ),
      );
    },
  );

  const sceneStyle = useAnimatedStyle(() => ({
    opacity: 1 - exit.get(),
    transform: [
      {
        scale: reduceMotion
          ? 1
          : interpolate(exit.get(), [0, 1], [1, dimensions.exitScale]),
      },
    ],
  }));
  const logoStyle = useAnimatedStyle(() => {
    const time = elapsed.get();
    const aim = destination.get();
    const end = exit.get();
    const entry = reduceMotion ? 0 : span(time, 0, splashTiming.logo);
    const position = origin.get();
    const entryScale = splash.imageWidth / dimensions.mark;
    const scale = interpolate(logoEase(entry), [0, 1], [entryScale, 1]);
    const x = position.x * cubicOut(entry);
    const y = position.y * cubicOut(entry);
    return {
      opacity: aim ? 1 : 1 - end,
      transform: [
        { translateX: aim ? interpolate(end, [0, 1], [x, aim.x]) : x },
        { translateY: aim ? interpolate(end, [0, 1], [y, aim.y]) : y },
        {
          scale: aim
            ? interpolate(end, [0, 1], [scale, aim.scale])
            : scale *
              (reduceMotion
                ? 1
                : interpolate(end, [0, 1], [1, dimensions.exitScale])),
        },
      ],
    };
  });
  const originalLogoStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion
      ? 1
      : 1 - span(elapsed.get(), 0, splashTiming.logoBlend),
  }));
  const logoBaseStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 0 : span(elapsed.get(), 0, splashTiming.logoBlend),
  }));
  const sunStyle = useAnimatedStyle(() => {
    const progress = reduceMotion
      ? 0
      : cubicOut(
          span(elapsed.get(), splashTiming.sunDelay, splashTiming.sunDuration),
        );
    return {
      opacity: progress,
      transform: [{ translateY: dimensions.sunLift * (1 - progress) }],
    };
  });
  const glowStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion
      ? 0
      : 0.15 *
        wave.get() *
        span(elapsed.get(), splashTiming.idleDelay, splashTiming.glowDuration) *
        (1 - exit.get()),
  }));
  const headerImageStyle = useAnimatedStyle(() => ({
    opacity: destination.get() ? span(exit.get(), 0.46, 0.54) : 0,
  }));

  const titleStyle = useTextMotion(
    elapsed,
    splashTiming.titleDelay,
    reduceMotion,
  );
  const sloganStyle = useTextMotion(
    elapsed,
    splashTiming.sloganDelay,
    reduceMotion,
  );
  const sceneEntrance = useAnimatedStyle(() => {
    const p = reduceMotion
      ? 1
      : cubicOut(
          span(
            elapsed.get(),
            splashTiming.landscapeDelay,
            splashTiming.landscapeDuration,
          ),
        );
    return {
      opacity: 0.7 * p,
      transform: [{ translateY: landscapeTravel.get() * (1 - p) }],
    };
  });
  const mountainsStyle = usePlaneMotion(
    elapsed,
    wave,
    splashTiming.mountainsDelay,
    splashTiming.mountainsDuration,
    dimensions.mountains,
  );
  const hillsStyle = usePlaneMotion(
    elapsed,
    wave,
    splashTiming.hillsDelay,
    splashTiming.hillsDuration,
    dimensions.hills,
  );
  const seaStyle = usePlaneMotion(
    elapsed,
    wave,
    splashTiming.seaDelay,
    splashTiming.seaDuration,
    dimensions.sea,
  );
  const wavesStyle = usePlaneMotion(
    elapsed,
    wave,
    splashTiming.seaDelay,
    splashTiming.seaDuration,
    dimensions.sea,
    true,
  );

  return (
    <Animated.View
      ref={stage}
      collapsable={false}
      accessibilityViewIsModal
      testID="launch-splash"
      onLayout={() => {
        layoutReady.current = true;
        maybeStart();
      }}
      style={[StyleSheet.absoluteFill, styles.stage]}
    >
      <StatusBar style="light" />
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.scene, sceneStyle]}
      >
        {!reduceMotion && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[styles.landscape, sceneEntrance]}
            >
              <SplashImage
                name="mountains"
                onReady={imageReady}
                style={mountainsStyle}
                cover
              />
              <SplashImage
                name="hills"
                onReady={imageReady}
                style={hillsStyle}
                cover
              />
              <SplashImage
                name="sea"
                onReady={imageReady}
                style={seaStyle}
                cover
              />
              <SplashImage
                name="waves"
                onReady={imageReady}
                style={wavesStyle}
                cover
              />
            </Animated.View>
            <SafeAreaView style={[styles.safe, compact && styles.compact]}>
              <View style={styles.identity}>
                <Animated.View
                  ref={logoSlot}
                  collapsable={false}
                  style={styles.logoSlot}
                />
                <View style={styles.copy}>
                  <Animated.Text
                    accessibilityRole="header"
                    style={[styles.name, titleStyle]}
                  >
                    Vale, Serra e Mar
                  </Animated.Text>
                  <Animated.Text style={[styles.tagline, sloganStyle]}>
                    Seu guia de lugares e experiências
                  </Animated.Text>
                </View>
                <View pointerEvents="none" aria-hidden style={styles.dots}>
                  {[0, 1, 2].map((index) => (
                    <LoadingDot
                      key={index}
                      index={index}
                      elapsed={elapsed}
                      ready={ready}
                    />
                  ))}
                </View>
              </View>
            </SafeAreaView>
          </>
        )}
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[styles.logo, logoStyle]}
        testID="launch-mark"
      >
        {!reduceMotion && <Animated.View style={[styles.glow, glowStyle]} />}
        <SplashImage
          name="logo"
          onReady={imageReady}
          style={originalLogoStyle}
        />
        {!reduceMotion && (
          <>
            <SplashImage name="sun" onReady={imageReady} style={sunStyle} />
            <SplashImage
              name="logoBase"
              onReady={imageReady}
              style={logoBaseStyle}
            />
            <SplashImage
              name="headerMark"
              onReady={imageReady}
              style={[styles.headerMark, headerImageStyle]}
            />
          </>
        )}
      </Animated.View>
    </Animated.View>
  );
}

type SharedNumber = SplashHandoff["exit"];

function useTextMotion(elapsed: SharedNumber, delay: number, reduced: boolean) {
  return useAnimatedStyle(() => {
    const p = reduced
      ? 1
      : cubicOut(span(elapsed.get(), delay, splashTiming.textDuration));
    return {
      opacity: p,
      transform: [{ translateY: dimensions.textLift * (1 - p) }],
    };
  });
}

function usePlaneMotion(
  elapsed: SharedNumber,
  wave: SharedNumber,
  delay: number,
  duration: number,
  distance: number,
  movesWaves = false,
) {
  return useAnimatedStyle(() => {
    const p = cubicOut(span(elapsed.get(), delay, duration));
    return {
      opacity: movesWaves ? 0.48 * wave.get() : 1,
      transform: [
        { translateY: distance * (1 - p) },
        { translateX: movesWaves ? dimensions.waves * wave.get() : 0 },
      ],
    };
  });
}

function SplashImage({
  name,
  onReady,
  style,
  cover = false,
}: {
  name: ArtName;
  onReady: (name: ArtName) => void;
  style: React.ComponentProps<typeof Animated.View>["style"];
  cover?: boolean;
}) {
  return (
    <Animated.View pointerEvents="none" style={[styles.artFrame, style]}>
      <Image
        accessible={false}
        source={art[name]}
        onLoadEnd={() => onReady(name)}
        resizeMode={cover ? "cover" : "contain"}
        resizeMethod="resize"
        fadeDuration={0}
        style={styles.image}
      />
    </Animated.View>
  );
}

function LoadingDot({
  index,
  elapsed,
  ready,
}: {
  index: number;
  elapsed: SharedNumber;
  ready: SplashHandoff["ready"];
}) {
  const motion = useAnimatedStyle(() => {
    const time = elapsed.get() - splashTiming.idleDelay;
    if (time < 0 || ready.get()) return { opacity: 0 };
    const pulse = (1 + Math.sin(time / 116 - index * 1.8)) / 2;
    return {
      opacity: 0.32 + pulse * 0.68,
      transform: [{ translateY: -2 * pulse }],
    };
  });
  return (
    <Animated.View
      style={[styles.dot, index === 1 && styles.blueDot, motion]}
    />
  );
}

const styles = StyleSheet.create({
  stage: {
    overflow: "hidden",
    zIndex: 10,
    elevation: 10,
  },
  scene: { backgroundColor: splash.backgroundColor },
  safe: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 56,
  },
  compact: { paddingHorizontal: 16, paddingBottom: 42 },
  landscape: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: `${dimensions.landscapeRatio * 100}%`,
    borderTopLeftRadius: 72,
    borderTopRightRadius: 72,
    overflow: "hidden",
  },
  identity: { alignItems: "center", gap: 18, width: "100%" },
  logoSlot: { width: dimensions.mark, height: dimensions.mark },
  logo: {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: dimensions.mark,
    height: dimensions.mark,
    marginLeft: -dimensions.mark / 2,
    marginTop: -dimensions.mark / 2,
  },
  artFrame: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  image: { width: "100%", height: "100%" },
  headerMark: {
    borderRadius: (headerMarkRadius * dimensions.mark) / headerMarkSize,
  },
  glow: {
    position: "absolute",
    left: "60%",
    top: "19%",
    width: "26%",
    height: "26%",
    borderRadius: dimensions.mark / 2,
    backgroundColor: "#FFC107",
    boxShadow: "0px 0px 14px 7px #FFC107",
  },
  copy: { gap: 6, alignItems: "center" },
  name: {
    color: "#FFFFFF",
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    textAlign: "center",
  },
  tagline: {
    color: "#FFFFFF",
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  dots: {
    position: "absolute",
    top: "100%",
    marginTop: 19,
    flexDirection: "row",
    gap: 7,
  },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#8BE31E" },
  blueDot: { backgroundColor: "#00B4FF" },
});
