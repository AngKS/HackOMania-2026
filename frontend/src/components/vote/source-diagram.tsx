"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

const MAIN = { cx: 177, cy: 60, r: 40 };
const SRC2 = { cx: 75, cy: 165, r: 40 };
const SRC3 = { cx: 279, cy: 165, r: 40 };
const VOTE = { cx: 177, cy: 257, r: 32 };

export function SourceDiagram() {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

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

      gsap.set(".src-node", { scale: 0, opacity: 0, transformOrigin: "center" });
      gsap.set(".node-label", { opacity: 0 });
      gsap.set(".vote-node", { scale: 0, opacity: 0, transformOrigin: "center" });

      const tl = gsap.timeline({ defaults: { ease: "back.out(1.7)" } });

      tl.to(".src-main", { scale: 1, opacity: 1, duration: 0.65 })
        .to(".src-2", { scale: 1, opacity: 1, duration: 0.5 }, "-=0.15")
        .to(".src-3", { scale: 1, opacity: 1, duration: 0.5 }, "-=0.15")
        .to(
          paths,
          {
            strokeDashoffset: 0,
            duration: 0.7,
            stagger: 0.12,
            ease: "power2.inOut",
          },
          "-=0.35"
        )
        .to(
          ".node-label",
          { opacity: 1, duration: 0.35, stagger: 0.06, ease: "power2.out" },
          "-=0.3"
        )
        .to(
          ".vote-node",
          { scale: 1, opacity: 1, duration: 0.8, ease: "elastic.out(1, 0.5)" },
          "-=0.1"
        );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full rounded-2xl bg-white border border-[#E7E5E4] p-4 shadow-[0_4px_16px_rgba(41,37,36,0.03)]"
    >
      <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E] mb-2">
        SOURCE NETWORK
      </p>
      <svg viewBox="0 0 354 300" className="w-full h-auto">
        <defs>
          <linearGradient id="voteGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C2724A" />
            <stop offset="100%" stopColor="#B8935A" />
          </linearGradient>
        </defs>

        {/* Connection lines */}
        <path
          className="conn-path"
          d={`M ${MAIN.cx},${MAIN.cy} L ${SRC2.cx},${SRC2.cy}`}
          stroke="#D6D3D1"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          className="conn-path"
          d={`M ${MAIN.cx},${MAIN.cy} L ${SRC3.cx},${SRC3.cy}`}
          stroke="#D6D3D1"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          className="conn-path"
          d={`M ${SRC2.cx},${SRC2.cy} L ${SRC3.cx},${SRC3.cy}`}
          stroke="#D6D3D1"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />

        {/* Main source */}
        <g className="src-node src-main">
          <circle
            cx={MAIN.cx}
            cy={MAIN.cy}
            r={MAIN.r}
            fill="#F1F1F1"
            stroke="#C2724A"
            strokeWidth="3"
            filter="url(#mainShadow)"
          />
        </g>
        <text
          className="node-label"
          x={MAIN.cx}
          y={MAIN.cy - 4}
          textAnchor="middle"
          fill="#292524"
          fontSize="11"
          fontWeight="600"
        >
          Main
        </text>
        <text
          className="node-label"
          x={MAIN.cx}
          y={MAIN.cy + 10}
          textAnchor="middle"
          fill="#292524"
          fontSize="11"
          fontWeight="600"
        >
          Source
        </text>

        {/* Source 2 */}
        <g className="src-node src-2">
          <circle
            cx={SRC2.cx}
            cy={SRC2.cy}
            r={SRC2.r}
            fill="#F1F1F1"
            stroke="#D6D3D1"
            strokeWidth="2"
          />
        </g>
        <text
          className="node-label"
          x={SRC2.cx}
          y={SRC2.cy + 4}
          textAnchor="middle"
          fill="#78716C"
          fontSize="11"
          fontWeight="600"
        >
          Source 2
        </text>

        {/* Source 3 */}
        <g className="src-node src-3">
          <circle
            cx={SRC3.cx}
            cy={SRC3.cy}
            r={SRC3.r}
            fill="#F1F1F1"
            stroke="#D6D3D1"
            strokeWidth="2"
          />
        </g>
        <text
          className="node-label"
          x={SRC3.cx}
          y={SRC3.cy + 4}
          textAnchor="middle"
          fill="#78716C"
          fontSize="11"
          fontWeight="600"
        >
          Source 3
        </text>

        {/* Vote circle */}
        <g className="vote-node">
          <circle
            cx={VOTE.cx}
            cy={VOTE.cy}
            r={VOTE.r}
            fill="url(#voteGrad)"
          />
          <text
            x={VOTE.cx}
            y={VOTE.cy + 4}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
            letterSpacing="1"
          >
            VOTE
          </text>
        </g>
      </svg>
    </div>
  );
}
