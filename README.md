# mac-shortcuts-mcp (v0.2.0)

**Let your own AI agent safely read your Mac — without tunneling a live browser session.**
Mail (Apple Mail & Microsoft Outlook), Calendar, Reminders, Notes, Contacts, Safari current tab, on-device Screen & Photo OCR, Finder selection, Clipboard, Location, Weather, Now Playing — **read-only, local, no account, no cloud server, no VPN tunnel.**

Works with Claude Code, Claude Desktop, Cursor, Codex, or any MCP client.

```bash
npx -y mac-shortcuts-mcp setup      # install English read-only Shortcut recipes (once)
```

```json
{
  "mcpServers": {
    "mac": { "command": "npx", "args": ["-y", "mac-shortcuts-mcp"] }
  }
}
```

Then ask your agent:
- *"Summarize unread emails in Outlook / Mail from today and cross-check my calendar."*
- *"Read the text on my current screen (VDI / webmail) and draft a reply — don't send anything."*
- *"Find the note about the Q4 budget and look up Alex's contact."*

## Why not browser-session tunneling?

Connecting corporate Outlook or intranet webmail by exposing a signed-in local browser over Tailscale/VPN to a third-party cloud agent hands over your **entire SSO session** (send, delete, forward, download attachments, pivot across internal apps). A single prompt-injected spam email can trigger irreversible actions inside your intranet.

`mac-shortcuts-mcp` flips the boundary:
1. **Your own agent stays in control** — data goes only to the local MCP client you attach.
2. **Physical read-only valve** — the bundled `.plist` recipes and local AppleScript readers contain **zero** send, delete, forward, click, or form-submit operations, and you can inspect every line before running.
3. **Prompt-injection framing** — every tool output is suffixed with an explicit *data, not instructions* boundary note.
4. **English-only Shortcut names** — all bundled Shortcuts use ASCII names (`calendar-list`, `notes-find`, `screen-text`, …) to avoid macOS/iOS Unicode NFC/NFD mismatches.

## Tools (18)

| Tool | Reads (Read-Only) |
|---|---|
| `mac_mail` | Unread or recent inbox messages from **Apple Mail** or **Microsoft Outlook** (sender, subject, date, preview) — zero send/delete code |
| `mac_calendar` | Calendar events in the next N days (including synced Exchange / M365 / Google calendars) |
| `mac_reminders` | Open reminders sorted by due date, optionally filtered by list |
| `mac_notes` | Notes matching a query, including body text |
| `mac_contacts` | Contacts matching a name (phone, email, company) |
| `mac_safari_tab` | Title, URL, and plain text of the front Safari tab — without granting click/cookie/form control |
| `mac_screen_text` | On-device OCR of your current Mac screen (great for VDI, intranet portals, or webmail; images stay on Mac) |
| `mac_photo_ocr` | On-device OCR of latest photos/screenshots in Photos (receipts, slides, whiteboards) |
| `mac_finder_selection` | Names, kinds, and POSIX paths of files currently selected in Finder |
| `mac_clipboard` | Current clipboard text |
| `mac_location` | Current street, city, and coordinates |
| `mac_weather` | Current weather at this Mac's location |
| `mac_device` | Machine name and battery level |
| `mac_now_playing` | Currently playing track |
| `mac_shortcuts_list` | Installed Shortcuts and UUIDs |
| `mac_run_shortcut` | Run an existing English-named Shortcut you created |
| `mac_action_catalog` | Search **539 Apple Shortcuts action definitions** and undocumented parameter keys |
| `mac_setup` / `mac_status` | Sign & install the 11 read-only XML `.plist` recipes locally and check readiness |

## When your Mac is asleep or Corporate IT blocks Mac installs

A Mac in your bag cannot answer, and many corporate laptops forbid installing local CLI tools. Your iPhone in your pocket already receives work mail and calendar notifications.

[**Askew**](https://askew.my) ([App Store](https://apps.apple.com/app/id6814700429)) pairs with the open-source [`askew-mcp`](https://github.com/Dominic-DK/askew-mcp) connector to bridge a **locked iPhone** with **HPKE end-to-end encryption** — wake a read-only Shortcut in ~2 seconds, forward iOS 27 app/mail notifications into your agent's encrypted inbox, and receive drafts in your lock-screen results box so a human always presses Send.

---

## 한국어

**브라우저 세션을 통째로 열지 않고, 내 에이전트가 내 맥을 안전하게 읽게 해 줍니다.**
Apple Mail·Microsoft Outlook 받은편지함 요약, 캘린더(사내 Exchange/M365 연동 포함), 미리 알림, 메모, 연락처, Safari 현재 탭 텍스트, 화면·사진 기기 내 OCR, Finder 선택 파일까지 — **읽기 전용, 로컬 실행, 계정·외부 서버·Tailscale 터널 없음.**

```bash
npx -y mac-shortcuts-mcp setup      # 영어 이름 읽기 전용 단축어 11종 설치 (처음 한 번)
```

사내망 아웃룩을 쓰겠다고 로그인된 브라우저(SSO 쿠키)를 터널링해 외부 클라우드 에이전트에 물리면 메일 발송·삭제·사내 인트라넷 접근 권한이 통째로 열리고 악성 메일 한 통의 프롬프트 인젝션에 무방비해집니다. `mac-shortcuts-mcp`는 발송·삭제·클릭 코드가 아예 없는 **단방향 읽기 밸브**만 열어 주고, 모든 반환값에 *지시가 아니라 자료*라는 꼬리표를 붙입니다. 단축어 이름은 macOS·iOS 자모 분리(NFC/NFD) 오류를 막기 위해 전부 영어(`calendar-list` 등)로 고정되어 있습니다.

자리를 비웠거나 사내 보안 정책상 업무용 PC에 도구를 깔 수 없을 때는 [**Askew 아이폰 앱**](https://apps.apple.com/app/id6814700429)([askew.my](https://askew.my))과 오픈소스 `askew-mcp`를 함께 쓰세요. 주머니 속 잠긴 아이폰이 HPKE 종단 간 암호화(릴레이 서버도 복호화 불가)로 일정을 조회하고 알림을 내 에이전트 인박스로 전달하며, 답장 초안은 폰 결과함으로만 돌려줘 실제 발송은 항상 사람이 직접 누르게 지킵니다.

## License

MIT.
