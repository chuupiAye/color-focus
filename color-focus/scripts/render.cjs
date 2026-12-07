"use strict";

// Shared by the offline editor and the optional Node command.
const ColorFocus = (() => {
  const roles = {
    focus: "重点",
    bold: "Agent 加粗",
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
      highlight: "none",
    },
    blush: {
      label: "粉金",
      dot: {
        dark: "linear-gradient(135deg, #FF94C2 50%, #FFD166 50%)",
        light: "linear-gradient(135deg, #BE185D 50%, #92400E 50%)",
      },
      dark: { focus: "#FFD166", heading: "#7CC4FF", note: "#C4B5FD", subheading: "#FF94C2", code: "#5EEAD4", quote: "#FBBF24", bullet: "#5EEAD4" },
      light: { focus: "#92400E", heading: "#1D4ED8", note: "#6D28D9", subheading: "#BE185D", code: "#0F766E", quote: "#D97706", bullet: "#0F766E" },
      highlight: "none",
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
      highlight: "none",
    },
  };
  const highlights = { none: "无底色", soft: "淡底色", vivid: "荧光底色" };
  const modes = [
    { id: "clean-rhythm", label: "纯彩无底（默认）", rhythm: true, highlight: "none" },
    { id: "soft-rhythm", label: "全彩带柔底", rhythm: true, highlight: "soft" },
    { id: "clean-focus", label: "仅重点上色", rhythm: false, highlight: "none" },
    { id: "vivid-focus", label: "荧光划重点", rhythm: false, highlight: "vivid" },
  ];

  function hex(value) {
    if (typeof value !== "string") return null;
    const raw = value.trim().replace(/^#/, "");
    if (!/^(?:[\da-f]{3}|[\da-f]{6})$/i.test(raw)) return null;
    const expanded = raw.length === 3 ? [...raw].map(char => char + char).join("") : raw;
    return "#" + expanded.toUpperCase();
  }

  function validate(input) {
    if (input?.version !== 1) throw new Error("请选择 Color Focus 第 1 版的配色文件。");
    if (!Object.hasOwn(highlights, input.highlight) || typeof input.markers !== "boolean" || (input.rhythm != null && typeof input.rhythm !== "boolean")) {
      throw new Error("请检查配色文件里的重点底色、全彩轮换和聊天标记设置。");
    }
    const profile = { version: 1, highlight: input.highlight, markers: input.markers, rhythm: Boolean(input.rhythm) };
    for (const mode of ["dark", "light"]) {
      profile[mode] = {};
      for (const [role, label] of Object.entries(roles)) {
        const supplied = input[mode]?.[role];
        if (role === "bold" && supplied == null) continue;
        const value = hex(supplied);
        if (!value) throw new Error((mode === "dark" ? "深色" : "浅色") + "模式的「" + label + "」缺少有效色号。");
        profile[mode][role] = value;
      }
    }
    return profile;
  }

  function preset(key, markers = true, rhythm = true, highlight) {
    const base = presets[key];
    return validate({ version: 1, markers, rhythm, ...base, highlight: highlight ?? base.highlight });
  }

  function colorFor(colors, role) {
    return role === "bold" ? colors.bold ?? colors.focus : colors[role];
  }

  function rgb(color) {
    return [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16));
  }

  function mix(color, base, ratio) {
    const fg = rgb(color), bg = rgb(base);
    return "#" + fg.map((v, i) => Math.round(v * ratio + bg[i] * (1 - ratio)).toString(16).padStart(2, "0")).join("").toUpperCase();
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

  function prefix(profile, role) {
    return profile.markers ? marker(colorFor(profile.dark, role)) + " " : "";
  }

  function label(profile, role) {
    return prefix(profile, role) + roles[role];
  }

  function applyCommand(profile) {
    return "应用这套 Color Focus 配置并同步到当前主题：\n" + JSON.stringify(validate(profile));
  }

  function prompt(profile) {
    const colors = Object.entries(roles)
      .map(([role, name]) => name + " " + colorFor(profile.dark, role) + " / " + colorFor(profile.light, role))
      .join("，");
    return [
      "请在接下来的回复里沿用我的 Color Focus 阅读偏好。",
      "首次收到这条提示词，或我要求调整配色、底色与方案时：如果你的界面支持渲染交互式 HTML / Artifact / Canvas，请先直接返回一个自带实时预览的交互配色面板（含深浅底切换、暖金/粉金/海盐/莓紫预设、纯彩无底/全彩带柔底/仅重点上色/荧光划重点方案、各元素选色器，且默认无底色），让我直接调整并查看效果；不支持 HTML 时，再用简短选项询问是否加底色（默认不加）及偏好方案。",
      "短问题直接回答。长回复把结论放在前面，每段说一件事，只加粗最值得回看的短语。有先后顺序的步骤用编号。",
      "在配好主题的聊天里用原生 Markdown。用标题分层、粗体标重点、斜体写补充、行内代码标文件名或命令。生成能设置样式的内容时，按下面的深色 / 浅色配对着色，正文沿用界面原色。",
      colors + "。主动加粗的短语或整句使用「Agent 加粗」色，包括标题、列表、链接和引用中的粗体。底色设为" + highlights[profile.highlight] + (profile.highlight === "none" ? "（默认不加任何背景底色，如需淡底色或荧光底色先询问我再开启）" : "") + "，主标题色也用于表头与链接。" + (profile.rhythm ? "开启段落与清单全彩轮换：生成可设样式的内容时，相邻段落和列表项按主标题、行内代码、补充、小标题四组高对比衍生墨色均衡轮换，避免单一颜色占比过高或出现大片单调黑/白正文" + (profile.highlight === "none" ? "，保持纯彩色文字、不铺背景色块。" : "，并配合淡底色与左竖条区分层次。") : ""),
      "普通 Markdown 或显示能力未知时，把标记紧贴主动加粗的文字，例如「" + prefix(profile, "bold") + "**先保存草稿**」。需要段落标签时可用「" + label(profile, "focus") + "」或「" + label(profile, "note") + "」。" + (profile.markers ? "相邻的重点可以共用一个标记。" : "保留原生加粗和纯文字标签。") + "把 HTML 标签、ANSI 转义码和色号留在样式设置里。",
      "我要求纯文本、代码、JSON、逐字引用等格式时，交付内容严格按指定格式。我临时指定配色或排版时，优先采用当次要求。",
    ].join("\n\n") + "\n";
  }

  function variables(profile, mode) {
    const colors = profile[mode];
    const rgba = (color, opacity) => "rgba(" + [...rgb(color), opacity].join(", ") + ")";
    const rich = Boolean(profile.rhythm);
    const tinted = profile.highlight !== "none";
    const alpha = {
      none: 0,
      soft: rich ? 0.18 : (mode === "dark" ? 0.12 : 0.14),
      vivid: mode === "dark" ? 0.29 : 0.23,
    };
    const tintAlpha = !tinted ? 0 : (mode === "dark" ? 0.09 : 0.065);
    const inkBase = mode === "dark" ? "#FFFFFF" : "#16161C";
    const inkRatio = mode === "dark" ? 0.52 : 0.75;
    const cycle = [colors.heading, colors.code, colors.note, colors.subheading];
    const declarations = Object.keys(roles).map(role => "  --cf-" + role + ": " + colorFor(colors, role) + ";");
    declarations.push(
      "  --cf-focus-fill: " + (tinted ? rgba(colors.focus, alpha[profile.highlight]) : "transparent") + ";",
      "  --cf-bold-fill: " + (tinted ? rgba(colorFor(colors, "bold"), alpha[profile.highlight]) : "transparent") + ";",
      "  --cf-quote-fill: " + (tinted ? rgba(colors.quote, rich ? 0.11 : 0.08) : "transparent") + ";",
      "  --cf-link-ring: " + rgba(colors.heading, mode === "dark" ? 0.55 : 0.45) + ";",
      "  --cf-code-fill: " + (tinted ? rgba(colors.code, mode === "dark" ? 0.12 : 0.09) : "transparent") + ";",
      "  --cf-code-ring: " + (tinted ? rgba(colors.code, mode === "dark" ? 0.28 : 0.22) : "transparent") + ";",
      "  --cf-table-fill: " + (tinted ? rgba(colors.heading, 0.09) : "transparent") + ";",
      "  --cf-focus-pad: " + (tinted ? "0.04em 0.25em" : "0") + ";"
    );
    cycle.forEach((accent, index) => {
      const slot = index + 1;
      declarations.push(
        "  --cf-ink-" + slot + ": " + mix(accent, inkBase, inkRatio) + ";",
        "  --cf-bar-" + slot + ": " + accent + ";",
        "  --cf-tint-" + slot + ": " + (tinted ? rgba(accent, tintAlpha) : "transparent") + ";"
      );
    });
    return declarations.join("\n");
  }

  function css(profile, t3 = false, boldOnly = false) {
    const light = variables(profile, "light");
    const dark = variables(profile, "dark");
    const chatText = ':is(.chat-markdown, [data-message-role="assistant"])';
    const palette = t3
      ? `:root:not(.dark) ${chatText} {\n${light}\n}\n.dark ${chatText} {\n${dark}\n}`
      : `.color-focus {\n${light}\n}\n@media (prefers-color-scheme: dark) {\n  .color-focus:not([data-appearance="light"]) {\n${dark}\n  }\n}\n.color-focus[data-appearance="dark"] {\n${dark}\n}`;
    const root = t3 ? ":is(.dark, :root:not(.dark)) .chat-markdown" : ".color-focus";
    const boldRoot = t3 ? ":is(.dark, :root:not(.dark)) " + chatText : root;
    const important = t3 ? " !important" : "";
    const rich = Boolean(profile.rhythm);
    const tinted = profile.highlight !== "none";
    const rules = [
      [":is(h1, h2)", rich && tinted ? "color: var(--cf-heading); border-inline-start: 3px solid var(--cf-heading); background: linear-gradient(90deg, var(--cf-tint-1), transparent); padding: 0.14em 0.55em; border-radius: 0 0.4em 0.4em 0" : "color: var(--cf-heading)"],
      ["h3", rich && tinted ? "color: var(--cf-subheading); border-inline-start: 3px solid var(--cf-subheading); background: linear-gradient(90deg, var(--cf-tint-4), transparent); padding: 0.1em 0.5em; border-radius: 0 0.35em 0.35em 0" : "color: var(--cf-subheading)"],
      [":is(h4, h5, h6, em):not(pre *)", "color: var(--cf-note)"],
      ["mark:not(pre *)", "color: var(--cf-focus); background: var(--cf-focus-fill); padding: var(--cf-focus-pad); border-radius: 0.22em"],
      ["code:not(pre *)", rich && tinted ? "color: var(--cf-code); background: var(--cf-code-fill); border: 1px solid var(--cf-code-ring); padding: 0.04em 0.34em; border-radius: 0.32em" : "color: var(--cf-code)"],
      ["blockquote", "border-inline-start: 3px solid var(--cf-quote); background: var(--cf-quote-fill); padding: " + (tinted ? "0.45em 0.85em; border-radius: " + (rich ? "0 0.4em 0.4em 0" : "0.38em") : "0.1em 0 0.1em 0.85em") + (rich ? "; color: var(--cf-ink-3)" : (t3 ? "; color: var(--foreground, inherit)" : ""))],
      ["ul > li::marker", "color: var(--cf-bullet)"],
      ["ol > li::marker", "color: var(--cf-quote); font-weight: 600"],
      ["th", "color: var(--cf-heading); background: var(--cf-table-fill)"],
    ];
    if (rich) {
      rules.push(
        ['a:not(pre *, :where(button, [role="button"], .chat-markdown-codeblock) *)', "color: var(--cf-heading); text-decoration-color: var(--cf-link-ring); text-underline-offset: 2px"],
        ["hr", "border: 0; height: 2px; background: linear-gradient(90deg, var(--cf-heading), var(--cf-code), var(--cf-note), var(--cf-subheading)); opacity: 0.45; border-radius: 999px"],
        ["blockquote p", "color: var(--cf-ink-3)"],
        ["tbody tr:nth-child(odd) td", "color: var(--cf-ink-1)"],
        ["tbody tr:nth-child(even) td", tinted ? "color: var(--cf-ink-2); background: var(--cf-tint-2)" : "color: var(--cf-ink-2)"]
      );
      if (tinted) {
        rules.push(
          [":is(ul, ol) > li", "padding: 0.24em 0.65em; margin: 0.3em 0; border-radius: 0 0.4em 0.4em 0; border-inline-start: 3px solid var(--cf-bar-1); background: var(--cf-tint-1)"],
          ["li :is(ul, ol) > li", "background: transparent; padding: 0.12em 0.5em; margin: 0.18em 0; border-inline-start-width: 2px"]
        );
      }
      for (let slot = 1; slot <= 4; slot++) {
        const mod = slot === 4 ? "4n" : "4n+" + slot;
        rules.push(
          ["p:not(blockquote p, li p, pre *):nth-of-type(" + mod + ")", "color: var(--cf-ink-" + slot + ")"],
          [":is(ul, ol) > li:nth-child(" + mod + "), " + root + " :is(ul, ol) > li:nth-child(" + mod + ") > p", "color: var(--cf-ink-" + slot + ")"],
          [":is(ul, ol) > li:nth-child(" + mod + ")::marker", "color: var(--cf-bar-" + slot + "); font-weight: 600"]
        );
        if (tinted) {
          rules.push(
            [":is(ul, ol) > li:nth-child(" + mod + ")", "border-inline-start-color: var(--cf-bar-" + slot + "); background: var(--cf-tint-" + slot + ")"],
            ["li :is(ul, ol) > li:nth-child(" + mod + ")", "background: transparent"]
          );
        }
      }
    }
    const formatted = rules.map(([selector, properties]) => {
      const values = properties.split("; ").map(value => "  " + value + important + ";").join("\n");
      return root + " " + selector + " {\n" + values + "\n}";
    });
    // Some chat renderers use a styled span or paragraph for rich-text bold.
    const weights = ["bold", "bolder", "600", "650", "700", "750", "800", "900"];
    const inlineWeights = weights.flatMap(weight => [
      `[style*="font-weight:${weight}" i]`, `[style*="font-weight: ${weight}" i]`,
    ]);
    const explicitBold = ':is(strong, b, [data-streamdown="strong"])';
    const styledBold = ':is(.font-semibold, .font-bold, .font-extrabold, ' + inlineWeights.join(", ") + "):not(h1, h2, h3, h4, h5, h6, th)";
    const bold = ":is(" + explicitBold + ", " + styledBold + ")";
    const excluded = ':where(pre, .chat-markdown-codeblock, button, [role="button"], [role="toolbar"], [data-message-role="user"], svg)';
    const prose = ":not(" + excluded + ", " + excluded + " *)";
    const colored = boldRoot + " " + bold + prose;
    const inlineBold = ':is(strong, b, span[data-streamdown="strong"])' + prose;
    const inline = boldRoot + " " + inlineBold;
    const boldRules = [
      colored + ",\n" + colored + " :where(span, a, em, i, code, small, del, mark)" + prose + " {\n  color: var(--cf-bold) !important;\n}",
      inline + " {\n  background: var(--cf-bold-fill)" + important + ";\n  padding: var(--cf-focus-pad)" + important + ";\n  border-radius: 0.22em" + important + ";\n  font-weight: 650" + important + ";\n}",
      boldRoot + " :is(h1, h2, h3, h4, h5, h6, a, strong, b) " + inlineBold + ",\n" +
        inline + ":has(> code:only-child) {\n  background: transparent" + important + ";\n  padding: 0" + important + ";\n}",
    ];
    const sections = boldOnly ? [palette, ...boldRules] : [palette, ...formatted, ...boldRules];
    return "/* color-focus:start */\n" + sections.join("\n") + "\n/* color-focus:end */\n";
  }
  function withProfile(editor, profile) {
    const section = /(<script type="application\/json" id="initial-profile">)[\s\S]*?(<\/script>)/;
    if (!section.test(editor)) throw new Error("配色器缺少启动配色字段。");
    return editor.replace(section, (_, start, end) => start + JSON.stringify(profile) + end);
  }
  return { roles, presets, highlights, modes, hex, validate, preset, colorFor, prefix, label, applyCommand, prompt, css, withProfile };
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
        const skill = JSON.stringify(fs.readFileSync(path.join(root, "SKILL.md"), "utf8")).replace(/</g, "\\u003c");
        const core = fs.readFileSync(__filename, "utf8");
        const current = ColorFocus.withProfile(editor, profile)
          .replace(/^(<script type="application\/json" id="skill-document">)[\s\S]*?(<\/script>)/m, (_, start, end) => start + skill + end)
          .replace(/^(<script id="core">)[\s\S]*?(<\/script>)/m, (_, start, end) => start + core + end);
        writeChanged("configure.html", current);
        writeChanged("prompt.txt", ColorFocus.prompt(profile));
      } else if (action === "prompt") {
        process.stdout.write(ColorFocus.prompt(profile));
      } else if (["css", "t3-css", "t3-bold-css"].includes(action)) {
        process.stdout.write(ColorFocus.css(profile, action !== "css", action === "t3-bold-css"));
      } else {
        throw new Error("用法：node scripts/render.cjs prompt | css | t3-css | t3-bold-css | sync");
      }
    } catch (error) {
      process.stderr.write(error.message + "\n");
      process.exitCode = 1;
    }
  }
}
