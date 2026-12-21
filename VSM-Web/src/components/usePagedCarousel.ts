import { useIsFocused } from "@react-navigation/native";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  Platform,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type ScrollViewProps,
  type ViewStyle,
} from "react-native";
import { useReducedMotion } from "./Motion";

type CarouselOptions = {
  interval?: number;
  loop?: boolean;
  initialIndex?: number;
  sideInset?: number;
};

export function usePagedCarousel(
  count: number,
  contentKey: string,
  {
    interval,
    loop = false,
    initialIndex = 0,
    sideInset = 0,
  }: CarouselOptions = {},
) {
  const offset = loop && count > 1 ? 1 : 0;
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const track = useRef<ComponentRef<typeof ScrollView>>(null);
  const [viewport, setViewport] = useState(0);
  const inset = Math.min(sideInset, Math.max(0, (viewport - 180) / 2));
  const width = viewport - 2 * inset;
  const end = Math.max(0, count - 1);
  const first = Math.max(0, Math.min(initialIndex, end));
  const [index, setIndex] = useState(first);
  const [touching, touch] = useState(false);
  const [dragging, setDragging] = useState(false);
  const current = Math.max(0, Math.min(index, end));

  useEffect(() => {
    setIndex(first);
    touch(false);
    setDragging(false);
    track.current?.scrollTo({ x: (first + offset) * width, animated: false });
  }, [contentKey, first, width, offset]);

  const goTo = useCallback(
    (next: number) => {
      if (!width || next < 0 || next >= count || next === current) return;
      const wrap = offset && current === end && next === 0 && !reducedMotion;
      const back =
        offset && current === 0 && next === end && count > 2 && !reducedMotion;
      track.current?.scrollTo({
        x: (wrap ? count + 1 : back ? 0 : next + offset) * width,
        animated:
          !reducedMotion &&
          (!!wrap || !!back || Math.abs(next - current) === 1),
      });
      setIndex(next);
    },
    [count, current, reducedMotion, width, offset, end],
  );

  useEffect(() => {
    if (
      !interval ||
      !focused ||
      reducedMotion ||
      dragging ||
      touching ||
      count < 2 ||
      !width
    )
      return;
    const timer = setTimeout(() => goTo((current + 1) % count), interval);
    return () => clearTimeout(timer);
  }, [
    contentKey,
    count,
    current,
    dragging,
    touching,
    focused,
    goTo,
    interval,
    reducedMotion,
    width,
  ]);

  function sync(x: number, settle: boolean) {
    if (!width || !count) return;
    const page = Math.round(x / width);
    if (!offset) {
      setIndex(Math.max(0, Math.min(end, page)));
      return;
    }
    const logical = (page - 1 + count) % count;
    setIndex(logical);
    // Rebase on the identical real slide only when the edge copy fills the viewport.
    if (
      settle &&
      (page === 0 || page === count + 1) &&
      Math.abs(x - page * width) < 1
    ) {
      track.current?.scrollTo({ x: (logical + 1) * width, animated: false });
    }
  }

  // RN Web snaps the wrapped children using CSS. The inset keeps each card centered.
  const pagination: ScrollViewProps = inset
    ? {
        contentContainerStyle: { paddingHorizontal: inset },
        ...(Platform.OS === "web"
          ? {
              pagingEnabled: true,
              style: { scrollPaddingInline: `${inset}px` } as ViewStyle,
            }
          : {
              snapToInterval: width,
              decelerationRate: "fast",
              disableIntervalMomentum: true,
              overScrollMode: "never",
            }),
      }
    : { pagingEnabled: true };

  return {
    current,
    width,
    goTo,
    onLayout: ({ nativeEvent }: LayoutChangeEvent) =>
      setViewport(nativeEvent.layout.width),
    scrollProps: {
      ref: track,
      horizontal: true,
      ...pagination,
      bounces: false,
      showsHorizontalScrollIndicator: false,
      scrollEventThrottle: 32,
      onScrollBeginDrag: () => setDragging(true),
      onScrollEndDrag: (event?: NativeSyntheticEvent<NativeScrollEvent>) => {
        setDragging(false);
        touch(false);
        if (offset && event) sync(event.nativeEvent.contentOffset.x, true);
      },
      ...(offset
        ? {
            contentOffset: { x: width, y: 0 },
            onTouchStart: () => touch(true),
            onTouchEnd: () => touch(false),
            onTouchCancel: () => touch(false),
            onMomentumScrollEnd: ({
              nativeEvent,
            }: NativeSyntheticEvent<NativeScrollEvent>) =>
              sync(nativeEvent.contentOffset.x, true),
          }
        : {}),
      onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        sync(nativeEvent.contentOffset.x, !dragging);
      },
    },
  };
}
