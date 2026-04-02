import { useState, useEffect } from "react";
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
  BarChart2,
  Twitter,
  User,
  CreditCard,
  LogOut,
  Crown,
  Zap,
  ExternalLink,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// ─── Example prompt chips ────────────────────────────────────────────
const EXAMPLE_PROMPTS = [
  "I got fired",
  "My wife left me",
  "I failed my exam",
  "I took a nap",
];

// ─── CDN image URLs ───────────────────────────────────────────────────────────
const GYM_BROS = [
  "https://d2xsxph8kpxj0f.cloudfront.net/92674841/AfJ5htZ3FqVTPedGfcTxgt/gymbro1_b86d8941.png",
  "https://d2xsxph8kpxj0f.cloudfront.net/92674841/AfJ5htZ3FqVTPedGfcTxgt/gymbro2_0864090f.png",
  "https://d2xsxph8kpxj0f.cloudfront.net/92674841/AfJ5htZ3FqVTPedGfcTxgt/gymbro3_df5951b7.png",
];

const LOADING_QUOTES_TO_LINKEDIN = [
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
  "Sprinkling in some 'I almost gave up' energy…",
  "Turning a grocery run into a TED Talk…",
  "Making sure every sentence gets its own line.",
  "Adding 'I was humbled' for the third time…",
  "Consulting the LinkedIn algorithm gods…",
  "This post is going to go absolutely viral. Trust.",
  "Injecting 'growth mindset' into the bloodstream…",
  "Tagging your entire network in 3… 2… 1…",
  "Transforming facts into feelings… 🫶",
  "Finding the deeper meaning in your lunch order…",
  "This will definitely get 847 reactions.",
  "Polishing your thought leadership credentials…",
  "Adding 'I never thought I'd say this, but…'",
];

const LOADING_QUOTES_FROM_LINKEDIN = [
  "Removing the fluff… 🧹",
  "Translating corporate speak to English…",
  "Stripping 47 hashtags… almost done",
  "Finding the actual point of this post…",
  "Decoding the vulnerability theater…",
  "What they meant to say was…",
  "Removing the 'humbled' and 'blessed'…",
  "Cutting through the buzzword soup…",
  "Deleting the unnecessary line breaks…",
  "Subtracting the synergy… carry the pivot…",
  "Locating the one sentence of actual content…",
  "Translating 'circle back' to 'talk later'…",
  "Removing 14 fire emojis… done.",
  "Collapsing 20 paragraphs into 2 sentences…",
  "Extracting the signal from the noise…",
  "Unpacking the 'unpack'…",
  "Replacing 'journey' with 'experience'…",
  "Deleting the call to action nobody asked for…",
  "The actual message was 8 words long.",
  "Removing 'I was scared' from a post about lunch…",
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
  const quotes = mode === "toLinkedIn" ? LOADING_QUOTES_TO_LINKEDIN : LOADING_QUOTES_FROM_LINKEDIN;

  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIndex((i) => (i + 1) % quotes.length);
    }, 1800);
    return () => clearInterval(interval);
  }, [quotes.length]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full mx-4 flex flex-col items-center gap-5 text-center">
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
          <img
            src={gymBro}
            alt="Your LinkedIn expert is working hard"
            className="w-32 h-32 rounded-full object-cover border-4 border-primary shadow-lg relative z-10"
          />
        </div>
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2.5 h-2.5 rounded-full bg-primary animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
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

// ─── Tweet Button ─────────────────────────────────────────────────────────────
function TweetButton({ text, mode }: { text: string; mode: "toLinkedIn" | "fromLinkedIn" }) {
  const tweetText =
    mode === "toLinkedIn"
      ? `I just translated my thoughts into LinkedIn-speak and I can't stop laughing 😂\n\nlinkedintranslator.com`
      : `I just decoded a LinkedIn post into plain English and wow 💀\n\nlinkedintranslator.com`;

  const handleTweet = () => {
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  if (!text) return null;

  return (
    <button
      onClick={handleTweet}
      className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-[#1DA1F2] transition-colors"
      title="Share on Twitter / X"
    >
      <Twitter className="w-3.5 h-3.5" />
      Share
    </button>
  );
}

// ─── Login Wall Modal (hit the 1-translation wall) ────────────────────────────
function LoginWallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-accent mx-auto mb-3">
            <LinkedInLogo className="w-6 h-6 text-primary" />
          </div>
          <DialogTitle className="text-center text-xl">That's your 1 free translation</DialogTitle>
          <DialogDescription className="text-center">
            Sign in with Google to unlock <strong>4 more free translations</strong> — no credit card required.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 mt-2">
          <Button
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2"
            onClick={() => { window.location.href = getLoginUrl(); }}
          >
            <LogIn className="w-4 h-4" />
            Sign in with Google — it's free
          </Button>
          <button onClick={onClose} className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-1">
            Maybe later
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Sign-in Nudge Modal (shown after 1st successful translation) ──────────────
function SignInNudgeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-center w-14 h-14 rounded-full bg-primary/10 mx-auto mb-3">
            <span className="text-3xl">🚀</span>
          </div>
          <DialogTitle className="text-center text-xl">Want 4 more free translations?</DialogTitle>
          <DialogDescription className="text-center">
            You just used your 1 free translation. Sign in with Google to unlock <strong>4 more for free</strong> — no credit card, no spam.
          </DialogDescription>
        </DialogHeader>
        <div className="bg-accent/40 rounded-xl p-3 my-2">
          <ul className="space-y-1.5 text-sm text-foreground">
            <li className="flex items-center gap-2"><span className="text-primary font-bold">✓</span> 4 more free translations instantly</li>
            <li className="flex items-center gap-2"><span className="text-primary font-bold">✓</span> Save your translation history</li>
            <li className="flex items-center gap-2"><span className="text-primary font-bold">✓</span> One click with Google — takes 5 seconds</li>
          </ul>
        </div>
        <div className="flex flex-col gap-2 mt-1">
          <Button
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2"
            onClick={() => { window.location.href = getLoginUrl(); }}
          >
            <LogIn className="w-4 h-4" />
            Sign in with Google — it's free
          </Button>
          <button onClick={onClose} className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-1">
            I'll stick with 1 for now
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Limit Reached Modal ──────────────────────────────────────────────────────────
function LimitReachedModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createCheckout = trpc.stripe.createCheckout.useMutation();
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-center w-14 h-14 rounded-full bg-accent mx-auto mb-3">
            <span className="text-3xl">💪</span>
          </div>
          <DialogTitle className="text-center text-xl">You're crushing it!</DialogTitle>
          <DialogDescription className="text-center text-base">
            You've used all your free translations. You're clearly a LinkedIn power user.
          </DialogDescription>
        </DialogHeader>
        <div className="bg-accent/40 rounded-xl p-4 my-2 text-center">
          <p className="text-sm font-semibold text-foreground mb-1">Unlock unlimited translations</p>
          <p className="text-xs text-muted-foreground">
            Subscribe to LinkedInTranslator Pro for just $9/month and get 499 translations every month.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Button
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-2"
            onClick={async () => {
              try {
                const result = await createCheckout.mutateAsync();
                if (result.url) {
                  window.open(result.url, "_blank");
                  onClose();
                }
              } catch (err) {
                console.error("Checkout error:", err);
                toast.error("Failed to start checkout. Please try again.");
              }
            }}
          >
            🚀 Upgrade to Pro ($9/month)
          </Button>
          <button onClick={onClose} className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-1">
            I'll wait patiently
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Example Card ───────────────────────────────────────────────────────────────
const EXAMPLES: { normal: string; linkedin: string }[] = [
  {
    normal: "I got fired.",
    linkedin:
      "I was let go from my position last Friday. 🚀\n\nI won't sugarcoat it.\n\nBut here's what I've realized in the 72 hours since: getting fired was the most clarifying professional experience of my career.\n\nI had been comfortable. Too comfortable.\n\nThis pivot is forcing me to reconnect with my core competencies and ask the hard questions about where I want to take my personal brand next.\n\nTo my former colleagues: thank you for the journey. 🙌\n\nTo my network: I'm open to conversations. Let's connect.\n\n#OpenToWork #Resilience #GrowthMindset #NewChapter",
  },
  {
    normal: "My wife left me.",
    linkedin:
      "I'm sharing something deeply personal today. My wife and I have decided to go our separate ways. 💡\n\nThis wasn't the outcome I planned for.\n\nBut I've learned that the most important pivots in life are rarely the ones you choose.\n\nIn the past two weeks, I've done more inner work than in the past two years.\n\nI'm grateful for the growth. I'm grateful for the lessons. And I'm grateful for every single person in my network who has reached out.\n\nIf you're going through something hard right now: you are not alone. 🙌\n\n#Resilience #PersonalGrowth #Grateful #Journey",
  },
  {
    normal: "I took a nap.",
    linkedin:
      "Controversial take: the most productive thing I did today was sleep for 45 minutes at 2pm. 💪\n\nOur culture glorifies the grind. The 5am wake-ups. The 80-hour weeks.\n\nBut nobody talks about strategic recovery.\n\nI blocked my calendar. I closed my laptop. I napped.\n\nAnd I came back to my afternoon with 3x the clarity, focus, and bandwidth.\n\nHigh performers don't just optimize their output. They optimize their recovery. 🚀\n\nDrop a 👏 if you're finally giving yourself permission to rest.\n\n#Productivity #Leadership #Wellness #GrowthMindset",
  },
  {
    normal: "I ate a sandwich.",
    linkedin:
      "Today I made a decision that changed everything. I ate a sandwich. 💡\n\nNot just any sandwich. A deliberate, intentional sandwich.\n\nAs I sat there, I thought: every ingredient on this plate was chosen. Curated. Optimized.\n\nAnd I realized: that's exactly how I approach my career.\n\nYou are what you consume — the content, the conversations, the calories.\n\nFuel your body. Fuel your hustle. Fuel your vision. 🚀\n\nWhat did you eat today? Drop it in the comments. Let's normalize talking about nutrition in the workplace.\n\n#Mindset #Wellness #Leadership #LinkedInFamily",
  },
  {
    normal: "I failed my exam.",
    linkedin:
      "I failed my exam. I'm putting it out there because nobody talks about this. 🔥\n\nI studied. I prepared. I showed up.\n\nAnd I still failed.\n\nFor 24 hours, I let myself feel it. The embarrassment. The self-doubt. The urge to quit.\n\nThen I asked myself: what is this failure trying to teach me?\n\nThe answer changed my entire approach to learning.\n\nFailure isn't the opposite of success. It's the curriculum. 🚀\n\nTag someone who needs to hear this today. 👇\n\n#GrowthMindset #Resilience #NeverGiveUp #Learning",
  },
  {
    normal: "My startup ran out of money.",
    linkedin:
      "I have to be honest with my network. We ran out of runway. 💡\n\nAfter 18 months of building, pitching, and pivoting, we made the difficult decision to wind down operations.\n\nThis is not the update I wanted to share.\n\nBut I believe in radical transparency. And I believe that the lessons from this failure are worth more than any exit ever could have been.\n\nHere's what building a company that didn't make it taught me:\n1. Product-market fit is not optional\n2. Burn rate is a mindset, not just a metric\n3. Your team is everything\n\nI'm grateful for every investor, advisor, and early user who believed in us. 🙌\n\n#Entrepreneurship #StartupLife #Resilience #Founder",
  },
  {
    normal: "I went to the gym once.",
    linkedin:
      "I did something yesterday I haven't done in a long time. I went to the gym. 💪\n\nOne session. 47 minutes. Nothing remarkable.\n\nBut here's what I realized on the treadmill: every transformation starts with a single rep.\n\nI didn't go to get fit. I went to prove to myself that I still could.\n\nAnd that proof — that small act of showing up — is the foundation of every meaningful change I've ever made in my career and my life.\n\nThe gym isn't about the gym. It's about who you become when you stop making excuses. 🚀\n\n#Discipline #Mindset #PersonalGrowth #Consistency",
  },
  {
    normal: "I got rejected from my dream job.",
    linkedin:
      "I didn't get the job. 💡\n\nI prepared for months. I nailed every round. I genuinely believed it was mine.\n\nThen came the email.\n\nFor a few hours, I was devastated. I won't pretend otherwise.\n\nBut then I did something that changed my perspective: I wrote down everything I learned in the process.\n\nThe answer filled three pages.\n\nRejection isn't a closed door. It's a masterclass in disguise. 🚀\n\nIf you've been rejected recently, I see you. Keep going.\n\nRepost if this resonated. 👇\n\n#Resilience #CareerGrowth #NeverGiveUp #GrowthMindset",
  },
  {
    normal: "I made a to-do list.",
    linkedin:
      "This morning I did something that completely transformed my productivity. I made a to-do list. ✅\n\nNot a casual list. A strategic, prioritized, time-blocked action plan.\n\nAnd as I wrote each item down, I felt something shift.\n\nClarity. Focus. Intentionality.\n\nHere's what 10 years of high performance has taught me: the people who win aren't the ones with the best ideas. They're the ones who write things down and actually do them.\n\nYour to-do list is your roadmap. Treat it like one. 🚀\n\nWhat's the #1 thing on your list today? Drop it below. 👇\n\n#Productivity #Leadership #Mindset #GrowthHacking",
  },
];

function ExampleCard({ normal, linkedin }: { normal: string; linkedin: string }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col">
      <div className="p-4 border-b border-border bg-secondary/30">
        <div className="flex items-start gap-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-secondary text-secondary-foreground border border-border shrink-0 mt-0.5">
            Normal
          </span>
          <p className="text-foreground text-sm leading-relaxed font-medium">{normal}</p>
        </div>
      </div>
      <div className="p-4 flex-1">
        <div className="flex items-center gap-2 mb-3">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-primary text-primary-foreground">
            LinkedIn Speak
          </span>
        </div>
        <p className="text-foreground text-sm leading-relaxed whitespace-pre-line">
          {linkedin}
        </p>
      </div>
    </div>
  );
}

// ─── Auto-Growing Textarea ───────────────────────────────────────────────────
function AutoGrowTextarea({
  value,
  onChange,
  placeholder,
  readOnly,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  readOnly?: boolean;
}) {
  return (
    <div className="relative flex-1" style={{ minHeight: "220px" }}>
      {/* Hidden mirror div to measure height */}
      <div
        aria-hidden
        className="invisible whitespace-pre-wrap break-words text-sm leading-relaxed p-3 min-h-[220px] pointer-events-none"
        style={{ wordBreak: "break-word" }}
      >
        {value + "\u200b"}
      </div>
      <textarea
        value={value}
        onChange={(e) => !readOnly && onChange(e.target.value)}
        placeholder={placeholder}
        readOnly={readOnly}
        className={`absolute inset-0 w-full h-full resize-none border-0 bg-card text-sm leading-relaxed p-3 focus:outline-none focus:ring-0 text-foreground placeholder:text-muted-foreground ${
          readOnly ? "cursor-default select-text" : ""
        }`}
      />
    </div>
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
  const [showLimitReached, setShowLimitReached] = useState(false);
  const [showSignInNudge, setShowSignInNudge] = useState(false);
  const [loadingMode, setLoadingMode] = useState<"toLinkedIn" | "fromLinkedIn" | null>(null);
  const [lastTranslationMode, setLastTranslationMode] = useState<"toLinkedIn" | "fromLinkedIn">("toLinkedIn");

  const { data: usageData, refetch: refetchUsage } = trpc.usage.status.useQuery(undefined, {
    refetchOnWindowFocus: true,
  });

  const handleTranslationError = (err: any) => {
    const msg = err?.message ?? "";
    if (msg.includes("GUEST_LIMIT_REACHED")) {
      setShowLoginWall(true);
    } else if (msg.includes("FREE_LIMIT_REACHED") || msg.includes("MONTHLY_LIMIT_REACHED")) {
      setShowLimitReached(true);
    } else {
      toast.error("Translation failed. Please try again.");
    }
    refetchUsage();
    setLoadingMode(null);
  };

  const toLinkedIn = trpc.translate.toLinkedIn.useMutation({
    onSuccess: (data) => {
      setLinkedinText(data.result);
      setLastTranslationMode("toLinkedIn");
      refetchUsage().then((res) => {
        // After the first anonymous translation, nudge them to sign in
        if (!isAuthenticated && res.data?.type === "guest" && res.data?.used >= 1) {
          setTimeout(() => setShowSignInNudge(true), 800);
        }
      });
      setLoadingMode(null);
    },
    onError: handleTranslationError,
  });

  const fromLinkedIn = trpc.translate.fromLinkedIn.useMutation({
    onSuccess: (data) => {
      setNormalText(data.result);
      setLastTranslationMode("fromLinkedIn");
      refetchUsage().then((res) => {
        if (!isAuthenticated && res.data?.type === "guest" && res.data?.used >= 1) {
          setTimeout(() => setShowSignInNudge(true), 800);
        }
      });
      setLoadingMode(null);
    },
    onError: handleTranslationError,
  });

  const createCheckout = trpc.stripe.createCheckout.useMutation();
  const createPortal = trpc.stripe.createPortal.useMutation();
  const { data: subStatus } = trpc.stripe.subscriptionStatus.useQuery(undefined, {
    enabled: isAuthenticated,
    refetchOnWindowFocus: true,
  });
  const { logout } = useAuth();

  const handleManageBilling = async () => {
    try {
      const result = await createPortal.mutateAsync();
      if (result.url) window.open(result.url, "_blank");
    } catch {
      toast.error("Could not open billing portal. Please try again.");
    }
  };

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

  return (
    <div className="min-h-screen bg-background">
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
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-border text-foreground hover:bg-accent text-xs font-semibold gap-1.5 max-w-[160px]"
                    >
                      {subStatus?.active ? (
                        <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      ) : (
                        <User className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate hidden sm:block">{user?.name?.split(" ")[0] ?? "Account"}</span>
                      <ChevronDown className="w-3 h-3 shrink-0" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    {/* User info */}
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-sm text-foreground">{user?.name ?? "User"}</span>
                        <span className="text-xs text-muted-foreground">{user?.email}</span>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {/* Plan & usage */}
                    <div className="px-2 py-2">
                      <div className="bg-accent/50 rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            {subStatus?.active ? (
                              <><Crown className="w-3.5 h-3.5 text-amber-500" /><span className="text-xs font-semibold text-foreground">Pro Plan</span></>
                            ) : (
                              <><Zap className="w-3.5 h-3.5 text-muted-foreground" /><span className="text-xs font-semibold text-foreground">Free Plan</span></>
                            )}
                          </div>
                          {subStatus?.active && (
                            <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-semibold">Active</span>
                          )}
                        </div>
                        {usageData && (
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] text-muted-foreground">
                              <span>Translations used</span>
                              <span className="font-medium text-foreground">{usageData.used} / {usageData.limit}</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-border overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  usageData.used >= usageData.limit ? "bg-destructive" :
                                  usageData.used / usageData.limit > 0.8 ? "bg-amber-500" : "bg-primary"
                                }`}
                                style={{ width: `${Math.min(100, (usageData.used / usageData.limit) * 100)}%` }}
                              />
                            </div>
                            <p className="text-[10px] text-muted-foreground">
                              {usageData.remaining} remaining {usageData.type === "subscribed" ? "this month" : "on free plan"}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    {/* Actions */}
                    {subStatus?.active ? (
                      <DropdownMenuItem
                        className="gap-2 cursor-pointer"
                        onClick={handleManageBilling}
                        disabled={createPortal.isPending}
                      >
                        <CreditCard className="w-4 h-4" />
                        {createPortal.isPending ? "Opening portal…" : "Manage Billing / Cancel"}
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        className="gap-2 cursor-pointer text-primary font-semibold"
                        onClick={() => setShowLimitReached(true)}
                      >
                        <Crown className="w-4 h-4 text-amber-500" />
                        Upgrade to Pro — $9/month
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="gap-2 cursor-pointer text-muted-foreground"
                      onClick={() => logout()}
                    >
                      <LogOut className="w-4 h-4" />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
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
      <section className="bg-white border-b border-border py-6 md:py-12">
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
              <strong>1 free translation</strong> — no sign-up required.{" "}
              <button
                onClick={() => { window.location.href = getLoginUrl(); }}
                className="text-primary underline font-medium hover:text-primary/80 transition-colors"
              >
                Sign in with Google
              </button>{" "}
              to unlock 4 more free.
            </p>
          )}
          {isAuthenticated && (
            <p className="mt-4 text-sm text-muted-foreground">
              Welcome back, <strong>{user?.name ?? "friend"}</strong>! You have{" "}
              <strong>{usageData?.remaining ?? "…"} free translations</strong> remaining.
            </p>
          )}
        </div>
      </section>

      {/* ── Translator ── */}
      <section className="py-5 md:py-10">
        <div className="container max-w-5xl mx-auto">
          {/* Usage + Size controls */}
          <div className="mb-3 flex flex-col sm:flex-row items-center justify-between gap-2 max-w-3xl mx-auto">
            {usageData && (
              <div className="w-full sm:max-w-xs">
                <UsageBar used={usageData.used} limit={usageData.limit} type={usageData.type} />
                {!isAuthenticated && usageData.remaining === 0 && (
                  <p className="text-xs text-amber-600 mt-1">
                    Free translation used.{" "}
                    <button onClick={() => { window.location.href = getLoginUrl(); }} className="underline font-medium">Sign in for 4 more free.</button>
                  </p>
                )}
                {isAuthenticated && usageData.remaining <= 5 && usageData.remaining > 0 && (
                  <p className="text-xs text-amber-600 mt-1">
                    Only {usageData.remaining} free translations left.
                  </p>
                )}
              </div>
            )}
            <SizeSelector value={size} onChange={setSize} />
          </div>

          {/* Desktop layout: two panels side by side with a center arrow divider */}
          <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-0 max-w-5xl mx-auto items-stretch">
            {/* Normal Text Panel */}
            <div className="bg-card border border-border rounded-t-xl lg:rounded-l-xl lg:rounded-tr-none shadow-sm flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-secondary/40">
                <span className="font-semibold text-sm text-foreground">Normal Text</span>
                <div className="flex items-center gap-2">
                  <TweetButton text={normalText} mode="fromLinkedIn" />
                  <button
                    onClick={() => copyToClipboard(normalText, "normal")}
                    disabled={!normalText}
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {copiedNormal ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{copiedNormal ? "Copied!" : "Copy"}</span>
                  </button>
                </div>
              </div>
              <AutoGrowTextarea
                value={normalText}
                onChange={setNormalText}
                placeholder={"Type your normal text here…\n\ne.g. \"I got a new job.\""}
              />
              {/* Example prompt chips */}
              {!normalText && (
                <div className="px-3 pb-2 pt-1 flex flex-wrap gap-1.5">
                  {EXAMPLE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => setNormalText(prompt)}
                      className="text-xs px-2.5 py-1 rounded-full bg-accent hover:bg-accent/80 text-accent-foreground border border-border transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
              <div className="px-3 py-2 border-t border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{normalText.length} / 5000</span>
                <Button
                  onClick={handleToLinkedIn}
                  disabled={toLinkedIn.isPending || !normalText.trim()}
                  size="sm"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold gap-1.5 text-xs h-8 px-3"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  Translate to LinkedIn
                </Button>
              </div>
            </div>

            {/* Center divider — mobile: branded bar, desktop: arrow column */}
            <div className="flex lg:hidden items-center justify-center gap-2 bg-primary py-1.5 border-x border-primary">
              <LinkedInLogo className="w-3.5 h-3.5 text-white" />
              <span className="text-white text-[11px] font-bold tracking-wider uppercase">LinkedInTranslator.com</span>
              <LinkedInLogo className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="hidden lg:flex flex-col items-center justify-center w-14 gap-3 bg-background border-y border-border">
              <div className="flex flex-col items-center gap-1">
                <button
                  onClick={handleToLinkedIn}
                  disabled={toLinkedIn.isPending || !normalText.trim()}
                  title="Translate to LinkedIn"
                  className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md hover:bg-primary/90 transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:scale-110 active:scale-95"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
                <span className="text-[9px] text-muted-foreground font-medium text-center leading-tight">Translate</span>
              </div>
              <div className="w-px h-6 bg-border" />
              <div className="flex flex-col items-center gap-1">
                <button
                  onClick={handleFromLinkedIn}
                  disabled={fromLinkedIn.isPending || !linkedinText.trim()}
                  title="Decode to Normal"
                  className="w-9 h-9 rounded-full bg-background border-2 border-primary text-primary flex items-center justify-center shadow-sm hover:bg-accent transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:scale-110 active:scale-95"
                >
                  <ArrowLeftRight className="w-4 h-4 rotate-180" />
                </button>
                <span className="text-[9px] text-muted-foreground font-medium text-center leading-tight">Decode</span>
              </div>
            </div>

            {/* LinkedIn Speak Panel */}
            <div className="bg-card border border-border rounded-b-xl lg:rounded-r-xl lg:rounded-bl-none shadow-sm flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-accent/30">
                <div className="flex items-center gap-1.5">
                  <LinkedInLogo className="w-3.5 h-3.5 text-primary" />
                  <span className="font-semibold text-sm text-foreground">LinkedIn Speak</span>
                </div>
                <div className="flex items-center gap-2">
                  {linkedinText && (
                    <button
                      onClick={() => {
                        const url = `https://www.linkedin.com/shareArticle?mini=true&summary=${encodeURIComponent(linkedinText)}&source=LinkedInTranslator`;
                        window.open(url, "_blank", "noopener,noreferrer");
                        toast.success("Opening LinkedIn share…");
                      }}
                      className="flex items-center gap-1 text-xs text-[#0077b5] hover:text-[#005885] transition-colors font-medium"
                      title="Post to LinkedIn"
                    >
                      <LinkedInLogo className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Post</span>
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </button>
                  )}
                  <TweetButton text={linkedinText} mode="toLinkedIn" />
                  <button
                    onClick={() => copyToClipboard(linkedinText, "linkedin")}
                    disabled={!linkedinText}
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {copiedLinkedIn ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{copiedLinkedIn ? "Copied!" : "Copy"}</span>
                  </button>
                </div>
              </div>
              <AutoGrowTextarea
                value={linkedinText}
                onChange={setLinkedinText}
                placeholder={"LinkedIn-speak will appear here…\n\nOr paste a LinkedIn post to decode it."}
              />
              <div className="px-3 py-2 border-t border-border flex items-center justify-between">
                <span className={`text-xs font-medium ${
                  linkedinText.length >= 3000 ? "text-destructive" :
                  linkedinText.length >= 2500 ? "text-amber-500" :
                  "text-muted-foreground"
                }`}>
                  {linkedinText.length} / 3000
                  {linkedinText.length >= 3000 && " — at LinkedIn limit"}
                  {linkedinText.length >= 2500 && linkedinText.length < 3000 && " — near limit"}
                </span>
                {/* Decode button: visible on mobile only (desktop uses center divider) */}
                <Button
                  onClick={handleFromLinkedIn}
                  disabled={fromLinkedIn.isPending || !linkedinText.trim()}
                  size="sm"
                  variant="outline"
                  className="lg:hidden border-primary text-primary hover:bg-accent font-semibold gap-1.5 text-xs h-8 px-3"
                >
                  <ArrowLeftRight className="w-3 h-3" />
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

      {/* ── Examples ── */}
      <section className="py-10 md:py-14 bg-white border-t border-border">
        <div className="container max-w-6xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">See it in action</h2>
            <p className="text-muted-foreground text-sm md:text-base">9 real examples of normal text transformed into LinkedIn-speak.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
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
      <SignInNudgeModal open={showSignInNudge} onClose={() => setShowSignInNudge(false)} />
      <LimitReachedModal open={showLimitReached} onClose={() => setShowLimitReached(false)} />
    </div>
  );
}
