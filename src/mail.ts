import { execFile } from "node:child_process";

/**
 * 읽기 전용 로컬 macOS 앱 브리지 (Mail / Outlook / Safari / Finder).
 *
 * 왜 여기 두나:
 * 1. 애플 기본 단축어에는 '메일 보내기(sendemail)'만 있고 '받은편지함 읽기' 동작이 없다.
 * 2. 사내망 Outlook이나 웹메일을 위해 로그인된 브라우저 세션을 원격 에이전트에 통째로 터널링하면,
 *    외부 메일의 프롬프트 인젝션 한 통이 메일 발송·삭제·사내 인트라넷 조작으로 이어질 수 있다.
 * 3. 아래 스크립트는 **발송·삭제·이동·답장·전달·클릭·폼 제출 코드가 아예 없는 단방향 읽기 쿼리**만 실행하며,
 *    모든 사용자 입력은 문자열 보간 없이 `argv`로만 전달해 스크립트 인젝션을 원천 차단한다.
 */

export const APPLE_MAIL_READ_SCRIPT = `
on run argv
  set unreadOnly to (item 1 of argv) is "true"
  set maxCount to (item 2 of argv) as integer
  set searchQuery to item 3 of argv
  set bodyLimit to (item 4 of argv) as integer

  tell application "Mail"
    if unreadOnly then
      set msgs to (every message of inbox whose read status is false)
    else
      set msgs to (messages of inbox)
    end if
    set outLines to {}
    set matched to 0
    repeat with m in msgs
      if matched >= maxCount then exit repeat
      set subj to ""
      set sndr to ""
      set dtStr to ""
      set previewText to ""
      set isRead to true
      try
        set subj to (subject of m as text)
        set sndr to (sender of m as text)
        set dtStr to (date received of m as string)
        set isRead to (read status of m)
      end try
      set includeMsg to true
      if searchQuery is not "" then
        ignoring case
          if (subj does not contain searchQuery) and (sndr does not contain searchQuery) then
            set includeMsg to false
          end if
        end ignoring
      end if
      if includeMsg then
        try
          set rawBody to (content of m as text)
          if (length of rawBody) > bodyLimit then
            set previewText to (text 1 thru bodyLimit of rawBody) & "…"
          else
            set previewText to rawBody
          end if
        end try
        set flagText to "[읽음]"
        if not isRead then set flagText to "[안읽음]"
        set end of outLines to flagText & " " & dtStr & " | " & sndr & " | " & subj & linefeed & previewText
        set matched to matched + 1
      end if
    end repeat
    if matched is 0 then return "(조건에 맞는 메일 없음 — Mail.app)"
    set AppleScript's text item delimiters to (linefeed & "---" & linefeed)
    return ("Mail.app " & matched & "통" & linefeed & "---" & linefeed) & (outLines as text)
  end tell
end run
`;

export const OUTLOOK_READ_SCRIPT = `
on run argv
  set unreadOnly to (item 1 of argv) is "true"
  set maxCount to (item 2 of argv) as integer
  set searchQuery to item 3 of argv
  set bodyLimit to (item 4 of argv) as integer

  tell application "Microsoft Outlook"
    set msgs to messages of inbox
    set outLines to {}
    set matched to 0
    repeat with m in msgs
      if matched >= maxCount then exit repeat
      set isRead to (is read of m)
      if (not unreadOnly) or (not isRead) then
        set subj to (subject of m as text)
        set sndrObj to sender of m
        set sndr to ""
        try
          set sndr to (address of sndrObj as text)
        end try
        set dtStr to (time received of m as string)
        set includeMsg to true
        if searchQuery is not "" then
          ignoring case
            if (subj does not contain searchQuery) and (sndr does not contain searchQuery) then
              set includeMsg to false
            end if
          end ignoring
        end if
        if includeMsg then
          set rawBody to ""
          try
            set rawBody to (plain text content of m as text)
          end try
          if (length of rawBody) > bodyLimit then
            set rawBody to (text 1 thru bodyLimit of rawBody) & "…"
          end if
          set flagText to "[읽음]"
          if not isRead then set flagText to "[안읽음]"
          set end of outLines to flagText & " " & dtStr & " | " & sndr & " | " & subj & linefeed & rawBody
          set matched to matched + 1
        end if
      end if
    end repeat
    if matched is 0 then return "(조건에 맞는 메일 없음 — Microsoft Outlook)"
    set AppleScript's text item delimiters to (linefeed & "---" & linefeed)
    return ("Outlook " & matched & "통" & linefeed & "---" & linefeed) & (outLines as text)
  end tell
end run
`;

export const SAFARI_TAB_SCRIPT = `
on run argv
  set bodyLimit to (item 1 of argv) as integer
  tell application "System Events"
    if not (exists process "Safari") then return "(Safari가 열려 있지 않아요)"
  end tell
  tell application "Safari"
    if (count of windows) is 0 then return "(열린 Safari 창이 없어요)"
    set t to current tab of front window
    set pageTitle to (name of t as text)
    set pageUrl to (URL of t as text)
    set pageBody to ""
    try
      set rawText to (text of t as text)
      if (length of rawText) > bodyLimit then
        set pageBody to (text 1 thru bodyLimit of rawText) & "…"
      else
        set pageBody to rawText
      end if
    end try
    return "제목: " & pageTitle & linefeed & "주소: " & pageUrl & linefeed & linefeed & pageBody
  end tell
end run
`;

export const FINDER_SELECTION_SCRIPT = `
on run
  tell application "Finder"
    set sel to selection
    if (count of sel) is 0 then return "(Finder에서 선택된 파일이 없어요)"
    set outLines to {}
    set idx to 0
    repeat with f in sel
      if idx >= 30 then exit repeat
      set p to POSIX path of (f as alias)
      set nm to name of f
      set knd to kind of f
      set end of outLines to nm & " (" & knd & ") — " & p
      set idx to idx + 1
    end repeat
    set AppleScript's text item delimiters to linefeed
    return (idx & "개 선택됨" & linefeed) & (outLines as text)
  end tell
end run
`;

function runOsa(script: string, args: string[], timeoutMs = 20_000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("/usr/bin/osascript", ["-e", script, ...args], { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const msg = (stderr || err.message || "osascript 실행 실패").trim();
        reject(new Error(msg));
        return;
      }
      resolve((stdout ?? "").trim());
    });
  });
}

function isOutlookRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile("/usr/bin/pgrep", ["-x", "Microsoft Outlook"], { timeout: 3_000 }, (err) => {
      resolve(!err);
    });
  });
}

export async function readMail(opts: {
  app?: "auto" | "mail" | "outlook";
  unreadOnly?: boolean;
  limit?: number;
  query?: string;
  bodyChars?: number;
}): Promise<string> {
  const mode = opts.app ?? "auto";
  const unreadOnly = opts.unreadOnly ?? true;
  const limit = Math.max(1, Math.min(opts.limit ?? 10, 30));
  const query = (opts.query ?? "").slice(0, 120);
  const bodyChars = Math.max(80, Math.min(opts.bodyChars ?? 400, 2000));
  const useOutlook = mode === "outlook" || (mode === "auto" && (await isOutlookRunning()));
  if (useOutlook && !(await isOutlookRunning())) {
    throw new Error("Microsoft Outlook이 실행 중이 아니에요. Outlook을 먼저 열거나 app='mail'을 지정하세요.");
  }
  const script = useOutlook ? OUTLOOK_READ_SCRIPT : APPLE_MAIL_READ_SCRIPT;
  return runOsa(script, [String(unreadOnly), String(limit), query, String(bodyChars)], 25_000);
}

export async function readSafariTab(bodyChars = 1500): Promise<string> {
  const limit = Math.max(200, Math.min(bodyChars, 6000));
  return runOsa(SAFARI_TAB_SCRIPT, [String(limit)], 15_000);
}

export async function readFinderSelection(): Promise<string> {
  return runOsa(FINDER_SELECTION_SCRIPT, [], 10_000);
}
