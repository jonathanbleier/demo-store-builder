"use client";

import { useState } from "react";
import { motion } from "framer-motion";

interface ComponentRowProps {
  title: string;
  subtitle: string;
  iconBg: string;
  onAdd: () => void;
}

const CUBE_SIZE: Record<1 | 2 | 3 | 4, number> = { 1: 20, 2: 14, 3: 10, 4: 7 };

function IconGrid({ bg, count }: { bg: string; count: 1 | 2 | 3 | 4 }) {
  const sz = CUBE_SIZE[count];
  return (
    <div
      className="flex h-[39px] w-[40px] shrink-0 items-center justify-center rounded-lg"
      style={{ backgroundColor: bg }}
    >
      <div className="flex items-center gap-[2px]">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="rounded-[2px] bg-white" style={{ width: sz, height: sz }} />
        ))}
      </div>
    </div>
  );
}

export default function ComponentRow({ title, subtitle, iconBg, count = 1, onAdd }: ComponentRowProps & { count?: 1 | 2 | 3 | 4 }) {
  const [hovered, setHovered] = useState(false);

  return (
    <motion.div
      className="flex items-center gap-3 px-4 py-2 cursor-pointer"
      animate={{ backgroundColor: hovered ? "#f5f5ff" : "#ffffff" }}
      transition={{ duration: 0.13 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onAdd}
    >
      <IconGrid bg={iconBg} count={count} />

      <div className="flex flex-1 flex-col gap-0.5">
        <p className="text-[14px] font-medium leading-none text-[#1e1b4b]">{title}</p>
        <p className="text-[12px] leading-none text-[#7B7B7B]">{subtitle}</p>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onAdd();
        }}
        className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg bg-[#4338ca] text-white transition-opacity hover:opacity-80"
        aria-label={`Add ${title}`}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M6 2v8M2 6h8" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </motion.div>
  );
}
