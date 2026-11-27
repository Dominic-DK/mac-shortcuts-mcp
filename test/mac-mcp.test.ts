import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { search, render, actions } from "../src/catalog.js";
import { bundledRecipes } from "../src/install.js";
import { list, resolve } from "../src/shortcuts.js";
import { RECIPE_SHORTCUT_NAMES, calendarRangePayload } from "../src/index.js";
import { APPLE_MAIL_READ_SCRIPT, OUTLOOK_READ_SCRIPT, SAFARI_TAB_SCRIPT, FINDER_SELECTION_SCRIPT } from "../src/mail.js";

const onMac = process.platform === "darwin";

test("동작 카탈로그: 표본이 실제 키를 준다", async () => {
  const all = await actions();
  assert.ok(all.length > 400, `동작이 ${all.length}개뿐이다`);
  const ev = all.find(a => a.id === "is.workflow.actions.addnewevent");
  assert.ok(ev, "캘린더 추가 동작이 카탈로그에 없다");
  const keys = (ev!.params ?? []).map(p => p.key);
  assert.ok(keys.includes("WFCalendarItemTitle"), `제목 키가 없다: ${keys.join(",")}`);
  assert.ok(keys.includes("WFCalendarItemStartDate"));
  assert.equal(ev!.confidence, "harvested", "표본 동작은 추측이 아니라 수확본이어야 한다");
});

test("카탈로그 검색: 식별자·이름·매개변수 키 어디로든 걸린다", async () => {
  assert.ok((await search("addnewevent")).some(a => a.id.endsWith("addnewevent")));
  assert.ok((await search("WFCalendarItemTitle")).length > 0, "매개변수 키로 못 찾는다");
  assert.equal((await search("")).length, 0, "빈 검색어는 아무것도 안 준다");
  const one = (await search("getipaddress"))[0];
  assert.ok(render(one).includes("is.workflow.actions.getipaddress"));
});

test("번들 레시피: 전부 영어(ASCII) 이름·읽기 전용·자동화 없음·index.ts 매핑과 1:1 일치", async () => {
  const rs = await bundledRecipes();
  assert.equal(rs.length, 11, `레시피가 ${rs.length}개다`);
  const writes = rs.filter(r => /\.(add|send|set|open)$/.test(r.id));
  assert.deepEqual(writes, [], `쓰기 레시피가 섞였다: ${writes.map(w => w.id).join(",")}`);
  for (const r of rs) {
    assert.match(r.shortcutName, /^[a-z0-9-]+$/, `${r.id}의 shortcutName(${r.shortcutName})이 영어 ASCII 소문자가 아니다`);
    assert.equal(RECIPE_SHORTCUT_NAMES[r.id]?.primary, r.shortcutName,
      `index.ts의 RECIPE_SHORTCUT_NAMES[${r.id}]가 manifest의 shortcutName(${r.shortcutName})과 어긋났다`);
    const plist = await readFile(new URL(`../recipes/${r.file}`, import.meta.url), "utf8");
    assert.ok(plist.startsWith("<?xml"), "서명된 바이너리를 넣으면 '읽을 수 있다'는 약속이 깨진다");
    assert.ok(plist.includes("WFWorkflowActions"));
    assert.ok(!plist.includes("WFWorkflowTriggers") || !plist.includes("WFNotificationTrigger"),
      `${r.id}에 알림 트리거가 있다 — 읽기 도구는 자동화를 깔지 않는다`);
  }
});

test("캘린더 기간 페이로드가 레시피 계약(from/to YYYY-MM-DD HH:mm)을 따른다", () => {
  const payload = JSON.parse(calendarRangePayload(7, new Date(2026, 10, 26, 15, 30)));
  assert.equal(payload.from, "2026-11-26 00:00");
  assert.equal(payload.to, "2026-12-03 00:00");
});

test("내장 AppleScript 4종은 쓰기 명령이 없고 기본 앱 3종은 macOS osacompile 문법 검사를 통과한다", { skip: !onMac }, async () => {
  const dir = await mkdtemp(join(tmpdir(), "macmcp-osa-"));
  try {
    for (const [label, script] of [
      ["mail", APPLE_MAIL_READ_SCRIPT],
      ["outlook", OUTLOOK_READ_SCRIPT],
      ["safari", SAFARI_TAB_SCRIPT],
      ["finder", FINDER_SELECTION_SCRIPT],
    ] as const) {
      assert.doesNotMatch(script, /\b(delete|move|send|forward|reply|make\s+new)\b/i, `${label} 스크립트에 변경 명령이 섞였다`);
      if (label === "outlook") continue; // Outlook 미설치 맥에서는 런타임 사전을 못 여므로 문법 컴파일은 기본 앱 3종에 수행
      const out = join(dir, `${label}.scpt`);
      await new Promise<void>((res, rej) => {
        execFile("/usr/bin/osacompile", ["-o", out, "-e", script], (err, _o, stderr) =>
          err ? rej(new Error(`${label} osacompile 실패: ${stderr || err.message}`)) : res());
      });
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("이름 정규화: 단축어 목록을 NFC로 읽는다", { skip: !onMac }, async () => {
  const all = await list();
  assert.ok(all.length > 0, "이 맥에 단축어가 하나도 없다");
  for (const s of all.slice(0, 5)) {
    assert.equal(s.name, s.name.normalize("NFC"));
    assert.equal(await resolve(s.name), s.id);
  }
});
