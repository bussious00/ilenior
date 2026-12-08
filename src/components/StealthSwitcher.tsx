import React from 'react';
import { motion } from 'motion/react';

interface StealthSwitcherProps {
  onTrigger: () => void;
}

export const StealthSwitcher: React.FC<StealthSwitcherProps> = ({ onTrigger }) => {
  return (
    <motion.button
      type="button"
      onClick={onTrigger}
      tabIndex={-1}
      aria-label="Studio mode"
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.94 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      style={{ backgroundColor: '#FFF2F2' }}
      className="stealth-switch-pos fixed bottom-3 left-3 z-50 h-7 w-7 cursor-default rounded-[6px] border border-[#F4DCE4]/40 p-0 outline-none focus:outline-none"
    />
  );
};
