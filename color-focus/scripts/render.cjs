"use strict";

// Shared by the offline editor and the optional Node command.
const ColorFocus = (() => {
  const roles = {
    focus: "重点",
    heading: "主标题",
    note: "补充",
    subheading: "小标题",
    code: "行内代码",
    quote: "引用与序号",
    bullet: "列表圆点",
  };
  const presets = {
    warm: {
      label: "暖金",
      dark: { focus: "#FFD166", heading: "#7CC4FF", note: "#C4B5FD", subheading: "#6EE7B7", code: "#5EEAD4", quote: "#FBBF24", bullet: "#7CC4FF" },
      light: { focus: "#92400E", heading: "#1D4ED8", note: "#6D28D9", subheading: "#0F766E", code: "#0F766E", quote: "#D97706", bullet: "#2563EB" },
      highlight: "soft",
    },
    sea: {
      label: "海盐",
      dark: { focus: "#72DFCE", heading: "#A7C9FF", note: "#BEB5E9", subheading: "#9AE4B4", code: "#9EDDF1", quote: "#A7C9FF", bullet: "#72DFCE" },
      light: { focus: "#006960", heading: "#2355A0", note: "#684D89", subheading: "#236840", code: "#065E79", quote: "#365CAA", bullet: "#147569" },
      highlight: "none",
    },
    berry: {
      label: "莓紫",
      dark: { focus: "#FFACD2", heading: "#D3B8FF", note: "#A6D7E4", subheading: "#E8B4EC", code: "#9DE3C5", quote: "#E6B9CF", bullet: "#C4B6EB" },
      light: { focus: "#992260", heading: "#654297", note: "#326577", subheading: "#7C397E", code: "#186851", quote: "#8B4168", bullet: "#684895" },
      highlight: "soft",
    },
  };
  const highlights = { none: "无底色", soft: "淡底色", vivid: "荧光底色" };

  function hex(value) {
    if (typeof value !== "string") return null;
    const raw = value.trim().replace(/^#/, "");
    if (!/^(?:[\da-f]{3}|[\da-f]{6})$/i.test(raw)) return null;
    const expanded = raw.length === 3 ? [...raw].map(char => char + char).join("") : raw;
    return "#" + expanded.toUpperCase();
  }

  function validate(input) {
    if (input?.version !== 1) throw new Error("请选择 Color Focus 第 1 版的配色文件。");
    if (!Object.hasOwn(highlights, input.highlight) || typeof input.markers !== "boolean") {
      throw new Error("请检查配色文件里的重点底色和聊天标记设置。");
    }
    const profile = { version: 1, highlight: input.highlight, markers: input.markers };
    for (const mode of ["dark", "light"]) {
      profile[mode] = {};
      for (const [role, label] of Object.entries(roles)) {
        const value = hex(input[mode]?.[role]);
        if (!value) throw new Error((mode === "dark" ? "深色" : "浅色") + "模式的「" + label + "」缺少有效色号。");
        profile[mode][role] = value;
      }
    }
    return profile;
  }

  function preset(key, markers = true) {
    return validate({ version: 1, markers, ...presets[key] });
  }

  function rgb(color) {
    return [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16));
  }

  function marker(color) {
    const [r, g, b] = rgb(color);
    const top = Math.max(r, g, b);
    const low = Math.min(r, g, b);
    const delta = top - low;
    if (delta < 23) return top < 112 ? "⚫" : "⚪";
    let hue;
    if (r === top) hue = (g - b) / delta;
    else if (g === top) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    const angle = (hue * 60 + 360) % 360;
    const bands = [[15, "🔴"], [36, "🟠"], [67, "🟡"], [176, "🟢"], [251, "🔵"], [298, "🟣"], [346, "🩷"], [360, "🔴"]];
    return bands.find(([end]) => angle < end)[1];
  }

  function label(profile, role) {
    return (profile.markers ? marker(profile.dark[role]) + " " : "") + roles[role];
  }

  function prompt(profile) {
    const colors = Object.entries(roles)
      .map(([role, name]) => name + " " + profile.dark[role] + " / " + profile.light[role])
      .join("，");
    return [
      "请在接下来的回复里沿用我的 Color Focus 阅读偏好。",
      "短问题直接回答。长回复把结论放在前面，每段说一件事，只加粗最值得回看的短语。有先后顺序的步骤用编号。",
      "在配好主题的聊天里用原生 Markdown。用标题分层、粗体标重点、斜体写补充、行内代码标文件名或命令。生成能设置样式的内容时，按下面的深色 / 浅色配对着色，正文沿用界面原色。",
      colors + "。重点用" + highlights[profile.highlight] + "，主标题色也用于表头。",
      "在普通 Markdown 或显示能力未知的聊天里，用短段和文字标签来组织内容，需要突出时写「" + label(profile, "focus") + "」或「" + label(profile, "note") + "」。" + (profile.markers ? "彩色标记只出现在需要停一下的地方。" : "这里用纯文字标签。") + "把 HTML 标签、ANSI 转义码和色号留在样式设置里。",
      "我要求纯文本、代码、JSON、逐字引用等格式时，交付内容严格按指定格式。我临时指定配色或排版时，优先采用当次要求。",
    ].join("\n\n") + "\n";
  }

  function variables(profile, mode) {
    const colors = profile[mode];
    const rgba = (color, opacity) => "rgba(" + [...rgb(color), opacity].join(", ") + ")";
    const alpha = { none: 0, soft: mode === "dark" ? 0.12 : 0.14, vivid: mode === "dark" ? 0.29 : 0.23 };
    const declarations = Object.keys(roles).map(role => "  --cf-" + role + ": " + colors[role] + ";");
    declarations.push(
      "  --cf-focus-fill: " + rgba(colors.focus, alpha[profile.highlight]) + ";",
      "  --cf-quote-fill: " + rgba(colors.quote, 0.08) + ";",
      "  --cf-table-fill: " + rgba(colors.heading, 0.08) + ";",
      "  --cf-focus-pad: " + (profile.highlight === "none" ? "0" : "0.04em 0.25em") + ";"
    );
    return declarations.join("\n");
  }

  function css(profile, t3 = false) {
    const light = variables(profile, "light");
    const dark = variables(profile, "dark");
    const palette = t3
      ? `:root:not(.dark) .chat-markdown {\n${light}\n}\n.dark .chat-markdown {\n${dark}\n}`
      : `.color-focus {\n${light}\n}\n@media (prefers-color-scheme: dark) {\n  .color-focus:not([data-appearance="light"]) {\n${dark}\n  }\n}\n.color-focus[data-appearance="dark"] {\n${dark}\n}`;
    const root = t3 ? ":is(.dark, :root:not(.dark)) .chat-markdown" : ".color-focus";
    const important = t3 ? " !important" : "";
    const rules = [
      [":is(h1, h2)", "color: var(--cf-heading)"],
      ["h3", "color: var(--cf-subheading)"],
      [":is(h4, h5, h6, em):not(pre *)", "color: var(--cf-note)"],
      [":is(strong, b):not(pre *)", "color: var(--cf-focus); background: var(--cf-focus-fill); padding: var(--cf-focus-pad); border-radius: 0.22em; font-weight: 650"],
      ["code:not(pre *)", "color: var(--cf-code)"],
      ["blockquote", "border-inline-start: 3px solid var(--cf-quote); background: var(--cf-quote-fill); padding: 0.4em 0.85em; border-radius: 0.35em"],
      ["ul > li::marker", "color: var(--cf-bullet)"],
      ["ol > li::marker", "color: var(--cf-quote)"],
      ["th", "color: var(--cf-heading); background: var(--cf-table-fill)"],
      [":is(h1, h2, h3, h4, h5, h6, a) :is(strong, b)", "color: inherit; background: transparent; padding: 0"],
      [":is(strong, b):has(> code:only-child)", "color: inherit; background: transparent; padding: 0"],
    ];
    const formatted = rules.map(([selector, properties]) => {
      const values = properties.split("; ").map(value => "  " + value + important + ";").join("\n");
      return root + " " + selector + " {\n" + values + "\n}";
    });
    return "/* color-focus:start */\n" + [palette, ...formatted].join("\n") + "\n/* color-focus:end */\n";
  }
  function withProfile(editor, profile) {
    const section = /(<script type="application\/json" id="initial-profile">)[\s\S]*?(<\/script>)/;
    if (!section.test(editor)) throw new Error("配色器缺少启动配色字段。");
    return editor.replace(section, (_, start, end) => start + JSON.stringify(profile) + end);
  }
  return { roles, presets, highlights, hex, validate, preset, label, prompt, css, withProfile };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = ColorFocus;
  if (typeof require === "function" && require.main === module) {
    const fs = require("node:fs");
    const path = require("node:path");
    const root = path.resolve(__dirname, "..");
    function writeChanged(name, content) {
      const target = path.join(root, name);
      if (fs.readFileSync(target, "utf8") === content) return;
      const temp = target + "." + require("node:crypto").randomUUID() + ".tmp";
      try {
        fs.writeFileSync(temp, content, { flag: "wx" });
        fs.renameSync(temp, target);
      } finally {
        fs.rmSync(temp, { force: true });
      }
    }
    try {
      const action = process.argv[2];
      const profile = ColorFocus.validate(JSON.parse(fs.readFileSync(path.join(root, "palette.json"), "utf8")));
      if (action === "sync") {
        const editor = fs.readFileSync(path.join(root, "configure.html"), "utf8");
        writeChanged("configure.html", ColorFocus.withProfile(editor, profile));
        writeChanged("prompt.txt", ColorFocus.prompt(profile));
      } else if (action === "prompt") {
        process.stdout.write(ColorFocus.prompt(profile));
      } else if (action === "css" || action === "t3-css") {
        process.stdout.write(ColorFocus.css(profile, action === "t3-css"));
      } else {
        throw new Error("用法：node scripts/render.cjs prompt | css | t3-css | sync");
      }
    } catch (error) {
      process.stderr.write(error.message + "\n");
      process.exitCode = 1;
    }
  }
}
