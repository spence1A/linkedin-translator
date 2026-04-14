import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  Circle,
  AlertCircle,
  ArrowLeft,
  History,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Mail,
  User,
  Users,
  Crown,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";

type Tab = "comments" | "translations" | "users";

export default function AdminBsDetector() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>("comments");
  const [comments, setComments] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [expandedUser, setExpandedUser] = useState<number | null>(null);

  const { data: allUsers, isLoading: usersLoading, refetch: refetchUsers } = trpc.admin.listAllUsers.useQuery(
    undefined,
    { enabled: activeTab === "users" && !!user }
  );
  const updateRoleMut = trpc.admin.updateUserRole.useMutation({
    onSuccess: () => {
      toast.success("Role updated");
      refetchUsers();
    },
    onError: (e) => toast.error(e.message),
  });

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

  // Translation history tab
  const { data: usersWithHistory, isLoading: histLoading } = trpc.admin.listUsersWithHistory.useQuery(
    undefined,
    { enabled: activeTab === "translations" && !!user }
  );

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
        <div className="max-w-6xl mx-auto">
          <div className="mb-3">
            <Link
              href="/bs-detector"
              className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to BS Detector
            </Link>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-900">💩 BS Detector — Admin Panel</h1>
              <p className="text-sm text-gray-500 mt-0.5">Review comments and translation history</p>
            </div>
            {activeTab === "comments" && (
              <Button
                onClick={() => loadMut.mutate()}
                disabled={loadMut.isPending}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {loadMut.isPending ? "Loading..." : loaded ? "Refresh" : "Load Comments"}
              </Button>
            )}
          </div>
          {/* Tabs */}
          <div className="flex gap-1 mt-4 border-b border-gray-200">
            <button
              onClick={() => setActiveTab("comments")}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
                activeTab === "comments"
                  ? "border-red-500 text-red-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              Comments
              {loaded && (
                <span className="ml-1 bg-gray-100 text-gray-600 text-xs rounded-full px-1.5 py-0.5">
                  {comments.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("translations")}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
                activeTab === "translations"
                  ? "border-red-500 text-red-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <History className="w-4 h-4" />
              Translation History
              {usersWithHistory && (
                <span className="ml-1 bg-gray-100 text-gray-600 text-xs rounded-full px-1.5 py-0.5">
                  {usersWithHistory.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("users")}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
                activeTab === "users"
                  ? "border-red-500 text-red-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <Users className="w-4 h-4" />
              Users
              {allUsers && (
                <span className="ml-1 bg-gray-100 text-gray-600 text-xs rounded-full px-1.5 py-0.5">
                  {allUsers.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* ── Comments Tab ── */}
        {activeTab === "comments" && (
          <>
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
                    <div className="text-xs text-gray-500">Total</div>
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
                {/* Comment cards */}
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
                            {/* Commenter info — highlighted box */}
                            <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 space-y-1.5">
                              <div className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-1.5">
                                Commenter Details
                              </div>
                              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-gray-700">
                                <span className="flex items-center gap-1.5">
                                  <User className="w-3 h-3 text-blue-400 flex-shrink-0" />
                                  <span className="font-medium">Name:</span>{" "}
                                  {c.authorName ?? <span className="text-gray-400 italic">Unknown</span>}
                                </span>
                                <span className="flex items-center gap-1.5">
                                  <Mail className="w-3 h-3 text-blue-400 flex-shrink-0" />
                                  <span className="font-medium">Email:</span>{" "}
                                  {c.authorEmail ? (
                                    <a href={`mailto:${c.authorEmail}`} className="text-blue-600 hover:underline">
                                      {c.authorEmail}
                                    </a>
                                  ) : (
                                    <span className="text-gray-400 italic">Not available</span>
                                  )}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-gray-700">
                                <span>
                                  <span className="font-medium">Relationship:</span>{" "}
                                  {c.relationshipType === "same_company"
                                    ? "Same company"
                                    : `Different company (${c.commenterCompany || "not specified"})`}
                                </span>
                                {c.commenterLinkedinUrl ? (
                                  <a
                                    href={c.commenterLinkedinUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-medium text-blue-600 hover:underline flex items-center gap-1"
                                  >
                                    View their LinkedIn <ExternalLink className="w-3 h-3" />
                                  </a>
                                ) : (
                                  <span className="text-orange-500">No LinkedIn URL submitted</span>
                                )}
                              </div>
                            </div>
                          </div>
                          {/* Right: status + actions */}
                          <div className="flex flex-col items-end gap-3 flex-shrink-0">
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
          </>
        )}

        {/* ── Translation History Tab ── */}
        {activeTab === "translations" && (
          <>
            {histLoading && (
              <div className="text-center py-20">
                <p className="text-gray-400">Loading translation history...</p>
              </div>
            )}
            {!histLoading && (!usersWithHistory || usersWithHistory.length === 0) && (
              <div className="text-center py-20">
                <History className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-400">No translation history yet.</p>
              </div>
            )}
            {!histLoading && usersWithHistory && usersWithHistory.length > 0 && (
              <div className="space-y-3">
                <p className="text-sm text-gray-500 mb-4">
                  {usersWithHistory.length} user{usersWithHistory.length !== 1 ? "s" : ""} have used the translator.
                </p>
                {usersWithHistory.map((u) => (
                  <UserHistoryRow
                    key={u.userId}
                    userData={u}
                    expanded={expandedUser === u.userId}
                    onToggle={() => setExpandedUser(expandedUser === u.userId ? null : u.userId)}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Users Tab ── */}
        {activeTab === "users" && (
          <>
            {usersLoading && (
              <div className="text-center py-20">
                <p className="text-gray-400">Loading users...</p>
              </div>
            )}
            {!usersLoading && allUsers && (
              <>
                <p className="text-sm text-gray-500 mb-4">
                  {allUsers.length} user{allUsers.length !== 1 ? "s" : ""} total
                  {" · "}
                  {allUsers.filter(u => u.role === "admin").length} admin{allUsers.filter(u => u.role === "admin").length !== 1 ? "s" : ""}
                </p>
                <div className="space-y-2">
                  {allUsers.map((u) => (
                    <Card key={u.id} className="border border-gray-200 shadow-none">
                      <CardContent className="px-5 py-3 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                            u.role === "admin" ? "bg-yellow-100 text-yellow-700" : "bg-gray-100 text-gray-600"
                          }`}>
                            {u.role === "admin"
                              ? <Crown className="w-4 h-4" />
                              : (u.name ?? u.email ?? "?").charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-gray-900">
                                {u.name ?? <span className="text-gray-400 italic">No name</span>}
                              </span>
                              {u.role === "admin" && (
                                <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200 text-xs">
                                  <Crown className="w-3 h-3 mr-1" />Admin
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5 flex-wrap">
                              <span className="flex items-center gap-1">
                                <Mail className="w-3 h-3" />
                                {u.email ? (
                                  <a href={`mailto:${u.email}`} className="hover:text-blue-600 hover:underline">{u.email}</a>
                                ) : (
                                  <span className="italic">No email</span>
                                )}
                              </span>
                              <span className="text-gray-300">·</span>
                              <span>ID #{u.id}</span>
                              {u.lastSignedIn && (
                                <>
                                  <span className="text-gray-300">·</span>
                                  <span>Last seen {new Date(u.lastSignedIn).toLocaleDateString()}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {u.role === "user" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 border-yellow-300 text-yellow-700 hover:bg-yellow-50"
                              disabled={updateRoleMut.isPending}
                              onClick={() => updateRoleMut.mutate({ userId: u.id, role: "admin" })}
                            >
                              <Crown className="w-3 h-3 mr-1" />Make Admin
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 border-gray-300 text-gray-600 hover:bg-gray-50"
                              disabled={updateRoleMut.isPending || u.id === user?.id}
                              onClick={() => updateRoleMut.mutate({ userId: u.id, role: "user" })}
                            >
                              <Shield className="w-3 h-3 mr-1" />Demote
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function UserHistoryRow({
  userData,
  expanded,
  onToggle,
}: {
  userData: { userId: number; name: string | null; email: string | null; count: number };
  expanded: boolean;
  onToggle: () => void;
}) {
  const { data: history, isLoading } = trpc.admin.getUserHistory.useQuery(
    { userId: userData.userId, limit: 20 },
    { enabled: expanded }
  );

  return (
    <Card className="border border-gray-200 shadow-none overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-sm flex-shrink-0">
            {(userData.name ?? userData.email ?? "?").charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">
              {userData.name ?? <span className="text-gray-400 italic">No name</span>}
            </div>
            <div className="flex items-center gap-1 text-xs text-gray-500">
              <Mail className="w-3 h-3" />
              {userData.email ?? <span className="italic">No email</span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="text-xs text-gray-600">
            {userData.count} translation{userData.count !== 1 ? "s" : ""}
          </Badge>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          )}
        </div>
      </button>
      {expanded && (
        <div className="border-t border-gray-100 bg-gray-50 px-5 py-4">
          {isLoading && <p className="text-sm text-gray-400">Loading...</p>}
          {!isLoading && history && history.length === 0 && (
            <p className="text-sm text-gray-400">No translations found.</p>
          )}
          {!isLoading && history && history.length > 0 && (
            <div className="space-y-3">
              {history.map((t) => (
                <div key={t.id} className="bg-white border border-gray-200 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-2">
                    <Badge
                      className={
                        t.direction === "to_linkedin"
                          ? "bg-blue-100 text-blue-700 border-blue-200 text-xs"
                          : "bg-orange-100 text-orange-700 border-orange-200 text-xs"
                      }
                    >
                      {t.direction === "to_linkedin" ? "Real Talk → LinkedIn" : "LinkedIn → Real Talk"}
                    </Badge>
                    <span className="text-xs text-gray-400">
                      {new Date(t.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs font-medium text-gray-500 mb-1">Input</div>
                      <p className="text-xs text-gray-700 line-clamp-3 bg-gray-50 rounded p-2 border border-gray-100">
                        {t.inputText}
                      </p>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-gray-500 mb-1">Output</div>
                      <p className="text-xs text-gray-700 line-clamp-3 bg-gray-50 rounded p-2 border border-gray-100">
                        {t.outputText}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
