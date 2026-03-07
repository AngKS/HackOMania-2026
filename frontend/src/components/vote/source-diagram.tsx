"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

interface DiagramNode {
  id: string;
  label: string;
  sub: string;
  cx: number;
  cy: number;
  r: number;
  color: string;
}

const SOURCES: DiagramNode[] = [
  { id: "main", label: "Main Source", sub: "Hidden Publisher", cx: 200, cy: 105, r: 52, color: "#00d4aa" },
  { id: "src2", label: "Source 2", sub: "TechInsider Pro", cx: 80, cy: 270, r: 44, color: "#818cf8" },
  { id: "src3", label: "Source 3", sub: "FinanceToday", cx: 320, cy: 270, r: 44, color: "#a78bfa" },
];

const VOTE_NODE: DiagramNode = {
  id: "vote",
  label: "Vote",
  sub: "Cast your stake",
  cx: 200,
  cy: 400,
  r: 48,
  color: "#f59e0b",
};

const CONNECTIONS: [string, string][] = [
  ["main", "src2"],
  ["main", "src3"],
  ["src2", "src3"],
];

interface Props {
  selectedSource: string | null;
  onSelectSource: (id: string) => void;
  onVoteClick: () => void;
}

export function SourceDiagram({ selectedSource, onSelectSource, onVoteClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  const nodeMap = Object.fromEntries(
    [...SOURCES, VOTE_NODE].map((n) => [n.id, n])
  );

  useEffect(() => {
    if (!containerRef.current || hasAnimated.current) return;
    hasAnimated.current = true;

    const ctx = gsap.context(() => {
      const paths =
        containerRef.current!.querySelectorAll<SVGPathElement>(".conn-path");
      paths.forEach((path) => {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
      });

      SOURCES.forEach((node) => {
        gsap.set(`[data-id="${node.id}"]`, {
          scale: 0,
          opacity: 0,
          svgOrigin: `${node.cx} ${node.cy}`,
        });
      });
      gsap.set(".node-label", { opacity: 0 });
      gsap.set('[data-id="vote"]', {
        scale: 0,
        opacity: 0,
        svgOrigin: `${VOTE_NODE.cx} ${VOTE_NODE.cy}`,
      });

      const tl = gsap.timeline({ defaults: { ease: "back.out(1.7)" } });

      tl.to('[data-id="main"]', { scale: 1, opacity: 1, duration: 0.65 })
        .to('[data-id="src2"]', { scale: 1, opacity: 1, duration: 0.5 }, "-=0.15")
        .to('[data-id="src3"]', { scale: 1, opacity: 1, duration: 0.5 }, "-=0.15")
        .to(paths, {
          strokeDashoffset: 0,
          duration: 0.7,
          stagger: 0.12,
          ease: "power2.inOut",
        }, "-=0.35")
        .to(".node-label", {
          opacity: 1,
          duration: 0.35,
          stagger: 0.06,
          ease: "power2.out",
        }, "-=0.3")
        .to('[data-id="vote"]', {
          scale: 1,
          opacity: 1,
          duration: 0.8,
          ease: "elastic.out(1, 0.5)",
        }, "-=0.1");
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="relative w-full max-w-[420px] mx-auto">
      <svg
        viewBox="0 0 400 460"
        className="w-full h-auto"
        style={{ filter: "drop-shadow(0 0 60px rgba(0,0,0,0.4))" }}
      >
        <defs>
          {[...SOURCES, VOTE_NODE].map((node) => (
            <radialGradient
              key={`g-${node.id}`}
              id={`grad-${node.id}`}
              cx="35%"
              cy="35%"
              r="65%"
            >
              <stop offset="0%" stopColor={node.color} stopOpacity="0.3" />
              <stop offset="100%" stopColor={node.color} stopOpacity="0.06" />
            </radialGradient>
          ))}
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle dot grid */}
        <pattern id="dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="12" cy="12" r="0.6" fill="#ffffff" opacity="0.04" />
        </pattern>
        <rect width="400" height="460" fill="url(#dots)" />

        {/* Connection lines (background) */}
        {CONNECTIONS.map(([fromId, toId], i) => {
          const from = nodeMap[fromId];
          const to = nodeMap[toId];
          return (
            <path
              key={`line-${i}`}
              className="conn-path"
              d={`M ${from.cx},${from.cy} L ${to.cx},${to.cy}`}
              stroke="#1e1e2e"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          );
        })}

        {/* Connection lines (glow overlay) */}
        {CONNECTIONS.map(([fromId, toId], i) => {
          const from = nodeMap[fromId];
          const to = nodeMap[toId];
          return (
            <path
              key={`glow-line-${i}`}
              className="conn-path"
              d={`M ${from.cx},${from.cy} L ${to.cx},${to.cy}`}
              stroke={from.color}
              strokeWidth="1"
              fill="none"
              strokeLinecap="round"
              opacity="0.25"
            />
          );
        })}

        {/* Source nodes */}
        {SOURCES.map((node) => {
          const isSelected = selectedSource === node.id;
          const isDimmed = selectedSource !== null && !isSelected;
          return (
            <g
              key={node.id}
              data-id={node.id}
              className="cursor-pointer"
              onClick={() => onSelectSource(node.id)}
            >
              {/* Selection pulse ring */}
              {isSelected && (
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r={node.r + 10}
                  fill="none"
                  stroke={node.color}
                  strokeWidth="1.5"
                  opacity="0.5"
                  filter="url(#glow)"
                >
                  <animate
                    attributeName="r"
                    values={`${node.r + 8};${node.r + 16};${node.r + 8}`}
                    dur="2.5s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.5;0.15;0.5"
                    dur="2.5s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}

              {/* Circle fill */}
              <circle
                cx={node.cx}
                cy={node.cy}
                r={node.r}
                fill={`url(#grad-${node.id})`}
                stroke={node.color}
                strokeWidth={isSelected ? 2.5 : 1.2}
                opacity={isDimmed ? 0.35 : 1}
                className="transition-all duration-300"
              />

              {/* Labels */}
              <text
                className="node-label pointer-events-none select-none"
                x={node.cx}
                y={node.cy - 6}
                textAnchor="middle"
                fill={isDimmed ? "#55556a" : "#e8e8f0"}
                fontSize="11"
                fontWeight="600"
              >
                {node.label}
              </text>
              <text
                className="node-label pointer-events-none select-none"
                x={node.cx}
                y={node.cy + 10}
                textAnchor="middle"
                fill={isDimmed ? "#44445a" : "#8888a0"}
                fontSize="9"
              >
                {node.sub}
              </text>
            </g>
          );
        })}

        {/* Vote node (no connecting lines) */}
        <g data-id="vote" className="cursor-pointer" onClick={onVoteClick}>
          {/* Expanding pulse ring */}
          <circle
            cx={VOTE_NODE.cx}
            cy={VOTE_NODE.cy}
            r={VOTE_NODE.r}
            fill="none"
            stroke={VOTE_NODE.color}
            strokeWidth="1.5"
            opacity="0"
          >
            <animate
              attributeName="r"
              from={`${VOTE_NODE.r}`}
              to={`${VOTE_NODE.r + 28}`}
              dur="2.2s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              from="0.5"
              to="0"
              dur="2.2s"
              repeatCount="indefinite"
            />
          </circle>

          {/* Circle fill */}
          <circle
            cx={VOTE_NODE.cx}
            cy={VOTE_NODE.cy}
            r={VOTE_NODE.r}
            fill={`url(#grad-${VOTE_NODE.id})`}
            stroke={VOTE_NODE.color}
            strokeWidth="2"
          />

          {/* Labels */}
          <text
            className="node-label pointer-events-none select-none"
            x={VOTE_NODE.cx}
            y={VOTE_NODE.cy - 6}
            textAnchor="middle"
            fill="#e8e8f0"
            fontSize="14"
            fontWeight="700"
          >
            Vote
          </text>
          <text
            className="node-label pointer-events-none select-none"
            x={VOTE_NODE.cx}
            y={VOTE_NODE.cy + 12}
            textAnchor="middle"
            fill="#8888a0"
            fontSize="9"
          >
            Cast your stake
          </text>
        </g>
      </svg>
    </div>
  );
}
