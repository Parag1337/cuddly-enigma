import { useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useEffect, useState } from "react";

import { cn } from "../../utils/cn";
import { formatEthNumber } from "../../utils/format";

interface AnimatedNumberProps {
  value: number;
  format?: (value: number) => string;
  className?: string;
  ariaLabel?: string;
}

export function AnimatedNumber({
  value,
  format = (current) => formatEthNumber(current),
  className,
  ariaLabel,
}: AnimatedNumberProps) {
  const reduceMotion = useReducedMotion();
  const motionValue = useMotionValue(value);
  const spring = useSpring(motionValue, {
    stiffness: 110,
    damping: 22,
    mass: 0.6,
  });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reduceMotion) {
      setDisplay(value);
      motionValue.set(value);
      return;
    }
    motionValue.set(value);
  }, [value, motionValue, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    const unsubscribe = spring.on("change", (latest) => setDisplay(latest));
    return unsubscribe;
  }, [spring, reduceMotion]);

  return (
    <span
      className={cn("tabular-nums", className)}
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      {format(reduceMotion ? value : display)}
    </span>
  );
}
