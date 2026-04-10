import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, XCircle, ExternalLink, ShieldCheck, Circle, AlertCircle } from "lucide-react";
import { toast } from "sonner";

export default function AdminBsDetector() {
  const { user, loading } = useAuth();
  const [comments, setComments] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);

  const loadMut = trpc.bsDetector.adminGetAllComments.useMutation({
    onSuccess: (data) => {
      setComments(data);
      setLoaded(true);
    },
    onError: (e) => toast.error(e.message),
  });

  const verifyMut = trpc.bsDetector.adminVerifyComment.useMutation({
    onSuccess: (_, vars) => {
      setComments((prev) =>
        prev.map((c) => (c.id === vars.commentId ? { ...c, verificationStatus: "verified" } : c))
      );
      toast.success("Comment verified ✓");
    },
    onError: (e) => toast.error(e.message),
  });

  const rejectMut = trpc.bsDetector.adminRejectComment.useMutation({
    onSuccess: (_, vars) => {
      setComments((prev) =>
        prev.map((c) => (c.id === vars.commentId ? { ...c, verificationStatus: "rejected" } : c))
      );
      toast.success("Comment rejected");
    },
    onError: (e) => toast.error(e.message),
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-400">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">You must be signed in to access this page.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">💩 BS Detector — Admin Panel</h1>
            <p className="text-sm text-gray-500 mt-0.5">Review and verify commenter LinkedIn profiles</p>
          </div>
          <Button
            onClick={() => loadMut.mutate()}
            disabled={loadMut.isPending}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {loadMut.isPending ? "Loading..." : loaded ? "Refresh" : "Load Comments"}
          </Button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {!loaded && !loadMut.isPending && (
          <div className="text-center py-20">
            <AlertCircle className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-400">Click "Load Comments" to see all pending verifications.</p>
          </div>
        )}

        {loaded && comments.length === 0 && (
          <div className="text-center py-20">
            <CheckCircle2 className="w-10 h-10 text-green-400 mx-auto mb-3" />
            <p className="text-gray-500">No comments yet.</p>
          </div>
        )}

        {loaded && comments.length > 0 && (
          <>
            {/* Summary row */}
            <div className="flex gap-4 mb-6">
              <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 text-center">
                <div className="text-2xl font-bold text-gray-900">{comments.length}</div>
                <div className="text-xs text-gray-500">Total comments</div>
              </div>
              <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 text-center">
                <div className="text-2xl font-bold text-yellow-600">
                  {comments.filter((c) => c.verificationStatus === "unverified").length}
                </div>
                <div className="text-xs text-gray-500">Pending</div>
              </div>
              <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 text-center">
                <div className="text-2xl font-bold text-green-600">
                  {comments.filter((c) => c.verificationStatus === "verified").length}
                </div>
                <div className="text-xs text-gray-500">Verified</div>
              </div>
              <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 text-center">
                <div className="text-2xl font-bold text-red-500">
                  {comments.filter((c) => c.verificationStatus === "rejected").length}
                </div>
                <div className="text-xs text-gray-500">Rejected</div>
              </div>
            </div>

            {/* Comment table */}
            <div className="space-y-4">
              {comments.map((c) => (
                <Card key={c.id} className="border border-gray-200 shadow-none">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      {/* Left: profile + job info */}
                      <div className="flex-1 min-w-0">
                        {/* Profile being reviewed */}
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Profile</span>
                          <a
                            href={`https://www.linkedin.com/in/${c.profileLinkedinSlug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-semibold text-blue-600 hover:underline flex items-center gap-1"
                          >
                            {c.profileFullName ?? c.profileLinkedinSlug}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>

                        {/* Job entry */}
                        <div className="text-sm text-gray-700 mb-2">
                          <span className="font-medium">{c.jobEntryTitle}</span>
                          {c.jobEntryCompany && (
                            <span className="text-gray-500"> · {c.jobEntryCompany}</span>
                          )}
                        </div>

                        {/* Comment text */}
                        <p className="text-sm text-gray-800 bg-gray-50 rounded-md p-3 mb-3 border border-gray-100">
                          {c.commentText}
                        </p>

                        {/* Commenter info */}
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                          <span>
                            <span className="font-medium text-gray-700">Commenter:</span>{" "}
                            {c.authorName ?? "Unknown"}{" "}
                            {c.authorEmail && <span className="text-gray-400">({c.authorEmail})</span>}
                          </span>
                          <span>
                            <span className="font-medium text-gray-700">Relationship:</span>{" "}
                            {c.relationshipType === "same_company"
                              ? "Same company"
                              : `Different company (${c.commenterCompany || "not specified"})`}
                          </span>
                          {c.commenterLinkedinUrl && (
                            <a
                              href={c.commenterLinkedinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-blue-600 hover:underline flex items-center gap-1"
                            >
                              View their LinkedIn <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {!c.commenterLinkedinUrl && (
                            <span className="text-orange-500">No LinkedIn URL submitted</span>
                          )}
                        </div>
                      </div>

                      {/* Right: status + actions */}
                      <div className="flex flex-col items-end gap-3 flex-shrink-0">
                        {/* Current status */}
                        {c.verificationStatus === "verified" && (
                          <Badge className="bg-green-100 text-green-700 border-green-200 gap-1">
                            <ShieldCheck className="w-3 h-3" /> Verified
                          </Badge>
                        )}
                        {c.verificationStatus === "rejected" && (
                          <Badge className="bg-red-100 text-red-600 border-red-200 gap-1">
                            <XCircle className="w-3 h-3" /> Rejected
                          </Badge>
                        )}
                        {c.verificationStatus === "unverified" && (
                          <Badge variant="outline" className="text-yellow-600 border-yellow-300 gap-1">
                            <Circle className="w-3 h-3" /> Pending
                          </Badge>
                        )}

                        {/* Action buttons */}
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs border-green-300 text-green-700 hover:bg-green-50 gap-1"
                            onClick={() => verifyMut.mutate({ commentId: c.id })}
                            disabled={verifyMut.isPending || c.verificationStatus === "verified"}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs border-red-300 text-red-600 hover:bg-red-50 gap-1"
                            onClick={() => rejectMut.mutate({ commentId: c.id })}
                            disabled={rejectMut.isPending || c.verificationStatus === "rejected"}
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </Button>
                        </div>

                        <span className="text-xs text-gray-400">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
