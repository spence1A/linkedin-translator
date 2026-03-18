import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  ArrowLeftRight,
  Copy,
  Check,
  Sparkles,
  ChevronDown,
  ChevronUp,
  LogIn,
  Crown,
  Zap,
  BarChart2,
} from "lucide-react";

// ─── CDN image URLs ───────────────────────────────────────────────────────────
const GYM_BROS = [
  "https://d2xsxph8kpxj0f.cloudfront.net/92674841/AfJ5htZ3FqVTPedGfcTxgt/gymbro1_b86d8941.png",
  "https://d2xsxph8kpxj0f.cloudfront.net/92674841/AfJ5htZ3FqVTPedGfcTxgt/gymbro2_0864090f.png",
  "https://d2xsxph8kpxj0f.cloudfront.net/92674841/AfJ5htZ3FqVTPedGfcTxgt/gymbro3_df5951b7.png",
];

const LOADING_QUOTES = [
  "Crafting your perfect LinkedIn post… 💪",
  "Adding unnecessary vulnerability… 🥺",
  "Inserting 47 hashtags… #Blessed",
  "This is going to get SO many replies 🔥",
  "Synergizing your core competencies… 🚀",
  "Turning your mundane thought into a life lesson…",
  "Making sure you sound humbled AND inspired…",
  "Leveraging the paradigm shift… 💡",
  "Your network is about to be shook 🙌",
  "Inflating to maximum LinkedIn energy…",
  "Adding the dramatic single-line paragraphs…",
  "Calculating optimal emoji placement… ✅",
];

const DECODE_QUOTES = [
  "Removing the fluff… 🧹",
  "Translating corporate speak to English…",
  "Stripping 47 hashtags… almost done",
  "Finding the actual point of this post…",
  "Decoding the vulnerability theater…",
  "What they meant to say was…",
  "Removing the 'humbled' and 'blessed'…",
  "Cutting through the buzzword soup…",
];

type Size = "small" | "medium" | "large";

// ─── LinkedIn Logo ────────────────────────────────────────────────────────────
function LinkedInLogo({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

// ─── Loading Overlay ──────────────────────────────────────────────────────────
function LoadingOverlay({ mode }: { mode: "toLinkedIn" | "fromLinkedIn" }) {
  const [gymBro] = useState(() => GYM_BROS[Math.floor(Math.random() * GYM_BROS.length)]);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const quotes = mode === "toLinkedIn" ? LOADING_QUOTES : DECODE_QUOTES;

  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIndex((i) => (i + 1) % quotes.length);
    }, 1800);
    return () => clearInterval(interval);
  }, [quotes.length]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full mx-4 flex flex-col items-center gap-5 text-center">
        {/* Gym bro image with pulsing ring */}
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
          <img
            src={gymBro}
            alt="Your LinkedIn expert is working hard"
            className="w-32 h-32 rounded-full object-cover border-4 border-primary shadow-lg relative z-10"
          />
        </div>

        {/* Animated dots */}
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2.5 h-2.5 rounded-full bg-primary animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>

        {/* Rotating quote */}
        <div className="min-h-[3rem] flex items-center justify-center">
          <p
            key={quoteIndex}
            className="text-foreground font-semibold text-sm leading-snug animate-in fade-in duration-500"
          >
            {quotes[quoteIndex]}
          </p>
        </div>

        <p className="text-xs text-muted-foreground">
          {mode === "toLinkedIn"
            ? "Your LinkedIn expert is crafting the perfect post…"
            : "Cutting through the corporate fluff…"}
        </p>
      </div>
    </div>
  );
}

// ─── Size Selector ────────────────────────────────────────────────────────────
function SizeSelector({ value, onChange }: { value: Size; onChange: (s: Size) => void }) {
  const sizes: { key: Size; label: string; desc: string }[] = [
    { key: "small", label: "S", desc: "Short" },
    { key: "medium", label: "M", desc: "Medium" },
    { key: "large", label: "L", desc: "Epic" },
  ];
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs text-muted-foreground mr-1 font-medium">Size:</span>
      {sizes.map(({ key, label, desc }) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          title={desc}
          className={`w-7 h-7 rounded-md text-xs font-bold transition-all border ${
            value === key
              ? "bg-primary text-primary-foreground border-primary shadow-sm"
              : "bg-background text-muted-foreground border-border hover:border-primary hover:text-primary"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// ─── Usage Bar ────────────────────────────────────────────────────────────────
function UsageBar({ used, limit, type }: { used: number; limit: number; type: string }) {
  const pct = Math.min(100, (used / limit) * 100);
  const isNearLimit = pct >= 80;
  const isAtLimit = used >= limit;
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <BarChart2 className="w-3.5 h-3.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <span>
            {type === "subscribed"
              ? `${used} / ${limit} this month`
              : type === "guest"
              ? `${used} / ${limit} free today`
              : `${used} / ${limit} free`}
          </span>
          {type === "subscribed" && (
            <span className="flex items-center gap-1 text-primary font-medium">
              <Crown className="w-3 h-3" /> Pro
            </span>
          )}
        </div>
        <div className="h-1 rounded-full bg-border overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              isAtLimit ? "bg-destructive" : isNearLimit ? "bg-amber-500" : "bg-primary"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Example Card ─────────────────────────────────────────────────────────────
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

function ExampleCard({ normal, linkedin }: { normal: string; linkedin: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      <div className="p-5">
        <div className="flex items-start gap-3 mb-4">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-secondary text-secondary-foreground border border-border shrink-0">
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
              {expanded ? <><span>Show less</span><ChevronUp className="w-3 h-3" /></> : <><span>Show full post</span><ChevronDown className="w-3 h-3" /></>}
            </button>
          </div>
          <p className={`text-foreground text-sm leading-relaxed whitespace-pre-line ${!expanded ? "line-clamp-3" : ""}`}>
            {linkedin}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Login Wall Modal ─────────────────────────────────────────────────────────
function LoginWallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-accent mx-auto mb-3">
            <LinkedInLogo className="w-6 h-6 text-primary" />
          </div>
          <DialogTitle className="text-center text-xl">You've used your 5 free translations</DialogTitle>
          <DialogDescription className="text-center">
            Sign in to get <strong>5 more free translations</strong> — no credit card required.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 mt-2">
          <Button
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2"
            onClick={() => { window.location.href = getLoginUrl(); }}
          >
            <LogIn className="w-4 h-4" />
            Sign in to continue — it's free
          </Button>
          <button onClick={onClose} className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-1">
            Maybe later
          </button>
        </div>
        <div className="border-t border-border pt-4 mt-2">
          <p className="text-xs text-muted-foreground text-center">
            After your free uses, unlock <strong>499 translations/month</strong> for just <strong>$9/month</strong>.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Upgrade Modal ────────────────────────────────────────────────────────────
function UpgradeModal({
  open, onClose, onUpgrade, isLoading,
}: { open: boolean; onClose: () => void; onUpgrade: () => void; isLoading: boolean }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 mx-auto mb-3">
            <Crown className="w-6 h-6 text-primary" />
          </div>
          <DialogTitle className="text-center text-xl">Upgrade to Pro</DialogTitle>
          <DialogDescription className="text-center">
            You've used all your free translations. Unlock unlimited access.
          </DialogDescription>
        </DialogHeader>
        <div className="bg-accent/40 rounded-xl p-4 my-2 space-y-2">
          {["499 translations per month", "Both Normal → LinkedIn and LinkedIn → Normal", "Small, Medium & Large post sizes", "Cancel anytime"].map((f) => (
            <div key={f} className="flex items-center gap-2 text-sm text-foreground">
              <Zap className="w-4 h-4 text-primary shrink-0" />
              <span>{f}</span>
            </div>
          ))}
        </div>
        <div className="text-center mb-2">
          <span className="text-3xl font-extrabold text-foreground">$9</span>
          <span className="text-muted-foreground text-sm">/month</span>
        </div>
        <Button
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold gap-2 py-5"
          onClick={onUpgrade}
          disabled={isLoading}
        >
          {isLoading ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <Crown className="w-4 h-4" />
          )}
          Upgrade for $9/month
        </Button>
        <button onClick={onClose} className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-1">
          Maybe later
        </button>
        <p className="text-xs text-muted-foreground text-center">Secure payment via Stripe. Cancel anytime.</p>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Home() {
  const { user, isAuthenticated } = useAuth();
  const [normalText, setNormalText] = useState("");
  const [linkedinText, setLinkedinText] = useState("");
  const [size, setSize] = useState<Size>("medium");
  const [copiedNormal, setCopiedNormal] = useState(false);
  const [copiedLinkedIn, setCopiedLinkedIn] = useState(false);
  const [showLoginWall, setShowLoginWall] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [loadingMode, setLoadingMode] = useState<"toLinkedIn" | "fromLinkedIn" | null>(null);

  const usageUtils = trpc.useUtils().usage.status;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("subscription") === "success") {
      toast.success("You're now a Pro member! Enjoy 499 translations/month. 🚀");
      window.history.replaceState({}, "", "/");
      usageUtils.invalidate();
    } else if (params.get("subscription") === "cancelled") {
      toast.info("Checkout cancelled. You can upgrade anytime.");
      window.history.replaceState({}, "", "/");
    }
  }, []);

  const { data: usageData, refetch: refetchUsage } = trpc.usage.status.useQuery(undefined, {
    refetchOnWindowFocus: true,
  });

  const createCheckout = trpc.billing.createCheckout.useMutation({
    onSuccess: (data) => {
      if (data.url) { window.open(data.url, "_blank"); toast.info("Redirecting to secure checkout..."); }
    },
    onError: () => toast.error("Could not start checkout. Please try again."),
  });

  const createPortal = trpc.billing.createPortal.useMutation({
    onSuccess: (data) => { if (data.url) window.open(data.url, "_blank"); },
    onError: () => toast.error("Could not open billing portal."),
  });

  const handleTranslationError = (err: { message?: string }) => {
    const msg = err?.message ?? "";
    if (msg.includes("GUEST_LIMIT_REACHED")) setShowLoginWall(true);
    else if (msg.includes("FREE_LIMIT_REACHED") || msg.includes("MONTHLY_LIMIT_REACHED")) setShowUpgrade(true);
    else toast.error("Translation failed. Please try again.");
    refetchUsage();
    setLoadingMode(null);
  };

  const toLinkedIn = trpc.translate.toLinkedIn.useMutation({
    onSuccess: (data) => { setLinkedinText(data.result); refetchUsage(); setLoadingMode(null); },
    onError: handleTranslationError,
  });

  const fromLinkedIn = trpc.translate.fromLinkedIn.useMutation({
    onSuccess: (data) => { setNormalText(data.result); refetchUsage(); setLoadingMode(null); },
    onError: handleTranslationError,
  });

  const handleToLinkedIn = () => {
    if (!normalText.trim()) { toast.error("Please enter some text to translate."); return; }
    setLoadingMode("toLinkedIn");
    toLinkedIn.mutate({ text: normalText.trim(), size });
  };

  const handleFromLinkedIn = () => {
    if (!linkedinText.trim()) { toast.error("Please enter some LinkedIn text to decode."); return; }
    setLoadingMode("fromLinkedIn");
    fromLinkedIn.mutate({ text: linkedinText.trim(), size });
  };

  const copyToClipboard = async (text: string, type: "normal" | "linkedin") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (type === "normal") { setCopiedNormal(true); setTimeout(() => setCopiedNormal(false), 2000); }
      else { setCopiedLinkedIn(true); setTimeout(() => setCopiedLinkedIn(false), 2000); }
      toast.success("Copied to clipboard!");
    } catch { toast.error("Failed to copy."); }
  };

  const isSubscribed = usageData?.type === "subscribed";

  return (
    <div className="min-h-screen bg-background">
      {/* Loading Overlay */}
      {loadingMode && <LoadingOverlay mode={loadingMode} />}

      {/* ── Header ── */}
      <header className="bg-white border-b border-border sticky top-0 z-10 shadow-sm">
        <div className="container">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-2">
              <LinkedInLogo className="w-7 h-7 text-primary" />
              <span className="font-bold text-lg text-foreground tracking-tight">
                LinkedIn<span className="text-primary">Translator</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {isAuthenticated ? (
                <>
                  {isSubscribed ? (
                    <button
                      onClick={() => createPortal.mutate()}
                      className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors"
                    >
                      <Crown className="w-3.5 h-3.5" /> Pro
                    </button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-primary text-primary hover:bg-accent text-xs font-semibold gap-1.5 hidden sm:flex"
                      onClick={() => setShowUpgrade(true)}
                    >
                      <Crown className="w-3.5 h-3.5" /> Upgrade
                    </Button>
                  )}
                  <span className="text-xs text-muted-foreground hidden sm:block">
                    {user?.name ?? user?.email ?? "Signed in"}
                  </span>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="border-primary text-primary hover:bg-accent text-xs font-semibold gap-1.5"
                  onClick={() => { window.location.href = getLoginUrl(); }}
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign in
                </Button>
              )}
            </div>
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
            Speak fluent <span className="text-primary">LinkedIn</span>
          </h1>
          <p className="text-muted-foreground text-base md:text-lg leading-relaxed">
            Transform your plain, honest thoughts into{" "}
            <em>synergistic, value-driven</em> LinkedIn content — or decode
            corporate buzzword soup back into plain English.
          </p>
          {!isAuthenticated && (
            <p className="mt-4 text-sm text-muted-foreground">
              <strong>5 free translations</strong> — no sign-up required.
              Sign in for 5 more free, then $9/month for 499.
            </p>
          )}
        </div>
      </section>

      {/* ── Translator ── */}
      <section className="py-10 md:py-14">
        <div className="container max-w-5xl mx-auto">
          {/* Usage + Size controls */}
          <div className="mb-5 flex flex-col sm:flex-row items-center justify-between gap-3 max-w-3xl mx-auto">
            {usageData && (
              <div className="w-full sm:max-w-xs">
                <UsageBar used={usageData.used} limit={usageData.limit} type={usageData.type} />
                {!isAuthenticated && usageData.remaining <= 2 && usageData.remaining > 0 && (
                  <p className="text-xs text-amber-600 mt-1">
                    Only {usageData.remaining} free left today.{" "}
                    <button onClick={() => { window.location.href = getLoginUrl(); }} className="underline font-medium">Sign in for more.</button>
                  </p>
                )}
                {isAuthenticated && !isSubscribed && usageData.remaining <= 3 && usageData.remaining > 0 && (
                  <p className="text-xs text-amber-600 mt-1">
                    Only {usageData.remaining} free left.{" "}
                    <button onClick={() => setShowUpgrade(true)} className="underline font-medium text-primary">Upgrade for $9/month.</button>
                  </p>
                )}
              </div>
            )}
            <SizeSelector value={size} onChange={setSize} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Normal Text Panel */}
            <div className="bg-card border border-border rounded-xl shadow-sm flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-secondary/40">
                <span className="font-semibold text-sm text-foreground">Normal Text</span>
                <button
                  onClick={() => copyToClipboard(normalText, "normal")}
                  disabled={!normalText}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {copiedNormal ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedNormal ? "Copied!" : "Copy"}
                </button>
              </div>
              <Textarea
                value={normalText}
                onChange={(e) => setNormalText(e.target.value)}
                placeholder={"Type or paste your normal, honest text here…\n\ne.g. \"I got a new job.\""}
                className="flex-1 min-h-[220px] resize-none border-0 rounded-none focus-visible:ring-0 focus-visible:ring-offset-0 text-sm leading-relaxed p-4 bg-card"
              />
              <div className="px-4 py-3 border-t border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{normalText.length} / 5000</span>
                <Button
                  onClick={handleToLinkedIn}
                  disabled={toLinkedIn.isPending || !normalText.trim()}
                  size="sm"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Translate to LinkedIn
                </Button>
              </div>
            </div>

            {/* LinkedIn Speak Panel */}
            <div className="bg-card border border-border rounded-xl shadow-sm flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-accent/30">
                <div className="flex items-center gap-2">
                  <LinkedInLogo className="w-4 h-4 text-primary" />
                  <span className="font-semibold text-sm text-foreground">LinkedIn Speak</span>
                </div>
                <button
                  onClick={() => copyToClipboard(linkedinText, "linkedin")}
                  disabled={!linkedinText}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {copiedLinkedIn ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLinkedIn ? "Copied!" : "Copy"}
                </button>
              </div>
              <Textarea
                value={linkedinText}
                onChange={(e) => setLinkedinText(e.target.value)}
                placeholder={"LinkedIn-speak will appear here after translation…\n\nOr paste a LinkedIn post here to decode it back to plain English."}
                className="flex-1 min-h-[220px] resize-none border-0 rounded-none focus-visible:ring-0 focus-visible:ring-offset-0 text-sm leading-relaxed p-4 bg-card"
              />
              <div className="px-4 py-3 border-t border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{linkedinText.length} / 5000</span>
                <Button
                  onClick={handleFromLinkedIn}
                  disabled={fromLinkedIn.isPending || !linkedinText.trim()}
                  size="sm"
                  variant="outline"
                  className="border-primary text-primary hover:bg-accent font-semibold gap-2"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Decode to Normal
                </Button>
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground mt-4">
            Translate normal text → LinkedIn Speak, or paste a LinkedIn post and decode it back to plain English.
          </p>
        </div>
      </section>

      {/* ── Pricing Banner ── */}
      {!isSubscribed && (
        <section className="py-8 bg-primary">
          <div className="container max-w-3xl mx-auto text-center">
            <h2 className="text-xl md:text-2xl font-bold text-white mb-2">
              Unlock 499 translations/month for $9
            </h2>
            <p className="text-primary-foreground/80 text-sm mb-5">
              Cancel anytime. No hidden fees. Secure payment via Stripe.
            </p>
            <Button
              size="lg"
              className="bg-white text-primary hover:bg-white/90 font-bold gap-2 shadow-md"
              onClick={() => {
                if (!isAuthenticated) { window.location.href = getLoginUrl(); }
                else { setShowUpgrade(true); }
              }}
            >
              <Crown className="w-4 h-4" />
              Get Pro — $9/month
            </Button>
          </div>
        </section>
      )}

      {/* ── Examples ── */}
      <section className="py-10 md:py-14 bg-white border-t border-border">
        <div className="container max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">See it in action</h2>
            <p className="text-muted-foreground text-sm md:text-base">Real examples of normal text transformed into LinkedIn-speak.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {EXAMPLES.map((ex, i) => <ExampleCard key={i} normal={ex.normal} linkedin={ex.linkedin} />)}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="py-10 md:py-14 bg-background border-t border-border">
        <div className="container max-w-3xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">How it works</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { step: "1", title: "Type your text", desc: "Enter any plain, honest thought in the Normal Text box." },
              { step: "2", title: "Pick a size & translate", desc: "Choose Small, Medium, or Large — then let the AI inflate it to peak LinkedIn energy." },
              { step: "3", title: "Copy & post", desc: "Copy the result and paste it directly into LinkedIn. Watch the engagement roll in. 🚀" },
            ].map(({ step, title, desc }) => (
              <div key={step} className="flex flex-col items-center gap-3 p-5 bg-card border border-border rounded-xl">
                <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground font-bold text-lg flex items-center justify-center">{step}</div>
                <h3 className="font-semibold text-foreground">{title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{desc}</p>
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
            <span className="font-semibold text-sm text-foreground">LinkedInTranslator.com</span>
          </div>
          <p className="text-xs text-muted-foreground">Not affiliated with LinkedIn. Built for laughs and productivity.</p>
        </div>
      </footer>

      {/* ── Modals ── */}
      <LoginWallModal open={showLoginWall} onClose={() => setShowLoginWall(false)} />
      <UpgradeModal
        open={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        onUpgrade={() => { createCheckout.mutate(); }}
        isLoading={createCheckout.isPending}
      />
    </div>
  );
}
