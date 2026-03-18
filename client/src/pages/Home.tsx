import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  ArrowLeftRight,
  Copy,
  Check,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

// ─── Example translations ────────────────────────────────────────────────────
const EXAMPLES = [
  {
    normal: "I got a new job.",
    linkedin:
      "I'm beyond humbled and grateful to announce that I'm embarking on an incredible new chapter in my professional journey. 🚀\n\nThree years ago, I was just a person with a dream.\n\nToday, I'm proud to share that I've accepted a new role.\n\nThe road wasn't easy.\nThere were setbacks.\nThere were doubts.\nBut I kept going.\n\nLesson: Never stop believing in yourself. 💡\n\nTag someone who needs to hear this today! 👇\n\n#NewBeginnings #Grateful #Journey #Growth #Blessed",
  },
  {
    normal: "I went to the store.",
    linkedin:
      "I never thought a trip to the store would teach me so much about life. 🙌\n\nYesterday, I did something radical.\n\nI went to the store.\n\nAnd as I walked those aisles, I realized: every product on that shelf represents someone's hustle, someone's dream, someone's 3 AM grind.\n\nHere's what the store taught me about success:\n1. Know what you need before you go in\n2. Stay focused — distractions are everywhere\n3. Always check the expiration date (on opportunities too)\n\nThe biggest lesson? Show up. Every single day. 💪\n\nRepost if this resonated with you! 🔥\n\n#Mindset #Leadership #GrowthMindset #LinkedInFamily",
  },
  {
    normal: "I failed at something.",
    linkedin:
      "Unpopular opinion: Failure is the best thing that ever happened to me. 🔥\n\nI failed.\n\nCompletely.\n\nAnd it was the greatest gift I ever received.\n\nBecause in that moment of failure, I discovered something about myself that success could never have taught me.\n\nI discovered resilience.\nI discovered grit.\nI discovered that I was capable of more than I ever imagined.\n\nFailure isn't the opposite of success.\nIt's part of the journey. 🚀\n\nWhat's a failure that changed your life? Drop it in the comments. 👇\n\n#Resilience #Failure #GrowthMindset #Entrepreneurship #Hustle",
  },
];

// ─── LinkedIn Logo SVG ────────────────────────────────────────────────────────
function LinkedInLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

// ─── Example Card ─────────────────────────────────────────────────────────────
function ExampleCard({
  normal,
  linkedin,
}: {
  normal: string;
  linkedin: string;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      <div className="p-5">
        <div className="flex items-start gap-3 mb-4">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-secondary text-secondary-foreground border border-border">
            Normal
          </span>
          <p className="text-foreground text-sm leading-relaxed">{normal}</p>
        </div>
        <div className="border-t border-border pt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary text-primary-foreground">
              LinkedIn Speak
            </span>
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 text-xs"
            >
              {expanded ? (
                <>
                  Show less <ChevronUp className="w-3 h-3" />
                </>
              ) : (
                <>
                  Show full post <ChevronDown className="w-3 h-3" />
                </>
              )}
            </button>
          </div>
          <p
            className={`text-foreground text-sm leading-relaxed whitespace-pre-line ${
              !expanded ? "line-clamp-3" : ""
            }`}
          >
            {linkedin}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Home() {
  const [normalText, setNormalText] = useState("");
  const [linkedinText, setLinkedinText] = useState("");
  const [copiedNormal, setCopiedNormal] = useState(false);
  const [copiedLinkedIn, setCopiedLinkedIn] = useState(false);

  const toLinkedIn = trpc.translate.toLinkedIn.useMutation({
    onSuccess: (data) => {
      setLinkedinText(data.result);
    },
    onError: (err) => {
      toast.error("Translation failed. Please try again.");
      console.error(err);
    },
  });

  const fromLinkedIn = trpc.translate.fromLinkedIn.useMutation({
    onSuccess: (data) => {
      setNormalText(data.result);
    },
    onError: (err) => {
      toast.error("Translation failed. Please try again.");
      console.error(err);
    },
  });

  const handleToLinkedIn = () => {
    if (!normalText.trim()) {
      toast.error("Please enter some text to translate.");
      return;
    }
    toLinkedIn.mutate({ text: normalText.trim() });
  };

  const handleFromLinkedIn = () => {
    if (!linkedinText.trim()) {
      toast.error("Please enter some LinkedIn text to decode.");
      return;
    }
    fromLinkedIn.mutate({ text: linkedinText.trim() });
  };

  const copyToClipboard = async (
    text: string,
    type: "normal" | "linkedin"
  ) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (type === "normal") {
        setCopiedNormal(true);
        setTimeout(() => setCopiedNormal(false), 2000);
      } else {
        setCopiedLinkedIn(true);
        setTimeout(() => setCopiedLinkedIn(false), 2000);
      }
      toast.success("Copied to clipboard!");
    } catch {
      toast.error("Failed to copy. Please try manually.");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ── */}
      <header className="bg-white border-b border-border sticky top-0 z-10 shadow-sm">
        <div className="container">
          <div className="flex items-center h-14 gap-2">
            <LinkedInLogo className="w-7 h-7 text-primary" />
            <span className="font-bold text-lg text-foreground tracking-tight">
              LinkedIn<span className="text-primary">Translator</span>
            </span>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="bg-white border-b border-border py-12 md:py-16">
        <div className="container text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-accent text-accent-foreground text-xs font-semibold px-3 py-1.5 rounded-full mb-5">
            <Sparkles className="w-3.5 h-3.5" />
            AI-Powered Translation
          </div>
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground leading-tight mb-4">
            Speak fluent{" "}
            <span className="text-primary">LinkedIn</span>
          </h1>
          <p className="text-muted-foreground text-base md:text-lg leading-relaxed">
            Transform your plain, honest thoughts into{" "}
            <em>synergistic, value-driven</em> LinkedIn content — or decode
            corporate buzzword soup back into plain English.
          </p>
        </div>
      </section>

      {/* ── Translator ── */}
      <section className="py-10 md:py-14">
        <div className="container max-w-5xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Normal Text Panel */}
            <div className="bg-card border border-border rounded-xl shadow-sm flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-secondary/40">
                <span className="font-semibold text-sm text-foreground">
                  Normal Text
                </span>
                <button
                  onClick={() => copyToClipboard(normalText, "normal")}
                  disabled={!normalText}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Copy to clipboard"
                >
                  {copiedNormal ? (
                    <Check className="w-3.5 h-3.5 text-green-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedNormal ? "Copied!" : "Copy"}
                </button>
              </div>
              <Textarea
                value={normalText}
                onChange={(e) => setNormalText(e.target.value)}
                placeholder="Type or paste your normal, honest text here…&#10;&#10;e.g. &quot;I got a new job.&quot;"
                className="flex-1 min-h-[220px] resize-none border-0 rounded-none focus-visible:ring-0 focus-visible:ring-offset-0 text-sm leading-relaxed p-4 bg-card"
              />
              <div className="px-4 py-3 border-t border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {normalText.length} / 5000
                </span>
                <Button
                  onClick={handleToLinkedIn}
                  disabled={toLinkedIn.isPending || !normalText.trim()}
                  size="sm"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2"
                >
                  {toLinkedIn.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  )}
                  Translate to LinkedIn
                </Button>
              </div>
            </div>

            {/* LinkedIn Speak Panel */}
            <div className="bg-card border border-border rounded-xl shadow-sm flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-accent/30">
                <div className="flex items-center gap-2">
                  <LinkedInLogo className="w-4 h-4 text-primary" />
                  <span className="font-semibold text-sm text-foreground">
                    LinkedIn Speak
                  </span>
                </div>
                <button
                  onClick={() => copyToClipboard(linkedinText, "linkedin")}
                  disabled={!linkedinText}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Copy to clipboard"
                >
                  {copiedLinkedIn ? (
                    <Check className="w-3.5 h-3.5 text-green-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedLinkedIn ? "Copied!" : "Copy"}
                </button>
              </div>
              <Textarea
                value={linkedinText}
                onChange={(e) => setLinkedinText(e.target.value)}
                placeholder="LinkedIn-speak will appear here after translation…&#10;&#10;Or paste a LinkedIn post here to decode it back to plain English."
                className="flex-1 min-h-[220px] resize-none border-0 rounded-none focus-visible:ring-0 focus-visible:ring-offset-0 text-sm leading-relaxed p-4 bg-card"
              />
              <div className="px-4 py-3 border-t border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {linkedinText.length} / 5000
                </span>
                <Button
                  onClick={handleFromLinkedIn}
                  disabled={fromLinkedIn.isPending || !linkedinText.trim()}
                  size="sm"
                  variant="outline"
                  className="border-primary text-primary hover:bg-accent font-semibold gap-2"
                >
                  {fromLinkedIn.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  )}
                  Decode to Normal
                </Button>
              </div>
            </div>
          </div>

          {/* Mobile swap hint */}
          <p className="text-center text-xs text-muted-foreground mt-4">
            Translate normal text → LinkedIn Speak, or paste a LinkedIn post and decode it back to plain English.
          </p>
        </div>
      </section>

      {/* ── Examples ── */}
      <section className="py-10 md:py-14 bg-white border-t border-border">
        <div className="container max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
              See it in action
            </h2>
            <p className="text-muted-foreground text-sm md:text-base">
              Real examples of normal text transformed into LinkedIn-speak.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {EXAMPLES.map((ex, i) => (
              <ExampleCard key={i} normal={ex.normal} linkedin={ex.linkedin} />
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="py-10 md:py-14 bg-background border-t border-border">
        <div className="container max-w-3xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            How it works
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              {
                step: "1",
                title: "Type your text",
                desc: "Enter any plain, honest thought in the Normal Text box.",
              },
              {
                step: "2",
                title: "Click Translate",
                desc: "Our AI transforms it into peak LinkedIn-speak — complete with buzzwords, emojis, and hashtags.",
              },
              {
                step: "3",
                title: "Copy & post",
                desc: "Copy the result and paste it directly into LinkedIn. Watch the engagement roll in. 🚀",
              },
            ].map(({ step, title, desc }) => (
              <div
                key={step}
                className="flex flex-col items-center gap-3 p-5 bg-card border border-border rounded-xl"
              >
                <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground font-bold text-lg flex items-center justify-center">
                  {step}
                </div>
                <h3 className="font-semibold text-foreground">{title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-white border-t border-border py-6">
        <div className="container text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <LinkedInLogo className="w-5 h-5 text-primary" />
            <span className="font-semibold text-sm text-foreground">
              LinkedInTranslator.com
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Not affiliated with LinkedIn. Built for laughs and productivity.
          </p>
        </div>
      </footer>
    </div>
  );
}
