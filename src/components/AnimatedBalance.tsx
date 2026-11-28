import { useEffect, useState } from 'react';
import { animate, useMotionValue } from 'motion/react';
import { formatGhs } from '../types';

interface AnimatedBalanceProps {
  pesewas: number;
  hidden?: boolean;
  maskedText?: string;
  className?: string;
}

export function AnimatedBalance({
  pesewas,
  hidden = false,
  maskedText = '₵ ••••••',
  className = '',
}: AnimatedBalanceProps) {
  const motionValue = useMotionValue(0);
  const [displayPesewas, setDisplayPesewas] = useState<number>(hidden ? 0 : pesewas);

  useEffect(() => {
    if (hidden) {
      motionValue.set(0);
      return;
    }

    const controls = animate(motionValue, pesewas, {
      duration: 0.85,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        setDisplayPesewas(Math.round(latest));
      },
      onComplete: () => {
        setDisplayPesewas(pesewas);
      },
    });

    return () => {
      controls.stop();
    };
  }, [pesewas, hidden, motionValue]);

  return (
    <span className={className}>
      {hidden ? maskedText : formatGhs(displayPesewas)}
    </span>
  );
}
