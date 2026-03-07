import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#08080c] relative">
      {/* Background accent */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,_rgba(0,212,170,0.04)_0%,_transparent_60%)]" />

      <div className="relative z-10 max-w-lg mx-auto px-5 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-[#e8e8f0] tracking-tight">
            TruthStake
          </h1>
          <p className="text-xs text-[#55556a] mt-1">
            Stake your credibility. Discover the truth.
          </p>
        </div>

        {/* Active round card — links to vote */}
        <Link href="/vote" className="block group">
          <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-5 mb-4 hover:border-[#2a2a3c] transition-colors">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-[#00d4aa] animate-pulse" />
              <span className="text-[10px] text-[#00d4aa] font-medium uppercase tracking-wider">
                Live Round
              </span>
            </div>
            <h2 className="text-base font-semibold text-[#e8e8f0] leading-snug mb-2 group-hover:text-white transition-colors">
              New AI Regulation Framework Expected to Reshape Silicon Valley
              Operations
            </h2>
            <div className="flex items-center gap-3 text-[10px] text-[#55556a]">
              <span className="px-2 py-0.5 rounded-full bg-[#0a0a0f] border border-[#1e1e2e]">
                4,520 credits staked
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#0a0a0f] border border-[#1e1e2e]">
                2h remaining
              </span>
            </div>
            {/* Odds bar */}
            <div className="mt-3">
              <div className="flex justify-between text-[10px] mb-1">
                <span className="text-[#00d4aa]">Credible 62%</span>
                <span className="text-[#ff4757]">Not Credible 38%</span>
              </div>
              <div className="w-full h-1.5 bg-[#1a1a24] rounded-full overflow-hidden flex">
                <div className="h-full bg-[#00d4aa]" style={{ width: "62%" }} />
                <div
                  className="h-full bg-[#ff4757]"
                  style={{ width: "38%" }}
                />
              </div>
            </div>
          </div>
        </Link>

        {/* Placeholder for teammate's FYP feed */}
        <div className="text-center py-12">
          <p className="text-sm text-[#44445a]">
            More rounds and topics coming soon
          </p>
          <p className="text-[10px] text-[#33334a] mt-1">
            (FYP feed, Topics, and Articles will go here)
          </p>
        </div>
      </div>
    </div>
  );
}
