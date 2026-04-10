import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Search, Shield, ShieldCheck, Lock } from "lucide-react";

export default function BsDetector() {
  const [inputUrl, setInputUrl] = useState("");
  const [searchUrl, setSearchUrl] = useState<string | null>(null);
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const {
    data,
    isLoading,
    error,
  } = trpc.bsDetector.getProfile.useQuery(
    { linkedinUrl: searchUrl! },
    { enabled: !!searchUrl && !!user }
  );

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const trimmed = inputUrl.trim();
    if (!trimmed) return;
    setSearchUrl(trimmed);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <div className="bg-white border-b border-gray-200 py-12 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Shield className="w-8 h-8 text-red-500" />
            <h1 className="text-3xl font-bold text-gray-900">BS Detector</h1>
          </div>
          <p className="text-gray-500 text-lg mb-2">
            See what verified coworkers are saying about someone's work history.
          </p>
          <p className="text-sm text-gray-400">
            Comments are from real people who worked alongside them — not anonymous trolls.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="max-w-3xl mx-auto px-4 py-10">
        {!user ? (
          <Card className="border-2 border-dashed border-gray-200 bg-white">
            <CardContent className="py-12 text-center">
              <Lock className="w-10 h-10 text-gray-300 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-gray-700 mb-2">Sign in to use BS Detector</h2>
              <p className="text-gray-400 mb-6 text-sm max-w-sm mx-auto">
                You need a Google account to search profiles and leave comments. This keeps the community accountable.
              </p>
              <Button
                onClick={() => window.location.href = getLoginUrl()}
                className="bg-[#0A66C2] hover:bg-[#004182] text-white"
              >
                Sign in with Google
              </Button>
            </CardContent>
          </Card>
        ) : (
          <form onSubmit={handleSearch} className="flex gap-2 mb-8">
            <Input
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="Paste a LinkedIn profile URL — e.g. https://linkedin.com/in/username"
              className="flex-1 bg-white border-gray-300 text-sm"
            />
            <Button
              type="submit"
              disabled={isLoading || !inputUrl.trim()}
              className="bg-[#0A66C2] hover:bg-[#004182] text-white px-6"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Searching…
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Search className="w-4 h-4" />
                  Search
                </span>
              )}
            </Button>
          </form>
        )}

        {/* Error state */}
        {error && (
          <Card className="border-red-200 bg-red-50 mb-6">
            <CardContent className="py-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-red-700">Could not load profile</p>
                <p className="text-xs text-red-500 mt-1">{error.message}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Loading skeleton */}
        {isLoading && (
          <div className="space-y-4 animate-pulse">
            <div className="h-24 bg-gray-200 rounded-xl" />
            <div className="h-40 bg-gray-200 rounded-xl" />
            <div className="h-40 bg-gray-200 rounded-xl" />
          </div>
        )}

        {/* Profile result */}
        {data && !isLoading && (
          <ProfileView
            profile={data.profile}
            jobEntries={data.jobEntries}
            commentCount={data.commentCount}
            fromCache={data.fromCache}
          />
        )}

        {/* Empty state — no search yet */}
        {!searchUrl && user && (
          <div className="text-center py-16 text-gray-400">
            <Shield className="w-12 h-12 mx-auto mb-4 text-gray-200" />
            <p className="text-sm">Paste a LinkedIn URL above to get started.</p>
            <p className="text-xs mt-1">We'll pull their work history and show you what coworkers are saying.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Profile View ──────────────────────────────────────────────────────────────

interface ProfileViewProps {
  profile: {
    id: number;
    fullName: string | null;
    headline: string | null;
    profilePhotoUrl: string | null;
    scrapedAt: Date;
  };
  jobEntries: Array<{
    id: number;
    company: string;
    title: string | null;
    startDate: string | null;
    endDate: string | null;
    description: string | null;
  }>;
  commentCount: number;
  fromCache: boolean;
}

function ProfileView({ profile, jobEntries, commentCount, fromCache }: ProfileViewProps) {
  const [, navigate] = useLocation();

  return (
    <div className="space-y-4">
      {/* Profile header */}
      <Card className="bg-white border-gray-200">
        <CardContent className="py-5 flex items-start gap-4">
          {profile.profilePhotoUrl ? (
            <img
              src={profile.profilePhotoUrl}
              alt={profile.fullName ?? "Profile"}
              className="w-16 h-16 rounded-full object-cover border border-gray-200 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
              <span className="text-2xl font-bold text-gray-400">
                {(profile.fullName ?? "?")[0]}
              </span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-gray-900 truncate">
              {profile.fullName ?? "Unknown"}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">
              {profile.headline ?? "No headline"}
            </p>
            <div className="flex items-center gap-3 mt-2">
              <Badge variant="outline" className="text-xs text-gray-400 border-gray-200">
                {jobEntries.length} job{jobEntries.length !== 1 ? "s" : ""} found
              </Badge>
              <Badge variant="outline" className="text-xs text-gray-400 border-gray-200">
                {commentCount} comment{commentCount !== 1 ? "s" : ""}
              </Badge>
              {fromCache && (
                <span className="text-xs text-gray-300">cached</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Job entries */}
      {jobEntries.length === 0 ? (
        <Card className="bg-white border-gray-200">
          <CardContent className="py-8 text-center">
            <p className="text-sm text-gray-400">
              No work experience found. LinkedIn may have blocked the scrape, or this profile has limited public visibility.
            </p>
          </CardContent>
        </Card>
      ) : (
        jobEntries.map((entry) => (
          <JobEntryCard
            key={entry.id}
            entry={entry}
          />
        ))
      )}
    </div>
  );
}

// ── Job Entry Card ────────────────────────────────────────────────────────────

interface JobEntryCardProps {
  entry: {
    id: number;
    company: string;
    title: string | null;
    startDate: string | null;
    endDate: string | null;
    description: string | null;
  };
}

function JobEntryCard({ entry }: JobEntryCardProps) {
  const [showComments, setShowComments] = useState(false);
  const { user } = useAuth();

  const { data: commentsData } = trpc.bsDetector.getComments.useQuery(
    { jobEntryId: entry.id },
    { enabled: showComments }
  );

  const totalComments = commentsData?.totalCount ?? 0;

  return (
    <Card className="bg-white border-gray-200">
      <CardContent className="py-5">
        {/* Job info */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-gray-900 text-sm">
                {entry.title ?? "Unknown Role"}
              </h3>
            </div>
            <p className="text-sm text-[#0A66C2] font-medium mt-0.5">{entry.company}</p>
            <p className="text-xs text-gray-400 mt-0.5">
              {entry.startDate ?? "?"} – {entry.endDate ?? "Present"}
            </p>
            {entry.description && (
              <p className="text-xs text-gray-500 mt-2 line-clamp-2">{entry.description}</p>
            )}
          </div>
        </div>

        {/* Comments toggle */}
        <div className="mt-4 pt-4 border-t border-gray-100">
          <button
            onClick={() => setShowComments(!showComments)}
            className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1.5 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {showComments
              ? "Hide comments"
              : totalComments > 0
              ? `See ${totalComments} comment${totalComments !== 1 ? "s" : ""}`
              : "See coworker comments"}
          </button>

          {showComments && (
            <CommentsSection
              jobEntryId={entry.id}
              entry={entry}
              commentsData={commentsData}
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Comments Section ──────────────────────────────────────────────────────────

interface CommentsSectionProps {
  jobEntryId: number;
  entry: {
    company: string;
    startDate: string | null;
    endDate: string | null;
  };
  commentsData: {
    comments: Array<{
      id: number;
      commentText: string;
      relationshipType: string;
      commenterCompany: string;
      verificationStatus: string;
      createdAt: Date;
      accurateVotes?: number;
      exaggeratedVotes?: number;
      isPreview?: boolean;
    }>;
    totalCount: number;
    isPreview: boolean;
  } | undefined;
}

function CommentsSection({ jobEntryId, entry, commentsData }: CommentsSectionProps) {
  const { user } = useAuth();
  const [showAddForm, setShowAddForm] = useState(false);
  const utils = trpc.useUtils();

  const addComment = trpc.bsDetector.addComment.useMutation({
    onSuccess: () => {
      utils.bsDetector.getComments.invalidate({ jobEntryId });
      setShowAddForm(false);
    },
  });

  const voteComment = trpc.bsDetector.voteComment.useMutation({
    onSuccess: () => {
      utils.bsDetector.getComments.invalidate({ jobEntryId });
    },
  });

  const comments = commentsData?.comments ?? [];
  const isPreview = commentsData?.isPreview ?? false;
  const totalCount = commentsData?.totalCount ?? 0;

  return (
    <div className="mt-3 space-y-3">
      {/* Comments list */}
      {comments.length === 0 && !isPreview && (
        <p className="text-xs text-gray-400 py-2">
          No comments yet. Be the first to share your experience.
        </p>
      )}

      {comments.map((comment) => (
        <CommentCard
          key={comment.id}
          comment={comment}
          onVote={(vote) =>
            voteComment.mutate({ commentId: comment.id, vote })
          }
          isPreview={comment.isPreview ?? false}
        />
      ))}

      {/* Blurred preview CTA for logged-out users */}
      {isPreview && totalCount > 1 && (
        <div className="relative">
          <div className="blur-sm pointer-events-none select-none bg-gray-50 rounded-lg p-3 border border-gray-100">
            <p className="text-xs text-gray-500">
              J.S. · Verified coworker · Same company
            </p>
            <p className="text-sm text-gray-700 mt-1">
              I worked with this person for two years and can confirm that their title was inflated significantly…
            </p>
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="bg-white border border-gray-200 rounded-lg px-4 py-2 shadow-sm text-center">
              <p className="text-xs font-medium text-gray-700 mb-1">
                {totalCount - 1} more comment{totalCount - 1 !== 1 ? "s" : ""} hidden
              </p>
              <a
                href={getLoginUrl()}
                className="text-xs text-[#0A66C2] hover:underline font-medium"
              >
                Sign in to see all →
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Add comment button / form */}
      {user && !showAddForm && (
        <button
          onClick={() => setShowAddForm(true)}
          className="text-xs text-[#0A66C2] hover:underline mt-1"
        >
          + Add your experience
        </button>
      )}

      {user && showAddForm && (
        <AddCommentForm
          jobEntryId={jobEntryId}
          entry={entry}
          onSubmit={(data) => addComment.mutate({ jobEntryId, ...data })}
          onCancel={() => setShowAddForm(false)}
          isSubmitting={addComment.isPending}
        />
      )}

      {!user && (
        <a
          href={getLoginUrl()}
          className="text-xs text-[#0A66C2] hover:underline block mt-1"
        >
          Sign in to leave a comment →
        </a>
      )}
    </div>
  );
}

// ── Comment Card ──────────────────────────────────────────────────────────────

function CommentCard({
  comment,
  onVote,
  isPreview,
}: {
  comment: {
    id: number;
    commentText: string;
    relationshipType: string;
    commenterCompany: string;
    verificationStatus: string;
    createdAt: Date;
    accurateVotes?: number;
    exaggeratedVotes?: number;
  };
  onVote: (vote: "accurate" | "exaggerated") => void;
  isPreview: boolean;
}) {
  const relationshipLabel =
    comment.relationshipType === "same_company"
      ? "Same company"
      : "Worked alongside";

  const isVerified = comment.verificationStatus === "verified";
  const accurate = comment.accurateVotes ?? 0;
  const exaggerated = comment.exaggeratedVotes ?? 0;

  return (
    <div className={`bg-gray-50 rounded-lg p-3 border border-gray-100 ${isPreview ? "blur-sm" : ""}`}>
      <div className="flex items-center gap-2 mb-1.5">
        <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center">
          <span className="text-xs font-bold text-gray-500">?</span>
        </div>
        <span className="text-xs text-gray-500 font-medium">Anonymous</span>
        {isVerified ? (
          <Badge className="text-[10px] bg-blue-50 text-blue-600 border-blue-200 px-1.5 py-0 h-4">
            ✓ Verified
          </Badge>
        ) : (
          <Badge variant="outline" className="text-[10px] text-gray-400 border-gray-200 px-1.5 py-0 h-4">
            Unverified
          </Badge>
        )}
        <span className="text-[10px] text-gray-300 ml-auto">
          {relationshipLabel} · {comment.commenterCompany}
        </span>
      </div>
      <p className="text-sm text-gray-700 leading-relaxed">{comment.commentText}</p>

      {/* Votes */}
      {!isPreview && (
        <div className="flex items-center gap-3 mt-2">
          <button
            onClick={() => onVote("accurate")}
            className="text-[11px] text-gray-400 hover:text-green-600 transition-colors flex items-center gap-1"
          >
            👍 Accurate {accurate > 0 && <span className="font-medium text-green-600">{accurate}</span>}
          </button>
          <button
            onClick={() => onVote("exaggerated")}
            className="text-[11px] text-gray-400 hover:text-red-500 transition-colors flex items-center gap-1"
          >
            👎 Exaggerated {exaggerated > 0 && <span className="font-medium text-red-500">{exaggerated}</span>}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Add Comment Form ──────────────────────────────────────────────────────────

function AddCommentForm({
  jobEntryId,
  entry,
  onSubmit,
  onCancel,
  isSubmitting,
}: {
  jobEntryId: number;
  entry: { company: string; startDate: string | null; endDate: string | null };
  onSubmit: (data: {
    relationshipType: "same_company" | "partner_company";
    commenterCompany: string;
    overlapStart?: string;
    overlapEnd?: string;
    commentText: string;
  }) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}) {
  const [relationshipType, setRelationshipType] = useState<"same_company" | "partner_company">("same_company");
  const [commenterCompany, setCommenterCompany] = useState(entry.company);
  const [commentText, setCommentText] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim() || !commenterCompany.trim()) return;
    onSubmit({ relationshipType, commenterCompany, commentText });
  }

  return (
    <form onSubmit={handleSubmit} className="bg-blue-50 border border-blue-100 rounded-lg p-4 space-y-3 mt-2">
      <p className="text-xs font-semibold text-gray-700">Share your experience</p>

      {/* Relationship type */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setRelationshipType("same_company")}
          className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
            relationshipType === "same_company"
              ? "bg-[#0A66C2] text-white border-[#0A66C2]"
              : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
          }`}
        >
          I worked at {entry.company}
        </button>
        <button
          type="button"
          onClick={() => setRelationshipType("partner_company")}
          className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
            relationshipType === "partner_company"
              ? "bg-[#0A66C2] text-white border-[#0A66C2]"
              : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
          }`}
        >
          I worked alongside them (different company)
        </button>
      </div>

      {/* Company field */}
      {relationshipType === "partner_company" && (
        <Input
          value={commenterCompany}
          onChange={(e) => setCommenterCompany(e.target.value)}
          placeholder="Your company name"
          className="text-xs bg-white border-gray-200"
        />
      )}

      {/* Comment text */}
      <textarea
        value={commentText}
        onChange={(e) => setCommentText(e.target.value)}
        placeholder="Share what you observed about their work at this role. Be specific and honest."
        rows={3}
        className="w-full text-sm bg-white border border-gray-200 rounded-md px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-blue-300"
        maxLength={2000}
      />
      <p className="text-[10px] text-gray-400">{commentText.length}/2000 · Your name will not be shown publicly</p>

      <div className="flex gap-2 justify-end">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="text-xs">
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isSubmitting || commentText.trim().length < 10}
          className="text-xs bg-[#0A66C2] hover:bg-[#004182] text-white"
        >
          {isSubmitting ? "Posting…" : "Post comment"}
        </Button>
      </div>
    </form>
  );
}
