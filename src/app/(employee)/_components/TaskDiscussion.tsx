"use client";

import { useEffect, useRef, useState } from "react";

/* ----------------------------- Types ----------------------------- */

export type TeamMember = {
  id: string;
  name: string;
  /** e.g. "Reviewer", "Data steward" */
  role?: string;
  /** Everyone listed here can read the discussion and download files. The rest must be granted explicitly. */
  canComment?: boolean;
  canAttach?: boolean;
  /** Can resolve or reopen the issue, remove anyone's files and add members */
  canManage?: boolean;
};

export type Attachment = {
  id: string;
  name: string;
  /** Bytes */
  size: number;
  uploadedBy: string;
  /** ISO date-time */
  uploadedAt: string;
  /** Direct download link, if you have one */
  url?: string;
};

export type DiscussionMessage = {
  id: string;
  authorId: string;
  /** ISO date-time */
  at: string;
  text: string;
  attachmentIds?: string[];
  /** Member ids who were notified */
  mentions?: string[];
};

export type IssueStatus = "open" | "resolved";

export type TaskIssue = {
  id: string;
  title: string;
  description?: string;
  status: IssueStatus;
};

export type SendPayload = {
  text: string;
  attachmentIds: string[];
  mentions: string[];
};

type Props = {
  task?: TaskIssue;
  /** People with access to this discussion. Anyone not listed cannot see it. */
  members?: TeamMember[];
  /** Team members who could be added by a manager */
  availableMembers?: TeamMember[];
  currentUserId?: string;
  attachments?: Attachment[];
  messages?: DiscussionMessage[];
  maxFileSizeMB?: number;
  acceptedExtensions?: string[];
  onUpload?: (file: File) => Promise<Attachment>;
  onRemoveAttachment?: (id: string) => Promise<void>;
  onDownload?: (attachment: Attachment) => void;
  onSendMessage?: (payload: SendPayload) => Promise<DiscussionMessage | void>;
  onAddMember?: (memberId: string) => Promise<void>;
  onChangeStatus?: (status: IssueStatus) => Promise<void>;
};

/* ---------------------------- Helpers ---------------------------- */

const NO_MEMBERS: TeamMember[] = [];
const NO_ATTACHMENTS: Attachment[] = [];
const NO_MESSAGES: DiscussionMessage[] = [];
const DEFAULT_EXTENSIONS = [
  "csv",
  "tsv",
  "xlsx",
  "xls",
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "txt",
  "docx",
];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const pad = (n: number) => String(n).padStart(2, "0");
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** Local time once the page has loaded; UTC date only before that, so server and browser agree */
function fmtDate(iso: string, local: boolean) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = local
    ? {
        y: d.getFullYear(),
        mo: d.getMonth(),
        d: d.getDate(),
        h: d.getHours(),
        mi: d.getMinutes(),
      }
    : {
        y: d.getUTCFullYear(),
        mo: d.getUTCMonth(),
        d: d.getUTCDate(),
        h: 0,
        mi: 0,
      };
  const date = `${p.d} ${MONTHS[p.mo]} ${p.y}`;
  return local ? `${date}, ${pad(p.h)}:${pad(p.mi)}` : date;
}

function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const initial = (name: string) => (name.trim()[0] ?? "?").toUpperCase();

const fieldClass =
  "w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400";
const btnSecondary =
  "rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";
const btnPrimary =
  "rounded-md bg-orange-500 px-5 py-2 text-sm font-semibold text-black hover:bg-orange-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 disabled:cursor-not-allowed disabled:opacity-40";

type UploadState = {
  id: string;
  name: string;
  state: "uploading" | "error";
  error?: string;
};

/* --------------------------- Component --------------------------- */

export default function TaskDiscussion({
  task,
  members: membersProp = NO_MEMBERS,
  availableMembers = NO_MEMBERS,
  currentUserId,
  attachments: attachmentsProp = NO_ATTACHMENTS,
  messages: messagesProp = NO_MESSAGES,
  maxFileSizeMB = 25,
  acceptedExtensions = DEFAULT_EXTENSIONS,
  onUpload,
  onRemoveAttachment,
  onDownload,
  onSendMessage,
  onAddMember,
  onChangeStatus,
}: Props) {
  const counter = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);

  // Starts from the props. Give the component a new `key` to load different data.
  const [members, setMembers] = useState(membersProp);
  const [attachments, setAttachments] = useState(attachmentsProp);
  const [messages, setMessages] = useState(messagesProp);
  const [status, setStatus] = useState<IssueStatus>(task?.status ?? "open");

  const [uploads, setUploads] = useState<UploadState[]>([]);
  const [staged, setStaged] = useState<string[]>([]);
  const [notify, setNotify] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [addId, setAddId] = useState("");
  const [addBusy, setAddBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [local, setLocal] = useState(false);

  useEffect(() => setLocal(true), []);
  useEffect(() => {
    if (listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length]);

  /* --------------------------- Permissions --------------------------- */

  const me = members.find((m) => m.id === currentUserId);
  const hasAccess = !!me;
  const resolved = status === "resolved";
  const canComment = !!me?.canComment && !resolved;
  const canAttach = !!me?.canAttach && !resolved;
  const canManage = !!me?.canManage;

  const nameOf = (id: string) =>
    members.find((m) => m.id === id)?.name ?? "Former member";
  const canRemove = (a: Attachment) =>
    canManage || (!!me?.canAttach && a.uploadedBy === currentUserId);
  const candidates = availableMembers.filter(
    (c) => !members.some((m) => m.id === c.id),
  );

  const accessLabel = (m: TeamMember) =>
    m.canManage
      ? "Manager"
      : m.canComment
        ? m.canAttach
          ? "Can comment and attach"
          : "Can comment"
        : "Read only";

  /* ------------------------------ Actions ------------------------------ */

  async function uploadFile(file: File): Promise<Attachment | null> {
    const uid = `up-${++counter.current}`;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const fail = (msg: string) => {
      setUploads((u) => [
        ...u,
        { id: uid, name: file.name, state: "error", error: msg },
      ]);
      return null;
    };

    if (!acceptedExtensions.includes(ext))
      return fail(
        `.${ext || "unknown"} files aren't allowed. Use ${acceptedExtensions.map((e) => `.${e}`).join(", ")}.`,
      );
    if (file.size > maxFileSizeMB * 1024 * 1024)
      return fail(`This file is larger than ${maxFileSizeMB} MB.`);

    setUploads((u) => [...u, { id: uid, name: file.name, state: "uploading" }]);
    try {
      const att: Attachment = onUpload
        ? await onUpload(file)
        : {
            id: `local-${++counter.current}`,
            name: file.name,
            size: file.size,
            uploadedBy: currentUserId ?? "",
            uploadedAt: new Date().toISOString(),
          };
      setAttachments((a) => [...a, att]);
      setUploads((u) => u.filter((x) => x.id !== uid));
      return att;
    } catch (e) {
      setUploads((u) =>
        u.map((x) =>
          x.id === uid
            ? {
                ...x,
                state: "error",
                error:
                  e instanceof Error ? e.message : "Upload failed. Try again.",
              }
            : x,
        ),
      );
      return null;
    }
  }

  async function handleFiles(files: FileList | null, toMessage: boolean) {
    if (!files || !canAttach) return;
    for (const file of Array.from(files)) {
      const att = await uploadFile(file);
      if (att && toMessage) setStaged((s) => [...s, att.id]);
    }
  }

  async function removeAttachment(a: Attachment) {
    setError(null);
    try {
      await onRemoveAttachment?.(a.id);
      setAttachments((list) => list.filter((x) => x.id !== a.id));
      setStaged((s) => s.filter((id) => id !== a.id));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The file could not be removed. Try again.",
      );
    }
  }

  async function send() {
    const body = text.trim();
    if (!canComment || sending || (!body && staged.length === 0)) return;
    setSending(true);
    setError(null);
    try {
      const payload: SendPayload = {
        text: body,
        attachmentIds: staged,
        mentions: notify,
      };
      const saved = await onSendMessage?.(payload);
      setMessages((m) => [
        ...m,
        saved ?? {
          id: `local-${++counter.current}`,
          authorId: currentUserId ?? "",
          at: new Date().toISOString(),
          text: body,
          attachmentIds: staged,
          mentions: notify,
        },
      ]);
      setText("");
      setStaged([]);
      setNotify([]);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Your message could not be sent. Try again.",
      );
    } finally {
      setSending(false);
    }
  }

  async function changeStatus(next: IssueStatus) {
    setStatusBusy(true);
    setError(null);
    try {
      await onChangeStatus?.(next);
      setStatus(next);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The status could not be changed. Try again.",
      );
    } finally {
      setStatusBusy(false);
    }
  }

  async function addMember() {
    const person = candidates.find((c) => c.id === addId);
    if (!person) return;
    setAddBusy(true);
    setError(null);
    try {
      await onAddMember?.(person.id);
      setMembers((m) => [...m, person]);
      setAddId("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The member could not be added. Try again.",
      );
    } finally {
      setAddBusy(false);
    }
  }

  /* ----------------------------- Derived UI ----------------------------- */

  const mode: "noAccess" | "resolved" | "viewOnly" | "active" = !hasAccess
    ? "noAccess"
    : resolved
      ? "resolved"
      : !me?.canComment
        ? "viewOnly"
        : "active";

  const headline = {
    noAccess: "You don't have access to this discussion",
    resolved: "This issue is resolved",
    viewOnly: "You can read this discussion but not reply",
    active: "Open discussion",
  }[mode];

  const subline = {
    noAccess:
      "Only the team members added to this issue can see its messages and files. Ask a manager to add you.",
    resolved: canManage
      ? "Reopen the issue if you need to continue the discussion."
      : "A manager can reopen it if the discussion needs to continue.",
    viewOnly: "Ask a manager for comment access if you need to take part.",
    active: `Only the ${plural(members.length, "person", "people")} listed here can see these messages and files.`,
  }[mode];

  const tone = {
    noAccess: "border-red-500/50 bg-red-500/10 text-red-300",
    resolved: "border-zinc-600 bg-zinc-900 text-zinc-200",
    viewOnly: "border-yellow-400/50 bg-yellow-400/10 text-yellow-200",
    active: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  }[mode];

  const downloadControl = (a: Attachment, cls: string, label?: string) => {
    const content = label ?? a.name;
    if (a.url)
      return (
        <a href={a.url} download={a.name} className={cls}>
          {content}
        </a>
      );
    if (onDownload)
      return (
        <button type="button" onClick={() => onDownload(a)} className={cls}>
          {content}
        </button>
      );
    return <span className={cls}>{content}</span>;
  };

  /* ------------------------------- UI ------------------------------- */

  return (
    <section
      aria-label="Task discussion"
      className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-orange-500/30 bg-black p-5 text-zinc-100 sm:p-8"
    >
      {/* Issue header */}
      {hasAccess && task && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-white">{task.title}</h2>
              <span
                className={`rounded px-2 py-0.5 text-xs font-medium ${resolved ? "bg-zinc-700/60 text-zinc-200" : "bg-orange-500/20 text-orange-300"}`}
              >
                {resolved ? "Resolved" : "Open"}
              </span>
            </div>
            {task.description && (
              <p className="mt-1 max-w-2xl text-sm text-zinc-400">
                {task.description}
              </p>
            )}
          </div>
          {canManage && onChangeStatus && (
            <button
              type="button"
              disabled={statusBusy}
              onClick={() => changeStatus(resolved ? "open" : "resolved")}
              className={btnSecondary}
            >
              {statusBusy
                ? "Saving…"
                : resolved
                  ? "Reopen issue"
                  : "Mark as resolved"}
            </button>
          )}
        </div>
      )}

      <div
        className={`rounded-xl border px-5 py-4 ${tone}`}
        role={mode === "noAccess" ? "alert" : "status"}
      >
        <p className="text-lg font-semibold sm:text-xl">{headline}</p>
        <p className="mt-0.5 text-sm opacity-80">{subline}</p>
      </div>

      {error && (
        <p className="mt-3 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      {hasAccess && (
        <div className="mt-6 grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          {/* Thread + composer */}
          <div className="flex min-w-0 flex-col">
            <h3 className="text-base font-semibold text-white">
              Discussion{" "}
              <span className="ml-1 text-sm font-normal text-zinc-400">
                ({messages.length})
              </span>
            </h3>

            <div
              ref={listRef}
              className="mt-3 max-h-[28rem] min-h-[10rem] overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 p-4"
            >
              {messages.length === 0 ? (
                <p className="py-6 text-center text-sm text-zinc-500">
                  No messages yet. Describe the issue to start the discussion.
                </p>
              ) : (
                <ul className="space-y-5">
                  {messages.map((m) => {
                    const mine = m.authorId === currentUserId;
                    const author = members.find((x) => x.id === m.authorId);
                    return (
                      <li key={m.id} className="flex gap-3">
                        <span
                          aria-hidden="true"
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${mine ? "bg-orange-500 text-black" : "bg-zinc-800 text-zinc-200"}`}
                        >
                          {initial(nameOf(m.authorId))}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-x-2 text-sm">
                            <span className="font-medium text-white">
                              {mine ? "You" : nameOf(m.authorId)}
                            </span>
                            {author?.role && (
                              <span className="text-xs text-zinc-500">
                                {author.role}
                              </span>
                            )}
                            <span className="text-xs text-zinc-500">
                              {fmtDate(m.at, local)}
                            </span>
                          </p>
                          {m.text && (
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-zinc-200">
                              {m.text}
                            </p>
                          )}

                          {(m.attachmentIds?.length ?? 0) > 0 && (
                            <ul className="mt-2 flex flex-wrap gap-2">
                              {m.attachmentIds!.map((id) => {
                                const a = attachments.find((x) => x.id === id);
                                return a ? (
                                  <li key={id}>
                                    {downloadControl(
                                      a,
                                      "inline-block max-w-[16rem] truncate rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-orange-300 hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400",
                                    )}
                                  </li>
                                ) : (
                                  <li
                                    key={id}
                                    className="rounded-md border border-zinc-800 px-2.5 py-1 text-xs italic text-zinc-600"
                                  >
                                    File removed
                                  </li>
                                );
                              })}
                            </ul>
                          )}

                          {(m.mentions?.length ?? 0) > 0 && (
                            <p className="mt-1.5 text-xs text-zinc-500">
                              Notified: {m.mentions!.map(nameOf).join(", ")}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Composer */}
            {canComment ? (
              <div className="mt-4">
                <label
                  htmlFor="discussion-message"
                  className="text-sm font-medium text-white"
                >
                  Add to the discussion
                </label>
                <textarea
                  id="discussion-message"
                  rows={3}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  placeholder="What's the issue, and what do you need?"
                  className={`${fieldClass} mt-1.5`}
                />

                {members.filter((m) => m.id !== currentUserId).length > 0 && (
                  <fieldset className="mt-3">
                    <legend className="text-xs text-zinc-400">
                      Notify (only people with access are listed)
                    </legend>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {members
                        .filter((m) => m.id !== currentUserId)
                        .map((m) => {
                          const on = notify.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              aria-pressed={on}
                              onClick={() =>
                                setNotify((n) =>
                                  on
                                    ? n.filter((x) => x !== m.id)
                                    : [...n, m.id],
                                )
                              }
                              className={`rounded-full border px-3 py-1 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                                on
                                  ? "border-orange-500 bg-orange-500/15 text-orange-200"
                                  : "border-zinc-700 text-zinc-300 hover:border-orange-500/50"
                              }`}
                            >
                              {m.name}
                            </button>
                          );
                        })}
                    </div>
                  </fieldset>
                )}

                {staged.length > 0 && (
                  <ul
                    className="mt-3 flex flex-wrap gap-2"
                    aria-label="Files attached to this message"
                  >
                    {staged.map((id) => {
                      const a = attachments.find((x) => x.id === id);
                      if (!a) return null;
                      return (
                        <li
                          key={id}
                          className="flex items-center gap-2 rounded-md border border-orange-500/40 bg-orange-500/10 px-2.5 py-1 text-xs text-orange-200"
                        >
                          <span className="max-w-[12rem] truncate">
                            {a.name}
                          </span>
                          <button
                            type="button"
                            aria-label={`Detach ${a.name} from this message`}
                            onClick={() =>
                              setStaged((s) => s.filter((x) => x !== id))
                            }
                            className="text-orange-300 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                          >
                            ✕
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    {canAttach && (
                      <>
                        <input
                          ref={composerInputRef}
                          type="file"
                          multiple
                          accept={acceptedExtensions
                            .map((e) => `.${e}`)
                            .join(",")}
                          className="sr-only"
                          aria-label="Attach files to this message"
                          onChange={(e) => {
                            handleFiles(e.target.files, true);
                            e.target.value = "";
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => composerInputRef.current?.click()}
                          className={btnSecondary}
                        >
                          Attach file
                        </button>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={send}
                    disabled={sending || (!text.trim() && staged.length === 0)}
                    className={btnPrimary}
                  >
                    {sending ? "Sending…" : "Send message"}
                  </button>
                </div>
                <p className="mt-2 text-xs text-zinc-500">
                  Press Ctrl+Enter (Cmd+Enter on Mac) to send.
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-zinc-500">
                {resolved
                  ? "Replies are turned off while this issue is resolved."
                  : "You have read-only access to this discussion."}
              </p>
            )}
          </div>

          {/* Side panel */}
          <div className="min-w-0 space-y-8">
            {/* Source files */}
            <div>
              <h3 className="text-base font-semibold text-white">
                Source files{" "}
                <span className="ml-1 text-sm font-normal text-zinc-400">
                  ({attachments.length})
                </span>
              </h3>

              {canAttach && (
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    handleFiles(e.dataTransfer.files, false);
                  }}
                  className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-orange-400 ${
                    dragging
                      ? "border-orange-400 bg-orange-500/10"
                      : "border-zinc-700 hover:border-orange-500/60"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={acceptedExtensions.map((e) => `.${e}`).join(",")}
                    className="sr-only"
                    onChange={(e) => {
                      handleFiles(e.target.files, false);
                      e.target.value = "";
                    }}
                  />
                  <span className="text-sm font-medium text-white">
                    Drop source files or click to browse
                  </span>
                  <span className="mt-1 text-xs text-zinc-500">
                    Up to {maxFileSizeMB} MB each
                  </span>
                </label>
              )}

              {uploads.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {uploads.map((u) => (
                    <li
                      key={u.id}
                      className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${u.state === "error" ? "border-red-500/40 text-red-300" : "border-zinc-800 text-zinc-300"}`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {u.name}
                        </span>
                        <span className="block">
                          {u.state === "uploading" ? "Uploading…" : u.error}
                        </span>
                      </span>
                      {u.state === "error" && (
                        <button
                          type="button"
                          onClick={() =>
                            setUploads((x) => x.filter((y) => y.id !== u.id))
                          }
                          className="shrink-0 text-zinc-300 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                          aria-label={`Dismiss error for ${u.name}`}
                        >
                          Dismiss
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {attachments.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-500">
                  No files attached yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-zinc-800">
                  {attachments.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between gap-3 px-3 py-3"
                    >
                      <div className="min-w-0">
                        {downloadControl(
                          a,
                          "block truncate text-sm font-medium text-white hover:text-orange-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400",
                        )}
                        <p className="mt-0.5 truncate text-xs text-zinc-500">
                          {fmtSize(a.size)}, added by{" "}
                          {a.uploadedBy === currentUserId
                            ? "you"
                            : nameOf(a.uploadedBy)}
                          , {fmtDate(a.uploadedAt, local)}
                        </p>
                      </div>
                      {canRemove(a) && !resolved && (
                        <button
                          type="button"
                          onClick={() => removeAttachment(a)}
                          aria-label={`Remove ${a.name}`}
                          className="shrink-0 rounded-md px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* People */}
            <div>
              <h3 className="text-base font-semibold text-white">
                People with access{" "}
                <span className="ml-1 text-sm font-normal text-zinc-400">
                  ({members.length})
                </span>
              </h3>
              <ul className="mt-3 divide-y divide-zinc-800 rounded-xl border border-zinc-800">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 px-3 py-3">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-sm font-semibold text-zinc-200"
                    >
                      {initial(m.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {m.name}
                        {m.id === currentUserId && (
                          <span className="ml-2 text-xs font-normal text-zinc-500">
                            You
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-zinc-500">
                        {m.role ? `${m.role}, ` : ""}
                        {accessLabel(m)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              {canManage && onAddMember && candidates.length > 0 && (
                <div className="mt-3 flex gap-2">
                  <label htmlFor="add-member" className="sr-only">
                    Add a team member
                  </label>
                  <select
                    id="add-member"
                    value={addId}
                    onChange={(e) => setAddId(e.target.value)}
                    className={fieldClass}
                  >
                    <option value="">Add a team member</option>
                    {candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.role ? `, ${c.role}` : ""}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addMember}
                    disabled={!addId || addBusy}
                    className={btnSecondary}
                  >
                    {addBusy ? "Adding…" : "Add"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
