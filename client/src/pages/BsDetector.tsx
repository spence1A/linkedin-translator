import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  Search,
  Shield,
  ShieldCheck,
  Lock,
  Plus,
  ThumbsUp,
  ThumbsDown,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  LogIn,
  Briefcase,
  MessageSquare,
  Star,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";

// ─── Constants ──────────────────────────────────────────────────────────────
const GYM_BROS = [
  "https://d2xsxph8kpxj0f.cloudfront.net/92674841/AfJ5htZ3FqVTPedGfcTxgt/gymbro1_b86d8941.png",
  "https://d2xsxph8kpxj0f.cloudfront.net/92674841/AfJ5htZ3FqVTPedGfcTxgt/gymbro2_0864090f.png",
  "https://d2xsxph8kpxj0f.cloudfront.net/92674841/AfJ5htZ3FqVTPedGfcTxgt/gymbro3_df5951b7.png",
];

// ─── Types ────────────────────────────────────────────────────────────────────

type JobEntry = {
  id: number;
  company: string;
  title: string;
  startDate: string;
  endDate: string;
  description: string;
};

type Profile = {
  id: number;
  fullName: string;
  headline: string;
  linkedinSlug: string;
  fullUrl: string;
};

// ─── Comment card ─────────────────────────────────────────────────────────────

function CommentCard({
  comment,
  isPreview,
  jobEntryId,
  user,
}: {
  comment: {
    id: number;
    commentText: string;
    relationshipType: string;
    commenterCompany: string;
    verificationStatus: string;
    accurateVotes: number;
    exaggeratedVotes: number;
    isPreview?: boolean;
  };
  isPreview: boolean;
  jobEntryId: number;
  user: { id: number; name: string | null } | null;
}) {
  const utils = trpc.useUtils();
  const voteMut = trpc.bsDetector.voteComment.useMutation({
    onSuccess: () => utils.bsDetector.getComments.invalidate({ jobEntryId }),
    onError: (e) => toast.error(e.message),
  });

  const relLabel =
    comment.relationshipType === "same_company"
      ? "Worked at same company"
      : "Worked alongside at different company";

  return (
    <div className={`border border-gray-200 rounded-lg p-4 bg-white ${isPreview ? "select-none" : ""}`}>
      <div className="flex items-center gap-2 mb-2">
        {comment.verificationStatus === "verified" ? (
          <Badge className="bg-blue-100 text-blue-700 border-blue-200 text-xs gap-1">
            <ShieldCheck className="w-3 h-3" /> Verified
          </Badge>
        ) : (
          <Badge variant="outline" className="text-gray-400 text-xs gap-1">
            <Circle className="w-3 h-3" /> Unverified
          </Badge>
        )}
        <span className="text-xs text-gray-400">{relLabel}</span>
        {comment.commenterCompany && (
          <span className="text-xs text-gray-400">· {comment.commenterCompany}</span>
        )}
      </div>
      <p className={`text-sm text-gray-700 mb-3 ${isPreview ? "blur-sm" : ""}`}>
        {comment.commentText}
      </p>
      {!isPreview && (
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <button
                onClick={() => voteMut.mutate({ commentId: comment.id, vote: "accurate" })}
                className="flex items-center gap-1 text-xs text-gray-400 hover:text-green-600 transition-colors"
                disabled={voteMut.isPending}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Accurate ({comment.accurateVotes})</span>
              </button>
              <button
                onClick={() => voteMut.mutate({ commentId: comment.id, vote: "exaggerated" })}
                className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-500 transition-colors"
                disabled={voteMut.isPending}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>Exaggerated ({comment.exaggeratedVotes})</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => (window.location.href = getLoginUrl())}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-blue-600 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in to vote</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Job entry section ────────────────────────────────────────────────────────

function JobEntrySection({
  entry,
  user,
  preloadedCommentCount = 0,
}: {
  entry: JobEntry;
  user: { id: number; name: string | null } | null;
  preloadedCommentCount?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showCommentForm, setShowCommentForm] = useState(false);
  const [relationship, setRelationship] = useState<"same_company" | "partner_company">("same_company");
  const [commenterCompany, setCommenterCompany] = useState("");
  const [commenterLinkedinUrl, setCommenterLinkedinUrl] = useState("");
  const [commentText, setCommentText] = useState("");

  const utils = trpc.useUtils();
  const { data: commentsData } = trpc.bsDetector.getComments.useQuery(
    { jobEntryId: entry.id },
    { enabled: expanded }
  );
  const addCommentMut = trpc.bsDetector.addComment.useMutation({
    onSuccess: () => {
      utils.bsDetector.getComments.invalidate({ jobEntryId: entry.id });
      setShowCommentForm(false);
      setCommentText("");
      setCommenterCompany("");
      setCommenterLinkedinUrl("");
      toast.success("Comment posted!");
    },
    onError: (e) => toast.error(e.message),
  });

  const comments = commentsData?.comments ?? [];
  // Use preloaded count before expanding (so badge shows without expanding)
  const totalCount = commentsData?.totalCount ?? preloadedCommentCount;
  const isPreview = commentsData?.isPreview ?? false;

  // Format description: split on " - " or " · " or newlines into paragraphs
  const descParagraphs = entry.description
    ? entry.description
        .split(/\n+/)
        .flatMap((line) => line.split(/ - (?=[A-Z])/)) // split on " - " before capital
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  // Company initials for logo placeholder
  const companyInitials = entry.company
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="border border-gray-200 rounded-xl bg-white overflow-hidden">
      {/* LinkedIn-style header row */}
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-start gap-3">
          {/* Company logo placeholder */}
          <div className="w-12 h-12 rounded-md bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-500 font-semibold text-sm flex-shrink-0">
            {companyInitials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-gray-900 text-[15px] leading-snug">{entry.title}</div>
            <div className="text-sm text-gray-700 mt-0.5">{entry.company}</div>
            <div className="text-xs text-gray-500 mt-0.5">{entry.startDate} – {entry.endDate}</div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {totalCount > 0 && (
              <Badge variant="outline" className="text-xs text-gray-500">
                {totalCount} comment{totalCount !== 1 ? "s" : ""}
              </Badge>
            )}
            <button
              onClick={() => setExpanded((v) => !v)}
              className="p-1 rounded hover:bg-gray-100 transition-colors"
            >
              {expanded ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </button>
          </div>
        </div>

        {/* Description always visible, LinkedIn-style paragraphs */}
        {descParagraphs.length > 0 && (
          <div className="mt-3 ml-15 space-y-2">
            {descParagraphs.map((para, i) => (
              <p key={i} className="text-sm text-gray-700 leading-relaxed">
                {para}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Collapsed CTA — invite to comment or expand */}
      {!expanded && (
        <div className="px-5 pb-3 flex items-center gap-2">
          <button
            onClick={() => { setExpanded(true); setShowCommentForm(true); }}
            className="text-xs text-gray-400 hover:text-red-500 transition-colors flex items-center gap-1"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {totalCount > 0 ? `See ${totalCount} comment${totalCount !== 1 ? "s" : ""} · Add yours` : "Add a comment about this role"}
          </button>
        </div>
      )}
      {expanded && (
        <div className="px-5 pb-5 border-t border-gray-100">

          {/* Comments */}
          <div className="space-y-3 mt-3">
            {comments.length === 0 && !isPreview && (
              <p className="text-sm text-gray-400 text-center py-4">
                No comments yet. Be the first to weigh in.
              </p>
            )}
            {comments.map((c) => (
              <CommentCard
                key={c.id}
                comment={c as typeof c & { accurateVotes: number; exaggeratedVotes: number }}
                isPreview={isPreview}
                jobEntryId={entry.id}
                user={user}
              />
            ))}
            {isPreview && totalCount > 1 && (
              <div className="text-center py-2">
                <p className="text-sm text-gray-400 mb-2">
                  +{totalCount - 1} more comment{totalCount - 1 !== 1 ? "s" : ""} hidden
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => (window.location.href = getLoginUrl())}
                >
                  Sign in to see all
                </Button>
              </div>
            )}
          </div>

          {/* Add comment */}
          {user && !showCommentForm && (
            <Button
              size="sm"
              variant="outline"
              className="mt-4 text-xs"
              onClick={() => setShowCommentForm(true)}
            >
              <Plus className="w-3.5 h-3.5 mr-1" /> Add comment
            </Button>
          )}

          {user && showCommentForm && (
            <div className="mt-4 space-y-3 border border-gray-200 rounded-lg p-4 bg-gray-50">
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">
                  Your relationship to this person
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setRelationship("same_company")}
                    className={`flex-1 text-xs py-2 px-3 rounded-md border transition-colors ${
                      relationship === "same_company"
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                    }`}
                  >
                    Same company
                  </button>
                  <button
                    onClick={() => setRelationship("partner_company")}
                    className={`flex-1 text-xs py-2 px-3 rounded-md border transition-colors ${
                      relationship === "partner_company"
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                    }`}
                  >
                    Different company, worked together
                  </button>
                </div>
              </div>
              {relationship === "partner_company" && (
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">
                    Your company at the time
                  </label>
                  <Input
                    value={commenterCompany}
                    onChange={(e) => setCommenterCompany(e.target.value)}
                    placeholder="e.g. Acme Corp"
                    className="text-sm bg-white"
                  />
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">
                  Your LinkedIn URL
                  <span className="ml-1 text-gray-400 font-normal">(kept private — used only to verify you worked with this person)</span>
                </label>
                <Input
                  value={commenterLinkedinUrl}
                  onChange={(e) => setCommenterLinkedinUrl(e.target.value)}
                  placeholder="https://www.linkedin.com/in/your-name"
                  className="text-sm bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Your comment</label>
                <Textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Share what you actually observed about this person's work at this role..."
                  rows={3}
                  className="text-sm bg-white resize-none"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    addCommentMut.mutate({
                      jobEntryId: entry.id,
                      relationshipType: relationship,
                      commenterCompany: relationship === "partner_company" ? commenterCompany : "",
                      commentText,
                      commenterLinkedinUrl: commenterLinkedinUrl || undefined,
                    })
                  }
                  disabled={
                    !commentText.trim() ||
                    (relationship === "partner_company" && !commenterCompany.trim()) ||
                    addCommentMut.isPending
                  }
                  className="bg-red-600 hover:bg-red-700 text-white text-xs"
                >
                  Post comment
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-xs"
                  onClick={() => setShowCommentForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {!user && (
            <div className="mt-4 text-center">
              <Button
                size="sm"
                variant="outline"
                onClick={() => (window.location.href = getLoginUrl())}
                className="text-xs"
              >
                Sign in to comment
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Add job entry form ───────────────────────────────────────────────────────

function AddJobEntryForm({
  profileId,
  onAdded,
}: {
  profileId: number;
  onAdded: () => void;
}) {
  const [company, setCompany] = useState("");
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");
  const utils = trpc.useUtils();

  const addEntryMut = trpc.bsDetector.addJobEntry.useMutation({
    onSuccess: () => {
      utils.bsDetector.findProfile.invalidate();
      toast.success("Job entry added!");
      onAdded();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="border border-dashed border-gray-300 rounded-xl p-5 bg-white space-y-3">
      <h3 className="text-sm font-semibold text-gray-700">Add a job entry</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-gray-500 block mb-1">Company</label>
          <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Corp" className="text-sm" />
        </div>
        <div>
          <label className="text-xs text-gray-500 block mb-1">Title</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Senior Manager" className="text-sm" />
        </div>
        <div>
          <label className="text-xs text-gray-500 block mb-1">Start date</label>
          <Input value={startDate} onChange={(e) => setStartDate(e.target.value)} placeholder="Jan 2020" className="text-sm" />
        </div>
        <div>
          <label className="text-xs text-gray-500 block mb-1">End date</label>
          <Input value={endDate} onChange={(e) => setEndDate(e.target.value)} placeholder="Present" className="text-sm" />
        </div>
      </div>
      <div>
        <label className="text-xs text-gray-500 block mb-1">Description (optional)</label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What does their LinkedIn say about this role?"
          rows={2}
          className="text-sm resize-none"
        />
      </div>
      <Button
        size="sm"
        onClick={() =>
          addEntryMut.mutate({ profileId, company, title, startDate, endDate: endDate || "Present", description })
        }
        disabled={!company.trim() || !title.trim() || !startDate.trim() || addEntryMut.isPending}
        className="bg-red-600 hover:bg-red-700 text-white text-xs"
      >
        Add entry
      </Button>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function BsDetector() {
  const [inputUrl, setInputUrl] = useState("");
  const [searchUrl, setSearchUrl] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [newName, setNewName] = useState("");
  const [newHeadline, setNewHeadline] = useState("");
  const [textQuery, setTextQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  const { data, isLoading, error, refetch } = trpc.bsDetector.findProfile.useQuery(
    { linkedinUrl: searchUrl! },
    { enabled: !!searchUrl }
  );
  const { data: textSearchResults } = trpc.bsDetector.searchProfiles.useQuery(
    { query: textQuery },
    { enabled: textQuery.trim().length >= 2 }
  );
  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const createProfileMut = trpc.bsDetector.createProfile.useMutation({
    onSuccess: (result) => {
      setShowCreateForm(false);
      refetch();
      toast.success(`Profile for ${result.profile.fullName} created!`);
    },
    onError: (e) => toast.error(e.message),
  });

  const scrapeAndPopulateMut = trpc.bsDetector.scrapeAndPopulate.useMutation({
    onSuccess: (result) => {
      setShowCreateForm(false);
      refetch();
      toast.success(`Auto-populated ${result.jobEntries.length} job entries for ${result.profile.fullName}!`);
    },
    onError: (e) => toast.error(e.message),
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = inputUrl.trim();
    if (!trimmed) return;
    setSearchUrl(trimmed);
    setShowCreateForm(false);
    setShowAddEntry(false);
  }

  const profile = data?.profile as Profile | null | undefined;
  const jobEntries = (data?.jobEntries ?? []) as JobEntry[];
  const commentCounts = (data?.commentCounts ?? {}) as Record<number, number>;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <div className="bg-white border-b border-gray-200 py-10 px-4">
        <div className="max-w-3xl mx-auto">
          {/* Back button */}
          <div className="mb-5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to LinkedIn Translator
            </Link>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Gym bro mascot */}
            <div className="flex-shrink-0">
              <img
                src={GYM_BROS[1]}
                alt="BS Detector mascot"
                className="w-24 h-24 rounded-full object-cover border-4 border-red-100 shadow-md"
              />
            </div>
            <div className="text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2 mb-2">
                <span className="text-2xl">💩</span>
                <h1 className="text-3xl font-bold text-gray-900">BS Detector</h1>
              </div>
              <p className="text-gray-600 text-base mb-1">
                See what verified coworkers are saying about someone's work history.
              </p>
              <p className="text-sm text-red-500 italic font-medium">
                Because you wish you could always translate what people <em>actually</em> did at their jobs
                — that's exactly why LinkedIn Translator exists.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">

        {/* How it works */}
        <div className="bg-white border border-gray-200 rounded-2xl px-4 py-5">
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 text-center">How it works</h2>
          {/* Single responsive row — wraps to 2 cols on mobile */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 sm:gap-0">
            {[
              { icon: <Search className="w-4 h-4" />, title: "Search", desc: "Paste a LinkedIn URL" },
              { icon: <LogIn className="w-4 h-4" />, title: "Sign in", desc: "Google account required" },
              { icon: <Briefcase className="w-4 h-4" />, title: "Add roles", desc: "Copy from their LinkedIn" },
              { icon: <MessageSquare className="w-4 h-4" />, title: "Comment", desc: "Share what you witnessed" },
              { icon: <Star className="w-4 h-4" />, title: "Vote", desc: "Accurate or exaggerated" },
            ].map((item, i) => (
              <div key={i} className="flex sm:flex-col items-center sm:items-center gap-3 sm:gap-1 px-2 py-2 sm:py-0 border-b sm:border-b-0 border-gray-100 last:border-b-0">
                {/* Arrow between steps on desktop only */}
                {i > 0 && (
                  <div className="hidden sm:block absolute" style={{ display: "none" }} />
                )}
                <div className="flex sm:flex-col items-center gap-3 sm:gap-2 w-full sm:w-auto">
                  <div className="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
                    {item.icon}
                  </div>
                  <div className="flex-1 sm:text-center">
                    <div className="text-sm font-semibold text-gray-800 leading-tight">{item.title}</div>
                    <div className="text-xs text-gray-400 leading-tight mt-0.5">{item.desc}</div>
                  </div>
                  {/* Step number badge on mobile */}
                  <div className="sm:hidden w-5 h-5 rounded-full bg-gray-100 text-gray-400 text-xs flex items-center justify-center flex-shrink-0 font-medium">
                    {i + 1}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Search — URL or text name search */}
        <div className="space-y-3">
          {/* Text search by name */}
          <div ref={searchRef} className="relative">
            <div className="flex items-center gap-2 bg-white border border-gray-300 rounded-lg px-3 py-2 focus-within:ring-2 focus-within:ring-red-200 focus-within:border-red-400 transition-all">
              <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <input
                type="text"
                value={textQuery}
                onChange={(e) => {
                  setTextQuery(e.target.value);
                  setShowDropdown(true);
                }}
                onFocus={() => textQuery.trim().length >= 2 && setShowDropdown(true)}
                placeholder='Search by name (e.g. "John Smith") or paste a LinkedIn URL below'
                className="flex-1 text-sm outline-none bg-transparent text-gray-900 placeholder-gray-400"
              />
              {textQuery && (
                <button
                  type="button"
                  onClick={() => { setTextQuery(""); setShowDropdown(false); }}
                  className="text-gray-400 hover:text-gray-600 text-xs"
                >
                  ✕
                </button>
              )}
            </div>
            {/* Dropdown results */}
            {showDropdown && textSearchResults && textSearchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 z-20 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
                {textSearchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-red-50 transition-colors text-left border-b border-gray-100 last:border-b-0"
                    onClick={() => {
                      setInputUrl(p.fullUrl);
                      setSearchUrl(p.fullUrl);
                      setTextQuery(p.fullName ?? p.linkedinSlug);
                      setShowDropdown(false);
                      setShowCreateForm(false);
                      setShowAddEntry(false);
                    }}
                  >
                    <div className="w-9 h-9 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold text-sm flex-shrink-0">
                      {(p.fullName ?? p.linkedinSlug).charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-gray-900 truncate">{p.fullName ?? p.linkedinSlug}</div>
                      <div className="text-xs text-gray-400 truncate">linkedin.com/in/{p.linkedinSlug}</div>
                    </div>
                    <img
                      src={GYM_BROS[p.id % GYM_BROS.length]}
                      alt=""
                      className="w-7 h-7 rounded-full object-cover opacity-50 flex-shrink-0"
                    />
                  </button>
                ))}
              </div>
            )}
            {showDropdown && textQuery.trim().length >= 2 && textSearchResults?.length === 0 && (
              <div className="absolute top-full left-0 right-0 z-20 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg px-4 py-3 text-sm text-gray-400">
                No profiles found for "{textQuery}" — try searching by LinkedIn URL below.
              </div>
            )}
          </div>
          {/* URL search */}
          <form onSubmit={handleSearch} className="flex gap-2">
            <Input
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="Or paste a LinkedIn URL — e.g. https://linkedin.com/in/username"
              className="flex-1 bg-white border-gray-300 text-sm"
            />
            <Button
              type="submit"
              disabled={isLoading}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              <Search className="w-4 h-4 mr-1.5" />
              {isLoading ? "Searching…" : "Search"}
            </Button>
          </form>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error.message}
          </div>
        )}

        {/* No profile found — offer to create */}
        {searchUrl && data && !profile && !showCreateForm && (
          <Card className="border-dashed border-2 border-gray-200">
            <CardContent className="py-10 text-center">
              <Shield className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-gray-700 mb-1">No profile found</h3>
              <p className="text-sm text-gray-400 mb-5 max-w-sm mx-auto">
                This LinkedIn profile hasn't been added yet. If you've worked with this person, you can create it.
              </p>
              {user ? (
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Button
                    onClick={() => scrapeAndPopulateMut.mutate({ linkedinUrl: searchUrl })}
                    disabled={scrapeAndPopulateMut.isPending}
                    className="bg-red-600 hover:bg-red-700 text-white"
                  >
                    {scrapeAndPopulateMut.isPending ? (
                      <><span className="animate-spin mr-2">⟳</span> Fetching from LinkedIn…</>
                    ) : (
                      <><Search className="w-4 h-4 mr-1.5" /> Auto-populate from LinkedIn</>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowCreateForm(true)}
                    className="text-gray-600"
                  >
                    <Plus className="w-4 h-4 mr-1.5" /> Enter manually
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={() => (window.location.href = getLoginUrl())}
                  className="bg-[#0A66C2] hover:bg-[#004182] text-white"
                >
                  Sign in with Google to create profile
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* Create profile form */}
        {showCreateForm && searchUrl && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Create profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-gray-500">
                Enter the person's name and headline as shown on their LinkedIn profile.
              </p>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Full name</label>
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. John Smith"
                  className="text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">
                  Headline (optional)
                </label>
                <Input
                  value={newHeadline}
                  onChange={(e) => setNewHeadline(e.target.value)}
                  placeholder="e.g. Senior Manager at Acme Corp"
                  className="text-sm"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() =>
                    createProfileMut.mutate({
                      linkedinUrl: searchUrl,
                      fullName: newName,
                      headline: newHeadline,
                    })
                  }
                  disabled={!newName.trim() || createProfileMut.isPending}
                  className="bg-red-600 hover:bg-red-700 text-white text-sm"
                >
                  {createProfileMut.isPending ? "Creating…" : "Create profile"}
                </Button>
                <Button
                  variant="ghost"
                  className="text-sm"
                  onClick={() => setShowCreateForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Profile found */}
        {profile && (
          <div className="space-y-5">
            {/* Profile header — LinkedIn style */}
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
              {/* Cover banner */}
              <div className="h-16 bg-gradient-to-r from-[#0A66C2] to-[#004182]" />
              <div className="px-5 pb-5">
                <div className="flex items-end gap-4 -mt-8 mb-3">
                  <div className="w-16 h-16 rounded-full bg-white border-4 border-white shadow flex items-center justify-center text-[#0A66C2] font-bold text-2xl flex-shrink-0">
                    {profile.fullName.charAt(0).toUpperCase()}
                  </div>
                </div>
                <h2 className="text-xl font-bold text-gray-900 leading-tight">{profile.fullName}</h2>
                {profile.headline && (
                  <p className="text-sm text-gray-600 mt-0.5">{profile.headline}</p>
                )}
                <a
                  href={profile.fullUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#0A66C2] hover:underline mt-1.5 inline-flex items-center gap-1"
                >
                  linkedin.com/in/{profile.linkedinSlug} ↗
                </a>
              </div>
            </div>

            {/* Job entries */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-gray-900">Experience</h3>
                {user && (
                  <div className="flex flex-wrap gap-2">
                    {/* Auto-populate only shown when there are no job entries yet */}
                    {jobEntries.length === 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs bg-red-50 border-red-200 text-red-600 hover:bg-red-100"
                        onClick={() => scrapeAndPopulateMut.mutate({ linkedinUrl: searchUrl! })}
                        disabled={scrapeAndPopulateMut.isPending}
                      >
                        {scrapeAndPopulateMut.isPending ? "Fetching…" : <><Search className="w-3 h-3 mr-1" /> Auto-populate</>}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs"
                      onClick={() => setShowAddEntry((v) => !v)}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      Add manually
                    </Button>
                  </div>
                )}
              </div>

              {showAddEntry && (
                <AddJobEntryForm
                  profileId={profile.id}
                  onAdded={() => {
                    setShowAddEntry(false);
                    refetch();
                  }}
                />
              )}

              {jobEntries.length === 0 && !showAddEntry && (
                <div className="py-10 text-center border border-dashed border-gray-200 rounded-xl bg-white">
                  <Briefcase className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm font-medium text-gray-600 mb-1">No experience added yet</p>
                  <p className="text-xs text-gray-400 mb-4 max-w-xs mx-auto">
                    Know this person? Add their job history so others can weigh in.
                  </p>
                  {user ? (
                    <div className="flex flex-col sm:flex-row gap-2 justify-center">
                      <Button
                        size="sm"
                        className="bg-red-600 hover:bg-red-700 text-white text-xs"
                        onClick={() => scrapeAndPopulateMut.mutate({ linkedinUrl: searchUrl! })}
                        disabled={scrapeAndPopulateMut.isPending}
                      >
                        {scrapeAndPopulateMut.isPending ? "Fetching…" : <><Search className="w-3 h-3 mr-1" /> Auto-populate from LinkedIn</>}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs"
                        onClick={() => setShowAddEntry(true)}
                      >
                        <Plus className="w-3 h-3 mr-1" /> Add manually
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      className="bg-[#0A66C2] hover:bg-[#004182] text-white text-xs"
                      onClick={() => (window.location.href = getLoginUrl())}
                    >
                      <LogIn className="w-3.5 h-3.5 mr-1" /> Sign in to add experience
                    </Button>
                  )}
                </div>
              )}

              {jobEntries.map((entry) => (
                <JobEntrySection key={entry.id} entry={entry} user={user} preloadedCommentCount={commentCounts[entry.id] ?? 0} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
